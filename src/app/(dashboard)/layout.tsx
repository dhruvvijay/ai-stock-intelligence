import DashboardShell from '@/components/layout/DashboardShell';

// The shell contains only public reference content. Private records are
// retrieved exclusively by session-checked API handlers after verification.
export default function Layout({children}:{children:React.ReactNode}){
  return <DashboardShell>{children}</DashboardShell>;
}
