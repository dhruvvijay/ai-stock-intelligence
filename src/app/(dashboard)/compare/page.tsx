"use client";
import { useState, useEffect } from "react";
import type { Series, Instrument } from "@/lib/feeds";
import { fetchJSON } from "@/lib/api";
import SavedItems from "@/components/SavedItems";
import { metrics } from "@/lib/finance";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
const colors = ["#14b8a6", "#8b87ff", "#f59e0b", "#ef7499"];
const fmt = (x: number, pct = true) =>
  Number.isFinite(x)
    ? (x * (pct ? 100 : 1)).toFixed(2) + (pct ? "%" : "")
    : "—";
export default function Compare() {
  const [ids, select] = useState<string[]>([]),
    [kind, market] = useState("NSE"),
    [q, query] = useState(""),
    [range, period] = useState("252");
  const [results, show] = useState<Instrument[]>([]),
    [series, set] = useState<Series[]>([]),
    [message, tell] = useState(""),
    [status, info] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const mf = params.get("kind") === "MF";
    if (mf) market("MF");
    select(
      [
        params.get("id") || (mf ? "MF:120503" : "NSE:RELIANCE"),
        "INDEX:NIFTY",
      ].filter((v, i, a) => a.indexOf(v) === i),
    );
  }, []);
  useEffect(() => {
    let active = true;
    if (!q.trim()) return;
    const timer = setTimeout(() => {
      info("Searching…");
      fetchJSON<{ items: Instrument[]; count: number; stale: boolean }>(
        "/api/research?kind=" + kind + "&q=" + encodeURIComponent(q),
      )
        .then((r) => {
          if (active) {
            show(r.items);
            info(
              (r.stale ? "Cached · " : "") +
                r.items.length +
                " matches shown from " +
                r.count.toLocaleString("en-IN") +
                " entries",
            );
          }
        })
        .catch((e) => {
          if (active) info(e.message);
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, kind]);
  useEffect(() => {
    let active = true;
    set([]);
    tell(
      ids.length ? "Loading provider history…" : "Search to add an instrument.",
    );
    Promise.allSettled(
      ids.map((id) =>
        fetchJSON<Series>(
          "/api/research?id=" + encodeURIComponent(id) + "&period=" + range,
        ),
      ),
    ).then((rows) => {
      if (!active || !ids.length) return;
      set(rows.flatMap((x) => (x.status === "fulfilled" ? [x.value] : [])));
      tell(
        rows
          .flatMap((x, i) =>
            x.status === "rejected"
              ? [ids[i] + " unavailable. Remove it or retry."]
              : [],
          )
          .join(" "),
      );
    });
    return () => {
      active = false;
    };
  }, [ids, range]);
  function add(id: string) {
    if (ids.length >= 4 || ids.includes(id)) return;
    if (id.startsWith("MF:") && range === "15m") period("252");
    select([...ids, id]);
    query("");
  }
  const maps = series.map((s) => new Map(s.bars.map((b) => [b.time, b])));
  const dates = (series[0]?.bars || [])
    .map((b) => b.time)
    .filter((d) => maps.every((m) => m.has(d)))
    .slice(-Number(range));
  const aligned = maps.map((m) => dates.map((d) => m.get(d)!));
  const chart = dates.map((date, i) => ({
    date,
    ...Object.fromEntries(
      aligned.map((a, j) => [
        "p" + j,
        Number(((a[i].close / a[0].close - 1) * 100).toFixed(2)),
      ]),
    ),
  }));
  const daily = range !== "15m";
  return (
    <main className="space-y-5 text-sm">
      <h1 className="text-2xl font-bold">Research &amp; Compare</h1>
      <section className="card-static p-5 space-y-3">
        <div className="flex gap-2 flex-wrap">
          <select
            aria-label="Exchange or fund"
            className="account-field !w-auto"
            value={kind}
            onChange={(e) => {
              market(e.target.value);
              show([]);
            }}
          >
            <option>NSE</option>
            <option>BSE</option>
            <option value="MF">Mutual funds</option>
          </select>
          <input
            className="account-field flex-1 min-w-44"
            placeholder="Find a company, symbol or scheme"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              show([]);
            }}
          />
        </div>
        {q && (
          <div className="max-h-60 overflow-auto">
            <p>{status}</p>
            {results.map((x) => (
              <button
                key={x.id}
                disabled={ids.length >= 4 || ids.includes(x.id)}
                className="block text-left p-2 text-accent disabled:opacity-50"
                onClick={() => add(x.id)}
              >
                + {x.id} · {x.name}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-3 flex-wrap items-center">
          {ids.map((id) => (
            <button
              key={id}
              className="border border-border px-3 py-2 rounded-lg"
              onClick={() => select(ids.filter((x) => x !== id))}
            >
              {id} ×
            </button>
          ))}
          {!ids.includes("INDEX:NIFTY") && ids.length < 4 && (
            <button className="text-accent" onClick={() => add("INDEX:NIFTY")}>
              + NIFTY 50
            </button>
          )}
          <small>{ids.length}/4 · BSE matches use NSE-listed ISINs</small>
        </div>
        <div className="flex flex-wrap gap-4">
          {Object.entries({
            "21": "21 sessions",
            "63": "63 sessions",
            "252": "252 sessions",
            "0": "All available",
            "15m": "15 min · past week",
          }).map(([r, label]) => (
            <button
              disabled={r === "15m" && ids.some((id) => id.startsWith("MF:"))}
              key={r}
              className={
                "disabled:opacity-40 " +
                (range === r ? "text-accent font-bold" : "")
              }
              onClick={() => period(r)}
            >
              {label}
            </button>
          ))}
        </div>
        {message && (
          <p role="status">
            {message} <button onClick={() => select([...ids])}>Retry</button>
          </p>
        )}
        {series.length > 0 &&
          (dates.length > 1 ? (
            <>
              <p className="text-text-secondary">
                Change since {dates[0]} · Common observations through{" "}
                {dates.at(-1)} IST
              </p>
              <ResponsiveContainer width="100%" height={290}>
                <LineChart data={chart}>
                  <CartesianGrid vertical={false} strokeOpacity={0.15} />
                  <XAxis dataKey="date" minTickGap={50} fontSize={10} />
                  <YAxis unit="%" width={60} fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-secondary, #151924)",
                      borderRadius: 10,
                    }}
                  />
                  {series.map((s, i) => (
                    <Line
                      strokeWidth={2}
                      dot={false}
                      key={s.id}
                      dataKey={"p" + i}
                      name={s.id}
                      stroke={colors[i]}
                      unit="%"
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </>
          ) : (
            <p>
              No overlapping history. Remove an instrument to compare other
              dates.
            </p>
          ))}
      </section>
      <div className="grid md:grid-cols-2 gap-4">
        {series.map((s, i) => {
          const last = s.bars.at(-1)!;
          const m = metrics(
            aligned[i],
            aligned[series.findIndex((s) => s.id === "INDEX:NIFTY")] || [],
          );
          return (
            <section key={s.id} className="card-static p-5 space-y-2">
              <strong style={{ color: colors[i] }}>
                {s.id} · {s.name}
              </strong>
              <p>{s.category}</p>
              <div className="text-xl font-bold">
                {s.id.startsWith("INDEX") ? "" : "₹"}
                {last.close}{" "}
                <small className="text-xs font-normal">{last.time}</small>
              </div>
              <p className="text-text-secondary text-xs">
                {s.source} · {s.stale ? "Stale cache" : "Fetched"}{" "}
                {new Date(s.fetched).toLocaleString("en-IN")}
              </p>
              {dates.length > 1 && (
                <dl className="grid grid-cols-2 gap-2 pt-2">
                  {Object.entries({
                    Return: fmt(m.change),
                    "Max drawdown": fmt(m.drawdown),
                    ...(daily
                      ? {
                          CAGR: fmt(m.cagr),
                          Volatility: fmt(m.vol),
                          Sharpe: fmt(m.sharpe, false),
                          "NIFTY beta": fmt(m.beta, false),
                          "SMA 20/50": fmt(m.strategy),
                        }
                      : {}),
                  }).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-text-secondary">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {!s.id.startsWith("INDEX") && (
                <a
                  className="text-accent inline-block pt-2"
                  href={"/ledger?id=" + encodeURIComponent(s.id)}
                >
                  Record a transaction →
                </a>
              )}
            </section>
          );
        })}
      </div>
      <details className="card-static p-4">
        <summary>How these figures work</summary>
        <p className="pt-2">
          Returns use matching closes or NAVs, excluding distributions and
          costs. Corporate actions may distort history. Volatility and Sharpe
          use 252 sessions and a zero risk-free rate. Add NIFTY for beta. CAGR
          requires a year. The simulation starts in cash, holds when the
          20-session average exceeds the 50-session average and trades at the
          next close. It needs at least 52 observations. Past returns do not
          predict performance.
        </p>
      </details>
      <SavedItems
        kind="research"
        value={{ ids, range }}
        restore={(v) => {
          if (
            Array.isArray(v.ids) &&
            v.ids.length <= 4 &&
            v.ids.every((x) => typeof x === "string") &&
            typeof v.range === "string"
          ) {
            select(v.ids);
            period(v.range);
          }
        }}
      />
    </main>
  );
}
