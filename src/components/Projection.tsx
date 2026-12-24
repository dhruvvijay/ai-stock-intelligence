"use client";
import { useState } from "react";
import SavedItems from "./SavedItems";
const initial = {
  income: 60000,
  expenses: 35000,
  reserve: 90000,
  invested: 100000,
  monthly: 10000,
  years: 10,
  growth: 9,
  inflation: 5,
  goal: 2000000,
};
const labels = [
  "Monthly income",
  "Monthly expenses",
  "Emergency savings",
  "Current investments",
  "Monthly investment",
  "Years",
  "Annual return %",
  "Inflation %",
  "Goal in today’s ₹",
];
const amount = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export default function Projection() {
  const [p, set] = useState(initial);
  const rate = (1 + p.growth / 100) ** (1 / 12) - 1,
    n = p.years * 12;
  const factor = (1 + rate) ** n;
  const future =
    p.invested * factor + p.monthly * (rate ? (factor - 1) / rate : n);
  const real = future / (1 + p.inflation / 100) ** p.years;
  return (
    <details className="card-static p-5 text-sm">
      <summary className="cursor-pointer font-semibold">
        Goal planning &amp; inflation
      </summary>
      <div className="grid sm:grid-cols-3 gap-4 my-4">
        {Object.entries(p).map(([k, v], i) => (
          <label key={k}>
            {labels[i]}
            <input
              className="account-field"
              type="number"
              value={v}
              onChange={(e) =>
                set({
                  ...p,
                  [k]: Math.max(
                    k === "growth" ? -99 : 0,
                    Math.min(
                      ["years", "growth", "inflation"].includes(k) ? 100 : 1e12,
                      +e.target.value,
                    ),
                  ),
                })
              }
            />
          </label>
        ))}
      </div>
      <p>
        Monthly surplus {amount(p.income - p.expenses)} · Emergency buffer{" "}
        {p.expenses ? (p.reserve / p.expenses).toFixed(1) + " months" : "—"}
      </p>
      {p.monthly > p.income - p.expenses && (
        <p className="text-amber-500">
          Planned contributions exceed monthly surplus.
        </p>
      )}
      <p className="my-3">
        Future value {amount(future)} · Today’s value {amount(real)} ·{" "}
        {real >= p.goal ? "Surplus" : "Gap"} {amount(Math.abs(real - p.goal))}
      </p>
      <p className="mb-4 text-text-secondary">
        Illustration with constant effective returns, month-end deposits and no
        tax or charges.
      </p>
      <SavedItems
        kind="plan"
        value={p}
        restore={(v) => {
          if (
            Object.keys(initial).every((k) =>
              Number.isFinite(v[k as keyof typeof initial]),
            )
          )
            set(
              Object.fromEntries(
                Object.keys(initial).map((k) => [
                  k,
                  v[k as keyof typeof initial],
                ]),
              ) as typeof initial,
            );
        }}
      />
    </details>
  );
}
