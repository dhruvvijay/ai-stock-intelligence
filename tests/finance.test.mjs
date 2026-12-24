import {test} from 'node:test';
import assert from 'node:assert/strict';
import {metrics,book,xirr} from '../src/lib/finance.ts';
test('cash flows include fees, distributions and splits',()=>{
 const r={instrument:'NSE:TCS',day:'2025-01-01',units:10,price:100,fee:20,action:'buy'};
 const {positions,cash}=book([r,{...r,action:'sell',units:4,price:120,fee:5},{...r,action:'split',units:2,price:0,fee:0},{...r,action:'dividend',units:12,price:2,fee:0}]);
 assert.deepEqual(positions.get(r.instrument),{units:12,cost:612,income:24,realized:67});
 assert.equal(cash.get(r.day),-521);
});
test('annualized rate rejects ambiguous cash flow series',()=>{
 const c=new Map([['2025-01-01',-100],['2026-01-01',110]]);
 assert.ok(Math.abs(xirr(c)-.1)<1e-9);
 c.set('2026-04-01',-1);
 assert.ok(Number.isNaN(xirr(c)));
});
test('benchmark beta, drawdown and delayed execution',()=>{
 const bars=Array.from({length:52},(_,i)=>({time:String(i),close:i===51?75:100+i}));
 const m=metrics(bars,bars);
 assert.equal(m.drawdown,-.5);
 assert.ok(Math.abs(m.beta-1)<1e-9);
 assert.equal(m.strategy,-.5);
});
