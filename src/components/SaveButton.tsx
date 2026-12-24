'use client';
import {useEffect,useState} from 'react';
import {Bookmark} from 'lucide-react';
import {bookmarksAPI} from '@/lib/api';

export default function SaveButton({kind,target}:{kind:'stock'|'fund'|'news'|'module',target:string}) {
  const [saved,setSaved]=useState<string>();
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let current=true;
    setBusy(true);
    bookmarksAPI.get(kind).then(({bookmarks})=>{
      if(current) setSaved(bookmarks.find(b=>(kind==='stock'?b.stock?.symbol:kind==='fund'?b.fund?.id:kind==='news'?b.news?.id:b.module?.id)===target)?.id);
    }).catch(()=>{if(current)setError(true)}).finally(()=>{if(current)setBusy(false)});
    return ()=>{current=false};
  },[kind,target]);
  async function toggle(){
    setBusy(true);
    setError(false);
    try {
      if(saved){await bookmarksAPI.remove(saved);setSaved(undefined)}
      else {
        const result=await bookmarksAPI.add(kind,kind==='stock'?{stockSymbol:target}:kind==='fund'?{fundId:target}:kind==='news'?{newsId:target}:{moduleId:target});
        setSaved(result.bookmark.id);
      }
    } catch {setError(true)} finally {setBusy(false)}
  }
  return <button disabled={busy} onClick={toggle} aria-pressed={!!saved}
    className="inline-flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent disabled:opacity-50">
    <Bookmark size={16} fill={saved?'currentColor':'none'}/>{error?'Retry':busy?'Loading…':saved?'Saved':'Save'}
  </button>;
}
