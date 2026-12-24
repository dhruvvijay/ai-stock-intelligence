import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateRSI,calculateMACD} from '../src/lib/indicators.ts';
import {calculateSIP,calculateLumpsum} from '../src/lib/projections.ts';
test('monthly contributions at the beginning of each month',()=>{
  for(const rate of [0,0.5,12,24]){
    let value=0;
    for(let i=0;i<120;i++)value=(value+5000)*(1+rate/1200);
    const plan=calculateSIP(5000,10,rate);
    assert.equal(plan.corpus,Math.round(value));
    assert.equal(plan.invested,600000);
    assert.equal(plan.gains,plan.corpus-plan.invested);
  }
  assert.equal(calculateLumpsum(10000,2,10).corpus,12100);
});
test('RSI direction, flat prices and insufficient history',()=>{
  const prices=Array.from({length:60},(_,i)=>100+i);
  assert.equal(calculateRSI(prices),100);
  assert.equal(calculateRSI(prices.reverse()),0);
  assert.equal(calculateRSI(prices.fill(100)),50);
  assert.throws(()=>calculateRSI([1,2]),RangeError);
});
test('MACD uses nine-period EMA signal',()=>{
  const prices=Array.from({length:60},(_,i)=>100+i);
  assert.deepEqual(calculateMACD(prices),{macdLine:7,signal:7,histogram:0});
  prices.push(180);
  assert.deepEqual(calculateMACD(prices),{macdLine:8.6,signal:7.32,histogram:1.28});
});
