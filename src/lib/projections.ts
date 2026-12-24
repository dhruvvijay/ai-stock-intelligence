export function calculateSIP(monthly: number, years: number, rate: number) {
  const n = years * 12;
  const r = rate / 100 / 12;
  if (r === 0) return { corpus: monthly * n, invested: monthly * n, gains: 0 };
  const corpus = monthly * ((Math.expm1(n*Math.log1p(r))) / r) * (1 + r);
  const invested = monthly * n;
  return { corpus: Math.round(corpus), invested, gains: Math.round(corpus - invested) };
}

export function calculateLumpsum(amount: number, years: number, rate: number) {
  const corpus = amount * Math.pow(1 + rate / 100, years);
  return { corpus: Math.round(corpus), invested: amount, gains: Math.round(corpus - amount) };
}
