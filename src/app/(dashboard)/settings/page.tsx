'use client';
import Recovery from '@/components/Recovery';
import {useEffect,useState} from 'react';
import {account,type Profile} from '@/lib/api';
import {useAppStore} from '@/store/app-store';

export default function Settings(){
  const [user,setUser]=useState<Profile>();
  const [message,setMessage]=useState('');
  const theme=useAppStore(s=>s.theme);
  useEffect(()=>{account().then(setUser).catch(e=>setMessage(e.message))},[]);
  if(!user)return <p>{message||'Loading settings…'}</p>;
  async function save(event:React.FormEvent<HTMLFormElement>,security=false){
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    setMessage('Saving…');
    try {
      if(security){
        await account({action:'password',...Object.fromEntries(values)});
        location.replace('/login');
      }else{
        await account({action:'preferences',data:{experience:values.get('experience'),emailAlerts:values.has('emailAlerts'),name:values.get('name'),theme:values.get('theme'),priceAlerts:values.has('priceAlerts'),riskPreference:values.get('riskPreference')}});
        location.reload();
      }
    }catch(e){setMessage((e as Error).message)}
  }
  return <div className="max-w-2xl space-y-6 text-sm">
    <h1 className="text-2xl font-bold">Account settings</h1>
    <form className="card-static p-6 space-y-5" onSubmit={e=>save(e)}>
      <h2 className="text-lg font-semibold">Profile · {user.email}</h2>
      <label className="block">Name<input className="account-field" name="name" defaultValue={user.name} required maxLength={70}/></label>
      <label className="block">Experience<select className="account-field" name="experience" defaultValue={user.experience}><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
      {user.emailVerified&&<label><input type="checkbox" name="emailAlerts" defaultChecked={user.emailAlerts}/> Email triggered alerts</label>}
      <label className="block">Appearance<select className="account-field" key={theme} name="theme" defaultValue={theme}><option value="dark">Dark</option><option value="light">Light</option></select></label>
      <label className="block">Risk preference<select className="account-field" name="riskPreference" defaultValue={user.riskPreference}>{['conservative','moderate','aggressive'].map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="flex gap-2"><input type="checkbox" name="priceAlerts" defaultChecked={user.priceAlerts}/>Check price alerts in the app</label>
      <button className="account-primary">Save changes</button>
    </form>
    <form className="card-static p-6 space-y-5" onSubmit={e=>save(e,true)}>
      <h2 className="text-lg font-semibold">Change password</h2>
      <label className="block">Current password<input className="account-field" name="current" type="password" autoComplete="current-password" required/></label>
      <label className="block">New password<input className="account-field" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required/></label>
      <button className="account-primary">Change password and sign out everywhere</button>
    </form>
    <Recovery settings verified={user.emailVerified}/>
    <p role="status">{message}</p>
  </div>
}
