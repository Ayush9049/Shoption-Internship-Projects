'use client';

import React from 'react';
import Image from 'next/image';
import { useRouter, usePathname } from 'next/navigation';
import {
  Rocket,
  Building2,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Layers,
  LayoutGrid,
  ReceiptText,
  Plus,
  ArrowLeft,
  Ticket,
} from 'lucide-react';

export type SidebarTab =
  | 'getting_started'
  | 'registrations'
  | 'organizations'
  | 'product_pricing'
  | 'features_modules'
  | 'pricing_billing'
  | 'addons'
  | 'coupon_referrals'
  | 'settings';

export interface NavigationItem {
  label: string;
  href: string;
  icon: React.ElementType;
  tab?: SidebarTab;
}

// Navigation items array:
export const navigationItems: NavigationItem[] = [
  {
    label: "Getting Started",
    href: "/",
    icon: Rocket,
    tab: "registrations",
  },
  {
    label: "Organization Profile",
    href: "/organizations",
    icon: Building2,
    tab: "organizations",
  },
  {
    label: "Plan Management",
    href: "/product-pricing",
    icon: Layers,
    tab: "product_pricing",
  },
  {
    label: "Coupon & Referrals",
    href: "/coupon-referrals",
    icon: Ticket,
    tab: "coupon_referrals",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    tab: "settings",
  },
];

