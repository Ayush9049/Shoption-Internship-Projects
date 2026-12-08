'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, FileText, Send, CalendarClock, MessageSquareCode, LogOut, CircleDollarSign } from 'lucide-react';
interface SidebarProps {
  className?: string;
}

export function Sidebar({ className = '' }: SidebarProps) {
  const pathname = usePathname();
  const logout = () => {
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const navItems = [
    {
      name: 'Dashboard',
      href: '/',
      icon: LayoutDashboard,
    },
    {
      name: 'Templates',
      href: '/templates',
      icon: FileText,
    },
    {
      name: 'Send Campaign',
      href: '/send',
      icon: Send,
    },
    {
      name: 'Scheduled Jobs',
      href: '/scheduled',
      icon: CalendarClock,
    },
    {
      name: 'Pricing & Billing',
      href: '/pricing',
      icon: CircleDollarSign,
    },
  ];

  return (
    <aside className={`w-64 bg-[#075E54] text-white flex flex-col border-r border-[#128C7E]/20 h-screen shrink-0 ${className}`}>
      {/* Brand Header Logo Area */}
      <div className="p-6 border-b border-[#128C7E]/40 flex items-center gap-3">
        <div className="h-9 w-9 bg-[#25D366] rounded-xl flex items-center justify-center text-white shadow-md">
          <MessageSquareCode className="h-5.5 w-5.5" />
        </div>
        <div>
          <h1 className="font-bold text-base tracking-tight text-white leading-tight">Shoption</h1>
          <p className="text-[10px] text-emerald-300 font-semibold tracking-wider uppercase mt-0.5">Comm Manager</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? 'bg-[#128C7E] text-white shadow-sm border-l-4 border-[#25D366] pl-3'
                  : 'text-emerald-100 hover:bg-[#128C7E]/35 hover:text-white'
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-[#25D366]' : 'text-emerald-200'}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Log Out Button */}
      <div className="px-4 py-2">
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-rose-200 hover:bg-rose-500/20 hover:text-white cursor-pointer"
        >
          <LogOut className="h-5 w-5 shrink-0 text-rose-300" />
          <span>Log Out</span>
        </button>
      </div>

      {/* Footer Branding Info */}
      <div className="p-4 border-t border-[#128C7E]/30 text-center">
        <p className="text-[10px] text-emerald-200/60 font-mono">
          WhatsApp Business API v24.0
        </p>
      </div>
    </aside>
  );
}
export default Sidebar;
