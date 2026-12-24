'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {fetchJSON} from '@/lib/api';

type Alerts={enabled:boolean,alerts:{provider:boolean,id:string,stock:{symbol:string,currentPrice:number},target:number,direction:string,triggeredAt:string|null}[]};
export default function AlertsPage(){
  const [data,setData]=useState<Alerts>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(body?:object,id?:string){
    setBusy(true);setError('');
    try{
      if(id)await fetchJSON('/api/alerts?id='+id,{method:'DELETE'});
      if(body)await fetchJSON('/api/alerts',{method:'POST',body:JSON.stringify(body)});
      setData(await fetchJSON<Alerts>('/api/alerts'));
      window.dispatchEvent(new Event('notifications'));
    }catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  useEffect(()=>{refresh({action:'check'})},[]);
  return <section className="space-y-5 max-w-4xl">
    <h1 className="text-2xl font-bold">Price alerts</h1>
    <p className="text-sm text-text-secondary">Select a sample price or the latest Upstox NSE close. Delayed provider checks skip unavailable or stale data. We check them when you open the app or this page, and when you add an alert. Each alert sends one in-app notification.</p>
    {data&&!data.enabled&&<Link className="text-accent" href="/settings">Checks paused. Enable in Settings →</Link>}
    <form className="card-static p-5 flex gap-3 flex-wrap items-end text-sm" onSubmit={e=>{
      e.preventDefault();const fields=new FormData(e.currentTarget);
      refresh({...Object.fromEntries(fields),provider:fields.has('provider'),target:Number(fields.get('target'))});
    }}>
      <label>Stock symbol<input className="account-field" required name="symbol" placeholder="RELIANCE"/></label>
      <label>Trigger<select className="account-field" name="direction"><option value="above">At or above</option><option value="below">At or below</option></select></label>
      <label>Target (₹)<input type="number" name="target" required min=".01" step=".01" className="account-field"/></label>
      <label><input type="checkbox" name="provider"/> Use NSE close</label>
      <button className="account-primary" disabled={busy}>Add alert</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    <button className="text-accent text-sm" disabled={busy} onClick={()=>refresh({action:'check'})}>Check prices now</button>
    {data?.alerts.map(a=><div key={a.id} className="card-static p-4 flex gap-4 items-center flex-wrap text-sm">
      <Link className="font-bold text-accent" href={'/stocks/'+a.stock.symbol}>{a.stock.symbol}</Link>
      <span>{a.provider?'Upstox NSE':'Sample ₹'+a.stock.currentPrice} · Target {a.direction} ₹{a.target}</span>
      <span className="ml-auto">{a.triggeredAt?'Triggered':data.enabled?'Watching':'Paused'}</span>
      <button disabled={busy} className="text-red-400" onClick={()=>refresh(undefined,a.id)}>Delete</button>
    </div>)}
  </section>
}
