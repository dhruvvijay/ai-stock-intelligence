type Point = { time: string; close: number };
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export function metrics(rows: Point[], benchmark: Point[]) {
  const prices = rows.map((x) => x.close),
    n = prices.length;
  const returns = prices.slice(1).map((x, i) => x / prices[i] - 1);
  const mean = sum(returns) / returns.length;
  const sd = Math.sqrt(sum(returns.map((x) => (x - mean) ** 2)) / (n - 2));
  let peak = 0,
    drawdown = 0,
    wealth = 1;
  const ref = new Map(benchmark.map((x) => [x.time, x.close]));
  const pairs: number[][] = [];
  for (let i = 0; i < n; i++) {
    peak = Math.max(prices[i], peak);
    drawdown = Math.min(drawdown, prices[i] / peak - 1);
    if (i) {
      const a = ref.get(rows[i - 1].time),
        b = ref.get(rows[i].time);
      if (a && b) pairs.push([returns[i - 1], b / a - 1]);
    }
    // Signal after bar i-2, trade at the following close.
    if (
      i >= 51 &&
      sum(prices.slice(i - 21, i - 1)) / 20 >
        sum(prices.slice(i - 51, i - 1)) / 50
    )
      wealth *= prices[i] / prices[i - 1];
  }
  const m = sum(pairs.map((x) => x[1])) / pairs.length;
  const beta =
    sum(pairs.map(([x, y]) => x * (y - m))) /
    sum(pairs.map(([, y]) => (y - m) ** 2));
  const ratio = prices[n - 1] / prices[0],
    days = (Date.parse(rows[n - 1].time) - Date.parse(rows[0].time)) / 86400000;
  return {
    change: ratio - 1,
    drawdown,
    vol: n > 2 ? sd * Math.sqrt(252) : NaN,
    sharpe: n > 2 && sd ? (mean / sd) * Math.sqrt(252) : NaN,
    beta: pairs.length >= 3 ? beta : NaN,
    cagr: days >= 365 ? ratio ** (365 / days) - 1 : NaN,
    strategy: n >= 52 ? wealth - 1 : NaN,
  };
}
export type Trade = {
  instrument: string;
  units: number;
  price: number;
  day: string;
  fee: number;
  action: string;
};
export function book(rows: Trade[]) {
  const positions = new Map<
    string,
    { units: number; cost: number; realized: number; income: number }
  >();
  const cash = new Map<string, number>();
  for (const r of rows) {
    const p = positions.get(r.instrument) ?? {
      units: 0,
      cost: 0,
      realized: 0,
      income: 0,
    };
    let flow = -r.fee;
    const total = r.units * r.price;
    if (r.action === "buy") {
      p.units += r.units;
      p.cost += total + r.fee;
      flow -= total;
    } else {
      if (!p.units || (r.action !== "split" && r.units > p.units + 1e-9))
        throw Error("Insufficient units for " + r.instrument + " on " + r.day);
      if (r.action === "split") p.units *= r.units;
      else {
        flow += total;
        if (r.action === "sell") {
          const cost = (p.cost * r.units) / p.units;
          p.realized += flow - cost;
          p.cost -= cost;
          p.units -= r.units;
          if (p.units < 1e-9) {
            p.units = 0;
            p.cost = 0;
          }
        } else if (r.action === "dividend") p.income += flow;
        else throw Error("Unknown action");
      }
    }
    if (p.units > 1e12 || (p.units > 0 && p.units < 1e-9))
      throw Error("Units outside supported range");
    cash.set(r.day, (cash.get(r.day) || 0) + flow);
    positions.set(r.instrument, p);
  }
  return { positions, cash };
}
export function xirr(cash: Map<string, number>) {
  const entries = [...cash]
    .filter(([, v]) => v !== 0)
    .sort(([a], [b]) => a.localeCompare(b));
  const start = Date.parse(entries[0]?.[0]);
  let positive = false;
  for (const [, v] of entries) {
    if (v > 0) positive = true;
    else if (positive) return NaN;
  }
  if (!positive || !(entries[0][1] < 0)) return NaN;
  const npv = (r: number) =>
    sum(
      entries.map(
        ([d, v]) => v / (1 + r) ** ((Date.parse(d) - start) / 31536000000),
      ),
    );
  let low = -0.999999,
    high = 1000;
  if (!(npv(low) > 0 && npv(high) < 0)) return NaN;
  for (let i = 0; i < 90; i++) {
    const mid = (low + high) / 2;
    if (npv(mid) > 0) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}