interface SidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  user?: {
    name: string;
    role: string;
    email?: string;
  } | null;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  isCollapsed,
  onToggleCollapse,
  user,
  onLogout,
}) => {
  const userName = user?.name || 'Test Owner';
  const userRole = user?.role || 'Owner portal';
  const router = useRouter();
  const pathname = usePathname();

  // Determine whether current view is inside the Product & Pricing console
  const isProductPricingMode =
    activeTab === 'product_pricing' ||
    activeTab === 'features_modules' ||
    activeTab === 'pricing_billing' ||
    activeTab === 'addons';

  return (
    <aside
      className={`h-screen sticky top-0 bg-[#070D18] border-r border-slate-800/80 flex flex-col justify-between transition-all duration-300 ease-in-out z-40 shrink-0 select-none ${
        isCollapsed ? 'w-20 px-3 py-5' : 'w-64 sm:w-68 px-4.5 py-5'
      }`}
    >
      {/* Top Section: Branding, Collapse & Menu List */}
      <div className="space-y-5 overflow-y-auto custom-scrollbar">
        {/* Header Logo, ERP Badge & Collapse Button */}
        <div className="flex items-center justify-between pb-1">
          {!isCollapsed ? (
            <div className="flex items-center space-x-2.5">
              <div className="flex items-center space-x-2">
                <Image
                  src="/leadlens_logo.svg"
                  alt="LeadLens Logo"
                  width={130}
                  height={34}
                  priority
                  className="h-7.5 w-auto object-contain"
                />
              </div>
              <span className="bg-[#0E2442] border border-[#1E40AF]/50 text-[#38BDF8] text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">
                ERP
              </span>
            </div>
          ) : (
            <div className="mx-auto">
              <Image
                src="/leadlens_icon.svg"
                alt="LeadLens Icon"
                width={32}
                height={32}
                priority
                className="h-8 w-8 object-contain"
              />
            </div>
          )}

          {/* Toggle Sidebar Collapse Button (<< / >>) */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer ${
              isCollapsed ? 'mx-auto mt-2' : ''
            }`}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? (
              <ChevronsRight className="w-4 h-4 text-slate-400 hover:text-slate-100" />
            ) : (
              <ChevronsLeft className="w-4 h-4 text-slate-400 hover:text-slate-100" />
            )}
          </button>
        </div>

        {/* Navigation Section */}
        {isProductPricingMode ? (
          /* Dedicated Product & Pricing Menu Bar matching exact screenshot */
          <nav className="space-y-5">
            {/* Quick Switcher back to General Owner Portal */}
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => onTabChange('registrations')}
                className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-sky-300 hover:bg-slate-800/40 transition-colors cursor-pointer border border-slate-800/60"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>← Back to Owner Portal</span>
              </button>
            )}

            {/* PRODUCT & PRICING Category */}
            <div className="space-y-1.5">
              {!isCollapsed && (
                <div className="px-3 text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                  PRODUCT &amp; PRICING
                </div>
              )}

              <div className="space-y-1">
                {/* 1. Plan Management */}
                <button
                  type="button"
                  onClick={() => onTabChange('product_pricing')}
                  title={isCollapsed ? 'Plan Management' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    activeTab === 'product_pricing'
                      ? 'bg-[#1D68F2] text-white font-semibold shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Layers className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Plan Management
                      </span>
                    )}
                  </div>
                </button>

                {/* 2. Features & Modules */}
                <button
                  type="button"
                  onClick={() => onTabChange('features_modules')}
                  title={isCollapsed ? 'Features & Modules' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    activeTab === 'features_modules'
                      ? 'bg-[#1D68F2] text-white font-semibold shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <LayoutGrid className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Features &amp; Modules
                      </span>
                    )}
                  </div>
                </button>

                {/* 3. Pricing & Billing */}
                <button
                  type="button"
                  onClick={() => onTabChange('pricing_billing')}
                  title={isCollapsed ? 'Pricing & Billing' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    activeTab === 'pricing_billing'
                      ? 'bg-[#1D68F2] text-white font-semibold shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <ReceiptText className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Pricing &amp; Billing
                      </span>
                    )}
                  </div>
                </button>

                {/* 4. Add-ons */}
                <button
                  type="button"
                  onClick={() => onTabChange('addons')}
                  title={isCollapsed ? 'Add-ons' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    activeTab === 'addons'
                      ? 'bg-[#1D68F2] text-white font-semibold shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Plus className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Add-ons
                      </span>
                    )}
                  </div>
                </button>

                {/* 5. Coupon & Referrals */}
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('coupon_referrals');
                    if (pathname !== '/coupon-referrals') {
                      router.push('/coupon-referrals');
                    }
                  }}
                  title={isCollapsed ? 'Coupon & Referrals' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    pathname === '/coupon-referrals'
                      ? 'bg-[#1D68F2] text-white font-semibold shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Ticket className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Coupon &amp; Referrals
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* MANAGE Category Header */}
            <div className="space-y-1.5 pt-1">
              {!isCollapsed && (
                <div className="px-3 text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                  MANAGE
                </div>
              )}
            </div>
          </nav>
        ) : (
          /* General Owner Portal Menu Bar */
          <nav className="space-y-5">
            {/* Main Navigation */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onTabChange('registrations')}
                title={isCollapsed ? 'Getting Started' : undefined}
                className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                  isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                } ${
                  activeTab === 'registrations' || activeTab === 'getting_started'
                    ? 'bg-[#192742] text-white font-semibold border border-[#2B3B5C] shadow-md shadow-blue-950/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <Rocket className="w-4.5 h-4.5 shrink-0" />
                  {!isCollapsed && (
                    <span className="text-xs font-semibold tracking-tight truncate">
                      Getting Started
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('organizations')}
                title={isCollapsed ? 'Organization Profile' : undefined}
                className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                  isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                } ${
                  activeTab === 'organizations'
                    ? 'bg-[#192742] text-white font-semibold border border-[#2B3B5C] shadow-md shadow-blue-950/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <Building2 className="w-4.5 h-4.5 shrink-0" />
                  {!isCollapsed && (
                    <span className="text-xs font-semibold tracking-tight truncate">
                      Organization Profile
                    </span>
                  )}
                </div>
              </button>
            </div>

            {/* PRODUCT & PRICING Category */}
            <div className="space-y-1.5">
              {!isCollapsed && (
                <div className="px-3 text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                  PRODUCT &amp; PRICING
                </div>
              )}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onTabChange('product_pricing')}
                  title={isCollapsed ? 'Plan Management' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Layers className="w-4.5 h-4.5 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Plan Management
                      </span>
                    )}
                  </div>
                </button>

                {/* Coupon & Referrals */}
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('coupon_referrals');
                    if (pathname !== '/coupon-referrals') {
                      router.push('/coupon-referrals');
                    }
                  }}
                  title={isCollapsed ? 'Coupon & Referrals' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    activeTab === 'coupon_referrals' || pathname === '/coupon-referrals'
                      ? 'bg-[#192742] text-white font-semibold border border-[#2B3B5C] shadow-md shadow-blue-950/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Ticket className="w-4.5 h-4.5 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Coupon &amp; Referrals
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* SYSTEM Category */}
            <div className="space-y-1.5">
              {!isCollapsed && (
                <div className="px-3 text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                  SYSTEM
                </div>
              )}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onTabChange('settings')}
                  title={isCollapsed ? 'Settings' : undefined}
                  className={`w-full flex items-center justify-between transition-all duration-200 cursor-pointer ${
                    isCollapsed ? 'justify-center p-3 rounded-xl' : 'px-3.5 py-2.5 rounded-xl'
                  } ${
                    activeTab === 'settings'
                      ? 'bg-[#192742] text-white font-semibold border border-[#2B3B5C] shadow-md shadow-blue-950/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Settings className="w-4.5 h-4.5 shrink-0" />
                    {!isCollapsed && (
                      <span className="text-xs font-semibold tracking-tight truncate">
                        Settings
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </div>
          </nav>
        )}
      </div>

      {/* Footer User Profile & Logout Action matching screenshot */}
      <div className="pt-4 border-t border-slate-800/80">
        {!isCollapsed ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3 min-w-0">
              {/* User Avatar Circle */}
              <div className="h-9.5 w-9.5 rounded-full bg-slate-800 border border-slate-700/80 flex items-center justify-center shrink-0 overflow-hidden relative shadow-md">
                <div className="h-full w-full bg-gradient-to-tr from-blue-700 via-indigo-600 to-purple-600 flex items-center justify-center text-white font-extrabold text-xs">
                  {userName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .substring(0, 2)
                    .toUpperCase() || 'TO'}
                </div>
              </div>

              {/* User Name & Role */}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-100 truncate">
                  {userName}
                </div>
                <div className="text-[11px] text-slate-400 font-medium truncate">
                  {userRole}
                </div>
              </div>
            </div>

            {/* Logout Action */}
            <button
              type="button"
              onClick={onLogout || (() => router.push('/login'))}
              className="p-2 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-950/60 transition-colors ml-2 cursor-pointer shrink-0"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center space-y-3">
            <div
              className="h-9.5 w-9.5 rounded-full bg-gradient-to-tr from-blue-700 to-purple-600 border border-slate-700/80 flex items-center justify-center text-white font-extrabold text-xs shadow-md"
              title={`${userName} (${userRole})`}
            >
              {userName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .substring(0, 2)
                .toUpperCase() || 'TO'}
            </div>
            <button
              type="button"
              onClick={onLogout || (() => router.push('/login'))}
              className="p-2 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-950/60 transition-colors cursor-pointer"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
