'use client';

import TopNavbar from '@/components/layout/TopNavbar';
import Sidebar from '@/components/layout/Sidebar';
import { useAppStore } from '@/store/app-store';
import {useEffect,useState} from 'react';
import {account,type Profile} from '@/lib/api';
import { cn } from '@/lib/utils';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { sidebarCollapsed,setTheme } = useAppStore();
  const [profile,setProfile]=useState<Profile>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    account().then(user=>{
      if(!active)return;
      setTheme(user.theme);
      document.documentElement.classList.toggle('dark',user.theme==='dark');
      setProfile(user);
    }).catch(()=>{if(active)setFailed(true)});
    return ()=>{active=false};
  },[setTheme]);
  if(!profile)return <main className="min-h-screen grid place-items-center text-sm">
    {failed?<a className="text-accent" href="/login">Could not verify session. Return to sign in</a>:'Checking your session…'}
  </main>;

  return (
    <div className="min-h-screen mesh-gradient">
      <TopNavbar profile={profile} />
      <Sidebar />
      <main
        className={cn(
          'pt-16 transition-all duration-300',
          sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-64'
        )}
      >
        <div className="min-h-[calc(100vh-4rem)] p-4 lg:p-6">
          <aside className="mb-4 rounded-lg border border-accent/25 bg-accent/10 px-4 py-2 text-xs text-text-secondary"><strong className="text-accent">Educational preview</strong> · Sample data unless a provider is named · Delayed history · No trade execution</aside>
          {children}
        </div>
      </main>
    </div>
  );
}
