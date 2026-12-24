'use client';
import Recovery from '@/components/Recovery';
import {useEffect,useState} from 'react';
import {TrendingUp,ArrowRight,Eye,EyeOff,ShieldCheck} from 'lucide-react';
import {signIn,fetchJSON} from '@/lib/api';

export default function Login(){
  const [google,enable]=useState(false);
  useEffect(()=>{fetchJSON<{google:boolean}>('/api/identity').then(r=>enable(r.google)).catch(()=>enable(false));if(location.search.includes('google=failed'))setError('Google sign-in failed. Use your password and verify your email in Settings.')},[]);
  const [register,setRegister]=useState(false);
  const [busy,setBusy]=useState(false);
  const [visible,setVisible]=useState(false);
  const [error,setError]=useState('');
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    setBusy(true);setError('');
    try {
      const form=new FormData(event.currentTarget);
      await signIn({action:register?'register':'login',email:String(form.get('email')),
        password:String(form.get('password')),name:String(form.get('name')??'')});
      window.location.replace('/');
    } catch(e){setError((e as Error).message);setBusy(false)}
  }
  return <main className="min-h-screen grid lg:grid-cols-2 bg-[#090a12] text-white">
    <section className="hidden lg:flex flex-col justify-center relative overflow-hidden border-r border-white/10 px-[12%] bg-[radial-gradient(ellipse_at_50%_60%,#30215e_0%,#101125_63%,#0d0d1d_100%)]">
      <div className="flex items-center gap-3 text-3xl font-bold tracking-tight"><TrendingUp className="bg-violet-600 rounded-xl p-2" size={44}/>Stock<span className="-ml-3 text-violet-400">AI</span></div>
      <h2 className="text-5xl xl:text-6xl font-semibold leading-[1.11] tracking-tight mt-14">Your portfolio,<br/><span className="text-violet-300">in perspective.</span></h2>
      <p className="mt-5 text-slate-300 max-w-sm leading-7">Track your holdings, compare Indian stocks and funds, and plan your next investment.</p>
      <svg aria-hidden="true" viewBox="0 0 510 210" className="w-full mt-7 overflow-visible">
        <defs><linearGradient id="fill" x2="0" y2="1"><stop stopColor="#9862ff" stopOpacity=".38"/><stop offset="1" stopColor="#9862ff" stopOpacity="0"/></linearGradient><pattern id="grid" width="42" height="36" patternUnits="userSpaceOnUse"><path d="M42 0H0V36" stroke="#ffffff20" fill="none"/></pattern></defs>
        <rect width="510" height="210" fill="url(#grid)"/>
        <path d="M0 170L28 154 44 164 65 142 78 145 93 119 109 131 130 96 155 111 175 103 184 120 200 116 212 142 230 126 252 132 272 96 285 103 309 69 321 75 338 45 362 68 380 60 395 87 410 80 422 93 437 68 452 73 472 35 485 45 504 13V210H0Z" fill="url(#fill)"/>
        <path d="M0 170L28 154 44 164 65 142 78 145 93 119 109 131 130 96 155 111 175 103 184 120 200 116 212 142 230 126 252 132 272 96 285 103 309 69 321 75 338 45 362 68 380 60 395 87 410 80 422 93 437 68 452 73 472 35 485 45 504 13" fill="none" stroke="#b39aff" strokeWidth="3" strokeLinejoin="round"/>
        <circle cx="504" cy="13" r="13" fill="#af83ff44"/><circle cx="504" cy="13" r="5" fill="#dccaff"/>
      </svg>
    </section>
    <section className="flex flex-col justify-center items-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="lg:hidden mb-9 flex gap-2 text-2xl font-semibold"><TrendingUp size={32} className="text-violet-400"/>StockAI</div>
        <h1 className="text-3xl font-semibold tracking-tight">{register?'Create your account':'Welcome back'}</h1>
        <p className="text-slate-400 mt-2 text-sm">{register?'Start with an empty portfolio and a personal watchlist.':'Sign in to your StockAI workspace.'}</p>
        <form onSubmit={submit} className="mt-8 space-y-5 text-sm">
          {register&&<label className="block">Name<input className="account-field" name="name" required autoComplete="name" maxLength={70} placeholder="Your name"/></label>}
          <label className="block">Email address<input className="account-field" type="email" name="email" required autoComplete="email" placeholder="you@example.com"/></label>
          <div className="relative"><label className="block">Password<input className="account-field !pr-12" name="password" required type={visible?'text':'password'} minLength={10} maxLength={128} autoComplete={register?'new-password':'current-password'} placeholder="At least 10 characters"/></label>
          <button type="button" aria-label={visible?'Hide password':'Show password'} className="absolute right-4 bottom-3 text-slate-400" onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
          {error&&<p role="alert" className="text-rose-300">{error}</p>}
          <button disabled={busy} className="account-primary w-full flex justify-center gap-2 items-center !py-3">{busy?'Please wait…':register?'Create account':'Sign in'}<ArrowRight size={17}/></button>
        </form>
        {!register&&google&&<a className="block mt-4 text-center text-sm" href="/api/google?start=1" onClick={()=>{try{sessionStorage.removeItem('stockai.tab.v1')}catch{}}}>Sign in with Google · verified accounts</a>}
        {!register&&<Recovery/>}
        <p className="mt-6 text-sm text-slate-400 text-center">{register?'Already registered?':'New to StockAI?'} <button disabled={busy} onClick={()=>{setError('');setRegister(!register)}} className="text-violet-300 font-semibold">{register?'Sign in':'Create account'}</button></p>
        <div className="flex items-start gap-2 mt-10 text-xs leading-5 text-slate-400 border-t border-white/10 pt-5"><ShieldCheck size={18} className="shrink-0 text-violet-300"/>Educational app with sample and delayed market data. Use a unique password and practice holdings.</div>
      </div>
    </section>
  </main>
}
