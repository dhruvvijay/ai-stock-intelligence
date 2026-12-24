import { gunzipSync } from "node:zlib";
import { XMLParser } from "fast-xml-parser";
import { remote } from "./remote";
import { prisma } from "./prisma";
import { z } from "zod";

export type Instrument = { id: string; name: string };
export type Bar = {
  time: string;
  close: number;
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
};
export type Series = {
  id: string;
  name: string;
  source: string;
  category: string;
  bars: Bar[];
  fetched: string;
  stale: boolean;
};
export type Headline = {
  title: string;
  link: string;
  date: string;
  source: string;
  tone: string;
};
const inflight = new Map<string, Promise<unknown>>();
const memory = new Map<
  string,
  { data: unknown; fetched: string; stale: boolean }
>();
const hour = 3600000;
async function cached<T>(
  key: string,
  ttl: number,
  load: () => Promise<T>,
): Promise<{ data: T; fetched: string; stale: boolean }> {
  type Result = { data: T; fetched: string; stale: boolean };
  const hot = memory.get(key);
  if (hot && Date.now() - Date.parse(hot.fetched) < ttl) return hot as Result;
  const previous = inflight.get(key);
  if (previous) return previous as Promise<Result>;
  async function run() {
    const row = await prisma.snapshot.findUnique({ where: { key } });
    const age = row ? Date.now() - row.updatedAt.getTime() : Infinity;
    if (row && age < ttl)
      return {
        data: JSON.parse(row.value) as T,
        fetched: row.updatedAt.toISOString(),
        stale: false,
      };
    try {
      const data = await load();
      const value = JSON.stringify(data);
      const saved = await prisma.snapshot.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
      return { data, fetched: saved.updatedAt.toISOString(), stale: false };
    } catch (e) {
      if (!row) throw e;
      return {
        data: JSON.parse(row.value) as T,
        fetched: row.updatedAt.toISOString(),
        stale: true,
      };
    }
  }
  const task = run().finally(() => inflight.delete(key));
  inflight.set(key, task);
  const result = await task;
  if (!result.stale) {
    if (memory.size >= 64) memory.delete(memory.keys().next().value!);
    memory.set(key, result);
  }
  return result;
}
let last = 0;
async function read(url: string) {
  for (let i = 0; i < 2; i++) {
    const slot = (last = Math.max(Date.now(), last + 250));
    if (slot - Date.now() > 12000) throw Error("Busy");
    await new Promise((r) => setTimeout(r, slot - Date.now() + i * 800));
    const response = await remote(url);
    if (response.ok) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 60000000) throw Error("Response too large");
      return (
        bytes[0] === 31 && bytes[1] === 139
          ? gunzipSync(bytes, { maxOutputLength: 80000000 })
          : bytes
      ).toString("utf8");
    }
    await response.body?.cancel();
    if (response.status < 500) break;
  }
  throw Error("Feed unavailable");
}
const directoryRow = z.object({
  segment: z.literal("NSE_EQ"),
  instrument_type: z.literal("EQ"),
  isin: z.string().regex(/^INE[A-Z0-9]{9}$/),
  trading_symbol: z.string(),
  name: z.string(),
});
export function directory(fund = false) {
  return cached<Instrument[]>(
    fund ? "fund-catalog" : "stock-catalog",
    24 * hour,
    async () => {
      const results: Instrument[] = [];
      if (fund) {
        const data = z
          .array(
            z.object({ schemeCode: z.number().int(), schemeName: z.string() }),
          )
          .parse(JSON.parse(await read("https://api.mfapi.in/mf")));
        for (const item of data)
          results.push({ id: "MF:" + item.schemeCode, name: item.schemeName });
      } else {
        const data = JSON.parse(
          await read(
            "https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz",
          ),
        );
        for (const item of data) {
          if (item.segment !== "NSE_EQ" || item.instrument_type !== "EQ")
            continue;
          const result = directoryRow.safeParse(item);
          if (result.success)
            results.push({
              id: "NSE:" + item.trading_symbol,
              name: item.name,
              ...{ isin: item.isin },
            });
        }
      }
      if (!results.length) throw Error("Empty directory");
      return results;
    },
  );
}
export async function lookup(search: string, kind: string) {
  const { data, stale, fetched } = await directory(kind === "MF");
  const q = search.trim().toUpperCase();
  const matches = data.filter((x) =>
    (x.id.slice(x.id.indexOf(":") + 1) + " " + x.name)
      .toUpperCase()
      .includes(q),
  );
  const rank = (x: Instrument) =>
    x.id.slice(x.id.indexOf(":") + 1) === q
      ? 0
      : x.id.split(":")[1].startsWith(q)
        ? 1
        : x.name.toUpperCase().startsWith(q)
          ? 2
          : 3;
  return {
    count: data.length,
    stale,
    fetched,
    items: matches
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 18)
      .map((x) => ({
        name: x.name,
        id: kind === "BSE" ? x.id.replace("NSE:", "BSE:") : x.id,
      })),
  };
}
const candle = z
  .tuple([
    z.string(),
    z.number().positive(),
    z.number().positive(),
    z.number().positive(),
    z.number().positive(),
    z.number().nonnegative(),
  ])
  .rest(z.unknown());
