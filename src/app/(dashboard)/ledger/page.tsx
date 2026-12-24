"use client";
import { useEffect, useState } from "react";
import { book, xirr, type Trade } from "@/lib/finance";
import type { Series } from "@/lib/feeds";
import { fetchJSON } from "@/lib/api";
import { download } from "@/lib/download";
const money = (v: number) =>
  Number.isFinite(v)
    ? "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "—";
const header = "day,instrument,action,units,price,fee\n";
type Row = Trade & { id: number };
export default function Ledger() {
  const [rows, set] = useState<Row[]>([]),
    [symbol, pick] = useState(""),
    [message, tell] = useState(""),
    [busy, lock] = useState(false);
  const [quotes, price] = useState<Record<string, Series | null>>({});
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  async function refresh(body?: object, id?: number) {
    lock(true);
    tell("");
    try {
      if (id) await fetchJSON("/api/ledger?id=" + id, { method: "DELETE" });
      if (body) {
        const result = await fetchJSON<{ count: number }>("/api/ledger", {
          method: "POST",
          body: JSON.stringify(body),
        });
        tell("Recorded " + result.count + " entries.");
      }
      set(await fetchJSON<Row[]>("/api/ledger"));
    } catch (e) {
      tell((e as Error).message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    pick(new URLSearchParams(location.search).get("id") || "");
    refresh();
  }, []);
  useEffect(() => {
    let active = true;
    const ids = [...book(rows).positions]
      .filter(([, p]) => p.units)
      .map(([id]) => id);
    async function load() {
      for (const id of ids) {
        if (!active) return;
        const data = await fetchJSON<Series>(
          "/api/research?id=" + encodeURIComponent(id),
        ).catch(() => null);
        if (active) price((old) => ({ ...old, [id]: data }));
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [rows]);
  const { positions, cash } = book(rows);
  const holdings = [...positions].map(([id, p]) => {
    const quote = quotes[id],
      last = quote?.bars.at(-1);
    const date = rows.findLast((x) => x.instrument === id)?.day;
    const value = p.units
      ? last && date && last.time >= date
        ? p.units * last.close
        : NaN
      : 0;
    return { ...p, id, value, quote, last };
  });
  const total = holdings.reduce((s, p) => s + p.value, 0);
  const net = [...cash.values()].reduce((s, x) => s + x, 0) + total;
  cash.set(today, (cash.get(today) || 0) + total);
  const rate = xirr(cash);
  return (
    <main className="space-y-5 text-sm">
      <h1 className="text-2xl font-bold">Transaction book</h1>
      <p>
        Track stocks and mutual funds separately from your practice portfolio.{" "}
        <a className="text-accent" href="/compare">
          Find a provider symbol →
        </a>
      </p>
      <div className="grid sm:grid-cols-3 gap-3">
        {[
          ["Estimated value", money(total)],
          ["Net gain incl. income", money(net)],
          [
            "Annual XIRR",
            Number.isFinite(rate) ? (rate * 100).toFixed(2) + "%" : "—",
          ],
        ].map(([k, v]) => (
          <div className="card-static p-5" key={k}>
            {k}
            <p className="text-xl font-semibold pt-1">{v}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-text-secondary">
        Estimates use last available closes as of today. Missing prices or newer
        transactions suppress totals. XIRR requires dated cash flows with one
        change of sign and a solvable rate.
      </p>
      <section className="card-static p-5 space-y-4">
        <form
          className="grid sm:grid-cols-3 gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            refresh(Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          <label>
            Instrument
            <input
              required
              name="instrument"
              placeholder="NSE:TCS or MF:120503"
              className="account-field"
              value={symbol}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <label>
            Date
            <input
              type="date"
              required
              name="day"
              max={today}
              defaultValue={today}
              className="account-field"
            />
          </label>
          <label>
            Transaction
            <select name="action" className="account-field">
              {["buy", "sell", "dividend", "split"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {["units", "price", "fee"].map((k, i) => (
            <label key={k}>
              {
                [
                  "Units or split multiplier",
                  "Price or dividend per unit (₹)",
                  "Fees (₹)",
                ][i]
              }
              <input
                className="account-field"
                name={k}
                required
                type="number"
                step="any"
                min={i ? 0 : 0.00000001}
                defaultValue={i === 2 ? 0 : undefined}
              />
            </label>
          ))}
          <button className="account-primary" disabled={busy}>
            Record entry
          </button>
        </form>
        <p>
          Use zero price and fees for splits. Enter same-day trades in execution
          order.
        </p>
        <div className="flex flex-wrap gap-4 text-accent">
          <button onClick={() => download("template.csv", header)}>
            CSV template
          </button>
          <label className="cursor-pointer">
            Import CSV
            <input
              type="file"
              className="sr-only"
              accept=".csv"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file && file.size <= 100000) {
                  const csv = await file.text();
                  if (
                    confirm(
                      "Append these transactions? Repeated imports create duplicates.",
                    )
                  )
                    refresh({ csv });
                } else tell("Use a CSV up to 100 KB.");
              }}
            />
          </label>
          <button
            onClick={() =>
              download(
                "transactions.csv",
                header +
                  rows
                    .map((x) =>
                      [
                        x.day,
                        x.instrument,
                        x.action,
                        x.units,
                        x.price,
                        x.fee,
                      ].join(","),
                    )
                    .join("\n"),
              )
            }
          >
            Export CSV
          </button>
        </div>
        <p role="status">{busy ? "Updating…" : message}</p>
      </section>
      {holdings.map((p) => (
        <div className="card-static p-5 space-y-2" key={p.id}>
          <a
            className="text-accent font-semibold"
            href={"/compare?id=" + encodeURIComponent(p.id)}
          >
            {p.id} · {p.quote?.name}
          </a>
          <p>
            {p.units} units · Cost {money(p.cost)} · Value {money(p.value)}{" "}
            {total > 0 && " · " + ((p.value / total) * 100).toFixed(1) + "%"}
          </p>
          <p>
            Unrealized {money(p.value - p.cost)} · Realized {money(p.realized)}{" "}
            · Income {money(p.income)}
          </p>
          {!!p.units && (
            <p className="text-text-secondary">
              {p.last
                ? p.quote?.source +
                  " · " +
                  p.last.time +
                  " · ₹" +
                  p.last.close +
                  (p.quote?.stale ? " · Stale" : "")
                : p.quote === null
                  ? "Price unavailable"
                  : "Fetching price…"}
            </p>
          )}
        </div>
      ))}
      {[...rows].reverse().map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap gap-3 border-t border-border py-3"
        >
          {r.day} · {r.instrument} · {r.action} {r.units} × {money(r.price)} ·
          Fees {money(r.fee)}
          <button
            disabled={busy}
            className="text-red-400 ml-auto"
            onClick={() =>
              confirm("Delete this transaction?") && refresh(undefined, r.id)
            }
          >
            Delete
          </button>
        </div>
      ))}
    </main>
  );
}
