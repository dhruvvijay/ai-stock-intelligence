'use client';
import {useEffect,useState} from 'react';
import {fetchJSON} from '@/lib/api';

type Entry<T>={id:string,label:string,createdAt:string,payload:T};
export default function SavedItems<T extends object>({kind,value,restore,describe}:{kind:'research'|'plan'|'screen'|'risk'|'sip',value:T,restore?:(value:T)=>void,describe?:(value:T)=>string}){
  const [items,setItems]=useState<Entry<T>[]>([]);
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const key={research:'comparison',plan:'projection',risk:'assessment',screen:'screen',sip:'plan'}[kind];
  useEffect(()=>{fetchJSON<Entry<T>[]>('/api/saved?kind='+kind).then(setItems).catch(e=>setError(e.message))},[kind]);
  async function change(id?:string){
    setBusy(true);setError('');
    try{
      if(id)await fetchJSON('/api/saved?id='+id,{method:'DELETE'});
      else await fetchJSON('/api/saved',{method:'POST',body:JSON.stringify({kind,label:name.trim()||'My '+key+' '+(items.length+1),payload:value})});
      setName('');
      setItems(await fetchJSON<Entry<T>[]>('/api/saved?kind='+kind));
    }catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  return <section className="card-static p-4 text-sm space-y-3">
    <form className="flex items-center gap-3 flex-wrap" onSubmit={e=>{e.preventDefault();change()}}>
      <input className="account-field !mt-0 !w-auto max-w-full" placeholder="Optional name" maxLength={90} value={name} onChange={e=>setName(e.target.value)}/>
      <button className="account-primary" disabled={busy}>Save {key}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {items.map(i=><div className="flex flex-wrap gap-3 items-center border-t border-border pt-3" key={i.id}>
      <span className="break-all">{i.label}</span><span className="text-xs text-text-secondary">{new Date(i.createdAt).toLocaleDateString('en-IN')} · {describe?.(i.payload)}</span>
      {restore&&<button className="ml-auto text-accent" onClick={()=>restore(i.payload)}>Load</button>}
      <button disabled={busy} className="text-red-400" onClick={()=>change(i.id)}>Delete</button>
    </div>)}
  </section>
}
