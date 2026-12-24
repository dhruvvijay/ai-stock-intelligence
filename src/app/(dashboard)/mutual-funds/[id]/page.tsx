import {prisma} from '@/lib/prisma';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import SaveButton from '@/components/SaveButton';

export default async function Fund({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const f=await prisma.mutualFund.findUnique({where:{id}});
  if(!f) notFound();
  const stats = [
    ['NAV', '₹'+f.nav.toFixed(2)],['Risk',f.riskRating],['Minimum SIP','₹'+f.minSIP],
    ['Expense ratio',f.expenseRatio+'%'],['Exit load',f.exitLoad],['Benchmark',f.benchmark],
    ['1-year return',f.return1Y+'%'],['3-year annualized',f.return3Y+'%'],['5-year annualized',f.return5Y+'%'],
    ['Fund manager',f.fundManager],['AUM','₹'+f.aum.toLocaleString('en-IN')+' Cr'],['Category',f.subCategory]
  ];
  return <article className="space-y-5">
    <Link className="text-sm text-accent" href="/mutual-funds">← Mutual Funds</Link>
    <h1 className="text-2xl font-bold">{f.name}</h1>
    <p className="text-text-secondary">{f.amc} · Sample NAV dated {f.navDate.toISOString().slice(0,10)}</p>
    <div className="flex gap-3"><SaveButton kind="fund" target={id}/>
      <Link className="rounded-lg bg-accent px-4 py-2 text-sm text-white" href={`/sip-planner?monthly=${f.minSIP}`}>Plan SIP</Link></div>
    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stats.map(([label,value])=>
      <div className="card-static p-5" key={label}><dt className="text-sm text-text-muted">{label}</dt>
      <dd className="mt-2 font-semibold">{value||'Unavailable'}</dd></div>)}</dl>
  </article>
}
