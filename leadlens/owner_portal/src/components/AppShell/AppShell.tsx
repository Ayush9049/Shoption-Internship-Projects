'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar, SidebarTab } from '@/components/Sidebar';
import { Header } from '@/components/Header';

interface AppShellProps {
  children: React.ReactNode;
  breadcrumbs?: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const router = useRouter();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const handleTabChange = (tab: SidebarTab) => {
    if (tab === 'coupon_referrals') {
      router.push('/coupon-referrals');
    } else {
      router.push(`/?tab=${tab}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B15] text-slate-100 flex font-sans selection:bg-emerald-500 selection:text-slate-950 relative">
      <Sidebar
        activeTab="coupon_referrals"
        onTabChange={handleTabChange}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        user={{ name: 'Test Owner', role: 'Owner portal' }}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden">
        <Header
          title="Coupon & Referrals"
          category="PRODUCT & PRICING"
          isPolling={false}
          onTogglePolling={() => {}}
          onRefresh={() => {}}
          isRefreshing={false}
          user={{ name: 'Test Owner', role: 'Owner portal' }}
        />
        <main className="flex-1 min-w-0 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
};