const iso = (d: Date) => d.toISOString().slice(0, 10);
export async function history(id: string, intraday = false): Promise<Series> {
  const [exchange, symbol] = id.split(":");
  const fund = exchange === "MF";
  if (
    id !== exchange + ":" + symbol ||
    !symbol ||
    !["MF", "NSE", "BSE", "INDEX"].includes(exchange) ||
    id.length > 50 ||
    (fund && (!/^\d{4,9}$/.test(symbol) || intraday))
  )
    throw Error("Invalid instrument");
  const result = await cached(
    "bars:" + id + ":" + intraday,
    intraday ? 900000 : hour,
    async () => {
      let bars: Bar[] = [],
        category = "",
        name = "",
        source = "";
      if (fund) {
        const item = JSON.parse(
          await read("https://api.mfapi.in/mf/" + symbol),
        );
        if (String(item.meta.scheme_code) !== symbol || !item.meta.scheme_name)
          throw Error("No fund");
        name = item.meta.scheme_name;
        category = item.meta.scheme_category;
        source = "MFapi · NAV";
        for (const row of item.data.slice(0, 1500)) {
          const time = row.date.split("-").reverse().join("-");
          if (
            /^\d{4}-\d{2}-\d{2}$/.test(time) &&
            Number(row.nav) > 0 &&
            Number.isFinite(Number(row.nav))
          )
            bars.push({ time, close: Number(row.nav) });
        }
      } else {
        let key = "NSE_INDEX|Nifty 50";
        if (id === "INDEX:NIFTY") {
          name = "NIFTY 50";
          category = "Index";
        } else {
          const stock = (await directory()).data.find(
            (x) => x.id === "NSE:" + symbol,
          ) as Instrument & { isin: string };
          if (!stock || exchange === "INDEX") throw Error("No matching stock");
          name = stock.name;
          category = stock.isin;
          key = exchange + "_EQ|" + stock.isin;
        }
        const now = new Date(Date.now() + 19800000);
        const from = new Date(now.getTime() - (intraday ? 7 : 730) * 86400000);
        const data = JSON.parse(
          await read(
            "https://api.upstox.com/v3/historical-candle/" +
              encodeURIComponent(key) +
              "/" +
              (intraday ? "minutes/15" : "days/1") +
              "/" +
              iso(now) +
              "/" +
              iso(from),
          ),
        );
        source =
          "Upstox · " + (intraday ? "15-minute history" : "Daily history");
        for (const raw of data.data.candles) {
          const [t, open, high, low, close, volume] = candle.parse(raw);
          if (
            !Number.isFinite(Date.parse(t)) ||
            high < Math.max(open, close) ||
            low > Math.min(open, close)
          )
            continue;
          bars.push({
            time: intraday ? t.slice(0, 16) : t.slice(0, 10),
            open,
            high,
            low,
            close,
            volume,
          });
        }
      }
      bars = [...new Map(bars.map((b) => [b.time, b])).values()].sort((a, b) =>
        a.time.localeCompare(b.time),
      );
      if (!bars.length) throw Error("No data");
      return { name, category, source, bars };
    },
  );
  return { ...result.data, id, stale: result.stale, fetched: result.fetched };
}
export async function headlines() {
  const feeds = [
    [
      "Business Standard",
      "https://www.business-standard.com/rss/markets-106.rss",
    ],
    [
      "Economic Times",
      "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
    ],
  ];
  const rows = await Promise.allSettled(
    feeds.map(([source, url]) =>
      cached("rss:" + source, 900000, async () => {
        const xml = await read(url);
        if (/<!DOCTYPE/i.test(xml)) throw Error("Invalid XML");
        const data = new XMLParser({ processEntities: false }).parse(xml);
        const list: Headline[] = [];
        for (const row of data.rss.channel.item) {
          const title = String(row.title)
            .replace(/&amp;/g, "&")
            .replace(/<[^>]*>/g, "")
            .trim();
          const date = new Date(row.pubDate);
          const link = new URL(row.link);
          if (
            !title ||
            isNaN(+date) ||
            link.protocol !== "https:" ||
            link.hostname !== new URL(url).hostname
          )
            continue;
          const pos =
            title.match(
              /\b(gains?|surges?|rise[sd]?|rall(?:y|ies)|jumps?|soars?|growth|record high|beats?)\b/gi,
            )?.length || 0;
          const neg =
            title.match(
              /\b(loss(es)?|drops?|falls?|declines?|plunges?|slumps?|crash(es)?|cuts?|slides?)\b/gi,
            )?.length || 0;
          list.push({
            title,
            date: date.toISOString(),
            source,
            link: link.href,
            tone: pos > neg ? "Positive" : neg > pos ? "Negative" : "Neutral",
          });
        }
        if (!list.length) throw Error("Empty feed");
        return list;
      }),
    ),
  );
  const sources = rows.flatMap((x) =>
    x.status === "fulfilled" ? [x.value] : [],
  );
  if (!sources.length) throw Error("No news");
  return {
    items: sources
      .flatMap((s) => s.data)
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
    partial: sources.length < feeds.length,
    stale: sources.some((s) => s.stale),
    fetched: sources.map((s) => s.fetched).sort()[0],
  };
}
