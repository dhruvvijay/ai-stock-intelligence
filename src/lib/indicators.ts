export function calculateRSI(prices:number[],period=14){
  if(prices.length<=period)throw new RangeError('Insufficient history');
  let gain=0,loss=0;
  for(let i=1;i<prices.length;i++){
    const change=prices[i]-prices[i-1];
    const weight=i<=period?1:(period-1)/period;
    gain=gain*weight+Math.max(change,0)/period;
    loss=loss*weight+Math.max(-change,0)/period;
  }
  return gain+loss===0?50:Number((100*gain/(gain+loss)).toFixed(2));
}
function ema(values:number[],n:number){
  let value=values.slice(0,n).reduce((sum,x)=>sum+x,0)/n;
  const series=[value];
  for(const x of values.slice(n)){
    value+=(x-value)*2/(n+1);
    series.push(value);
  }
  return series;
}
export function calculateMACD(prices:number[]){
  if(prices.length<34)throw new RangeError('Insufficient history');
  const fast=ema(prices,12).slice(14);
  const series=ema(prices,26).map((slow,i)=>fast[i]-slow);
  const macd=series.at(-1)!;
  const signal=ema(series,9).at(-1)!;
  return {macdLine:+macd.toFixed(2),signal:+signal.toFixed(2),histogram:+(macd-signal).toFixed(2)};
}
