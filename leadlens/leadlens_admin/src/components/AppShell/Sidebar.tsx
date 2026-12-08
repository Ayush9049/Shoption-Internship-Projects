"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Phone,
  User,
  Users,
  BarChart2,
  Settings,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  LogOut,
  X,
  MessageSquare,
  Megaphone,
  Award,
} from "lucide-react";
import { useSession } from "@/lib/session";
import { clearStoredToken } from "@/lib/api";
import packageInfo from "../../../package.json";

const version = packageInfo.version;

interface SidebarProps {
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  hasChevron?: boolean;
  disabled?: boolean;
  children?: { label: string; href: string; disabled?: boolean }[];
}

export function Sidebar({ isMobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, can } = useSession();

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const submenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Submenus open state
  const [openSubmenus, setOpenSubmenus] = useState<Record<string, boolean>>({});

  // Clean up any legacy collapse setting
  useEffect(() => {
    try {
      localStorage.removeItem("leadlens_sidebar_collapsed");
    } catch {
      // ignore
    }
  }, []);

  // Auto-expand submenu if current route is a child
  useEffect(() => {
    if (
      pathname.startsWith("/autodialing-registry") ||
      (pathname.startsWith("/employees") && pathname !== "/employees/registry") ||
      pathname.startsWith("/active-plans") ||
      pathname.startsWith("/add-user") ||
      pathname.startsWith("/tree-view")
    ) {
      setOpenSubmenus((prev) => ({ ...prev, employees: true }));
    }
    if (
      pathname.startsWith("/designations") ||
      pathname.startsWith("/add-designation")
    ) {
      setOpenSubmenus((prev) => ({ ...prev, designations: true }));
    }
    if (
      (pathname.startsWith("/auto-dialer") || pathname.startsWith("/dialer") || pathname.startsWith("/manage-access")) &&
      pathname !== "/auto-dialer/leads" &&
      !pathname.startsWith("/auto-dialer/campaigns") &&
      pathname !== "/auto-dialer/time-pause"
    ) {
      setOpenSubmenus((prev) => ({ ...prev, "auto dialer": true }));
    }
    if (
      pathname.startsWith("/calling-analytics") ||
      pathname.startsWith("/employee-registry") ||
      pathname === "/employees/registry"
    ) {
      setOpenSubmenus((prev) => ({ ...prev, "calling analytics": true }));
    }
    if (pathname.startsWith("/whatsapp")) {
      setOpenSubmenus((prev) => ({ ...prev, "whatsapp channel": true, "whatsapp com": true }));
    }
    if (pathname.startsWith("/settings") || pathname === "/auto-dialer/time-pause") {
      setOpenSubmenus((prev) => ({ ...prev, settings: true }));
    }

    // Auto-scroll the sidebar slider to keep active link in view
    const timer = setTimeout(() => {
      const activeEl = scrollContainerRef.current?.querySelector('[data-active="true"]');
      if (activeEl && scrollContainerRef.current) {
        const linkRect = activeEl.getBoundingClientRect();
        const containerRect = scrollContainerRef.current.getBoundingClientRect();
        if (linkRect.bottom > containerRect.bottom - 20) {
          activeEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [pathname]);


  const toggleSubmenu = (key: string) => {
    setOpenSubmenus((prev) => {
      const willOpen = !prev[key];
      if (willOpen) {
        // Automatically slide down the scroll slider to smoothly bring the expanded dropdown into view
        setTimeout(() => {
          const target = submenuRefs.current[key];
          const container = scrollContainerRef.current;
          if (target && container) {
            const targetRect = target.getBoundingClientRect();
            const containerRect = container.getBoundingClientRect();
            const overflow = targetRect.bottom - containerRect.bottom;
            if (overflow > -40) {
              container.scrollBy({
                top: overflow + 50,
                behavior: "smooth",
              });
            }
          }
        }, 160);
      }
      return { ...prev, [key]: willOpen };
    });
  };

  const handleLogout = () => {
    clearStoredToken();
    router.push("/login");
  };

  const mainNavItems: NavItem[] = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: Home,
      hasChevron: false,
    },
    {
      label: "Leads",
      href: "/auto-dialer/leads",
      icon: User,
      hasChevron: false,
    },
    {
      label: "Campaigns",
      href: "/auto-dialer/campaigns",
      icon: Megaphone,
      hasChevron: false,
    },
    {
      label: "Auto Dialer",
      href: "/auto-dialer",
      icon: Phone,
      hasChevron: true,
      children: [
        { label: "Auto Dialer Settings", href: "/manage-access" },
      ],
    },
    {
      label: "Employees",
      href: "/employees/directory",
      icon: Users,
      hasChevron: true,
      children: [
        { label: "Directory", href: "/employees/directory" },
        ...(can("manage_users")
          ? [
              { label: "Add Employee", href: "/add-user" },
              { label: "Tree View", href: "/tree-view" },
            ]
          : []),
      ],
    },
    {
      label: "Calling Analytics",
      href: "/calling-analytics/call-log",
      icon: BarChart2,
      hasChevron: true,
      children: [
        { label: "Call Log", href: "/calling-analytics/call-log" },
        { label: "Registry", href: "/calling-analytics/registry" },
      ],
    },
    {
      label: "WhatsApp Channel",
      href: "/whatsapp/dashboard",
      icon: MessageSquare,
      hasChevron: true,
      children: [
        { label: "Dashboard", href: "/whatsapp/dashboard" },
        { label: "Templates", href: "/whatsapp/templates" },
        { label: "Send Broadcast", href: "/whatsapp/send" },
        { label: "Scheduled Campaigns", href: "/whatsapp/scheduled" },
        { label: "Campaign History", href: "/whatsapp/history" },
        { label: "Pricing Analytics", href: "/whatsapp/analytics" },
        { label: "Configuration", href: "/whatsapp/config" },
      ],
    },
  ];

  const manageNavItems: NavItem[] = [
    ...(can("manage_designations")
      ? [
          {
            label: "Designations",
            href: "/designations",
            icon: Award,
            hasChevron: true,
            children: [
              { label: "List Designations", href: "/designations" },
              { label: "Add Designation", href: "/add-designation" },
            ],
          },
        ]
      : []),
    {
      label: "Permissions",
      href: "/permissions",
      icon: ShieldCheck,
      hasChevron: false,
    },
    {
      label: "Settings",
      href: "/settings/organisation-settings",
      icon: Settings,
      hasChevron: true,
      children: [
        { label: "Organisation Settings", href: "/settings/organisation-settings" },
        { label: "User Phone Numbers", href: "/settings/user-phone-numbers" },
        { label: "Call Sync Schedule", href: "/settings/call-sync" },
        { label: "Break Schedule", href: "/auto-dialer/time-pause?tab=reasons" },
        ...(can("manage_lead_stages")
          ? [{ label: "Lead Stages", href: "/settings/lead-stages" }]
          : [{ label: "Call Disposition", href: "/settings/lead-stages" }]),
      ],
    },
  ];

  const userName = session?.user?.full_name || "Admin User";
  const userRole = session?.user?.designation?.title || "Super Admin";

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-40 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-[#070D19] border-r border-[#121C2E] transition-all duration-300 w-64 ${isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#121C2E]">
          <Link href="/dashboard" className="flex items-center gap-2 shrink-0">
            <Image
              src="/LeadLensAsset 1.png"
              alt="LeadLens Logo"
              width={120}
              height={26}
              style={{ height: "auto" }}
              className="h-6.5 w-auto object-contain shrink-0 hidden dark:block logo-dark"
              priority
            />
            <Image
              src="/LeadLensAsset_light.png"
              alt="LeadLens Logo"
              width={120}
              height={26}
              style={{ height: "auto" }}
              className="h-6.5 w-auto object-contain shrink-0 block dark:hidden logo-light"
              priority
            />
            <span className="shrink-0 px-2 py-0.5 text-[10px] font-bold bg-blue-50 border border-blue-200 text-blue-700 dark:bg-[#13203C] dark:border-[#203A6B] dark:text-[#60A5FA] rounded-md tracking-wider whitespace-nowrap leading-tight">
              ERP
            </span>
          </Link>

          {/* Mobile Close Toggle */}
          <button
            onClick={onMobileClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 shrink-0"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scroll-smooth">
          {/* Main Navigation */}
          <div className="space-y-1">
            {mainNavItems.map((item) => {
              const itemKey = item.label.toLowerCase();
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isSubmenuOpen = Boolean(openSubmenus[itemKey]);
              const isChildActive = Boolean(
                item.children &&
                  item.children.some(
                    (c) =>
                      pathname === c.href ||
                      (c.href === "/calling-analytics/registry" &&
                        (pathname === "/employees/registry" ||
                          pathname === "/employee-registry" ||
                          pathname === "/calling-analytics/registry"))
                  )
              );
              const isActive = pathname === item.href || isChildActive;

              if (hasChildren) {
                return (
                  <div
                    key={item.label}
                    ref={(el) => {
                      submenuRefs.current[itemKey] = el;
                    }}
                    className="space-y-0.5"
                  >
                    <button
                      onClick={() => toggleSubmenu(itemKey)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-200 cursor-pointer ${isSubmenuOpen || isActive
                          ? "bg-[#0E1726] text-white"
                          : "text-slate-300 hover:text-white hover:bg-[#0B1324]"
                        }`}
                    >
                      <div className="flex items-center space-x-3">
                        <item.icon
                          className={`w-4 h-4 shrink-0 transition-colors duration-200 ${isSubmenuOpen || isActive ? "text-[#38BDF8]" : "text-slate-400"
                            }`}
                        />
                        <span>{item.label}</span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-300 ease-in-out shrink-0 ${isSubmenuOpen ? "rotate-0 text-slate-300" : "-rotate-90 text-slate-500"
                          }`}
                      />
                    </button>

                    {/* Submenu with animated accordion effect */}
                    <div className={`sidebar-dropdown-grid ${isSubmenuOpen ? "is-open" : ""}`}>
                        <div className="overflow-hidden">
                          <div className="ml-6 pl-3 my-1 border-l border-slate-700/50 space-y-1 py-1">
                            {item.children?.map((child) => {
                              if (child.disabled) {
                                return (
                                  <div
                                    key={child.label}
                                    className="flex items-center text-[13px] px-3 py-2 rounded-xl text-slate-500/50 opacity-40 cursor-not-allowed select-none transition-colors"
                                    title={`${child.label} (Disabled)`}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full mr-2.5 shrink-0 bg-slate-600" />
                                    <span className="truncate pointer-events-none">{child.label}</span>
                                  </div>
                                );
                              }

                              const isCurrentActive =
                                pathname === child.href ||
                                (child.href === "/calling-analytics/registry" &&
                                  (pathname === "/employees/registry" ||
                                    pathname === "/employee-registry" ||
                                    pathname === "/calling-analytics/registry"));
                              return (
                                <Link
                                  key={child.label}
                                  href={child.href}
                                  data-active={isCurrentActive ? "true" : "false"}
                                  className={`group flex items-center text-[13px] px-3 py-2 rounded-xl transition-all duration-150 ${isCurrentActive
                                      ? "bg-[#2563EB] text-white font-semibold shadow-lg shadow-blue-600/30"
                                      : "text-slate-400 hover:text-slate-200 hover:bg-[#0B1324]/60"
                                    }`}
                                >
                                  {!isCurrentActive && (
                                    <span
                                      className="w-1.5 h-1.5 rounded-full mr-2.5 shrink-0 bg-slate-500 group-hover:bg-slate-300 transition-colors"
                                    />
                                  )}
                                  <span className="truncate">{child.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                  </div>
                );
              }

              // Disabled item: not clickable
              if (item.disabled) {
                return (
                  <div key={item.label} className="select-none">
                    <div
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium text-slate-500/50 opacity-40 cursor-not-allowed select-none transition-colors"
                      title={`${item.label} (Disabled)`}
                    >
                      <div className="flex items-center space-x-3 pointer-events-none">
                        <item.icon className="w-4 h-4 shrink-0 text-slate-600" />
                        <span>{item.label}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              // Simple item without children
              return (
                <div key={item.label}>
                  <Link
                    href={item.href}
                    data-active={isActive ? "true" : "false"}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                      isActive
                        ? "bg-[#0E1726] text-white"
                        : "text-slate-300 hover:text-white hover:bg-[#0B1324]"
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <item.icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? "text-[#38BDF8]" : "text-slate-400"
                        }`}
                      />
                      <span>{item.label}</span>
                    </div>
                    {item.hasChevron && (
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    )}
                  </Link>
                </div>
              );
            })}
          </div>

          {/* MANAGE Group */}
          <div className="space-y-1 pt-3">
            <div className="px-3 text-[11px] font-bold text-slate-500 uppercase tracking-widest pb-1">
              MANAGE
            </div>
            {manageNavItems.map((item) => {
              const itemKey = item.label.toLowerCase();
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isSubmenuOpen = Boolean(openSubmenus[itemKey]);
              const isChildActive = Boolean(item.children && item.children.some((c) => pathname === c.href || pathname === c.href.split("?")[0]));
              const isActive = pathname === item.href || (item.href === "/manage-access" && pathname.startsWith("/manage-access")) || (item.href === "/permissions" && pathname.startsWith("/permissions")) || isChildActive;

              if (hasChildren) {
                return (
                  <div
                    key={item.label}
                    ref={(el) => {
                      submenuRefs.current[itemKey] = el;
                    }}
                    className="space-y-0.5"
                  >
                    <button
                      onClick={() => toggleSubmenu(itemKey)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-200 cursor-pointer ${isSubmenuOpen || isActive
                          ? "bg-[#0E1726] text-white"
                          : "text-slate-300 hover:text-white hover:bg-[#0B1324]"
                        }`}
                    >
                      <div className="flex items-center space-x-3">
                        <item.icon
                          className={`w-4 h-4 shrink-0 transition-colors duration-200 ${isSubmenuOpen || isActive ? "text-[#38BDF8]" : "text-slate-400"
                            }`}
                        />
                        <span>{item.label}</span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-300 ease-in-out shrink-0 ${isSubmenuOpen ? "rotate-0 text-slate-300" : "-rotate-90 text-slate-500"
                          }`}
                      />
                    </button>

                    {/* Submenu with animated accordion effect */}
                    <div className={`sidebar-dropdown-grid ${isSubmenuOpen ? "is-open" : ""}`}>
                        <div className="overflow-hidden">
                          <div className="ml-6 pl-3 my-1 border-l border-slate-700/50 space-y-1 py-1">
                            {item.children?.map((child) => {
                              if (child.disabled) {
                                return (
                                  <div
                                    key={child.label}
                                    className="flex items-center text-[13px] px-2.5 py-1.5 rounded-xl text-slate-500/50 opacity-40 cursor-not-allowed select-none transition-colors"
                                    title={`${child.label} (Disabled)`}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full mr-2.5 shrink-0 bg-slate-600" />
                                    <span className="truncate pointer-events-none">{child.label}</span>
                                  </div>
                                );
                              }

                              const isCurrentActive = pathname === child.href || pathname === child.href.split("?")[0];
                              return (
                                <Link
                                  key={child.label}
                                  href={child.href}
                                  data-active={isCurrentActive ? "true" : "false"}
                                  className={`group flex items-center text-[13px] px-2.5 py-1.5 rounded-xl transition-all duration-150 ${isCurrentActive
                                      ? "bg-[#11203B] text-white font-semibold border border-blue-500/20 shadow-sm"
                                      : "text-slate-400 hover:text-slate-200 hover:bg-[#0B1324]/60"
                                    }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full mr-2.5 shrink-0 transition-all duration-200 ${isCurrentActive
                                        ? "bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.7)] scale-110"
                                        : "bg-slate-500 group-hover:bg-slate-300"
                                      }`}
                                  />
                                  <span className="truncate">{child.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                  </div>
                );
              }

              // Disabled item: not clickable
              if (item.disabled) {
                return (
                  <div key={item.label} className="select-none">
                    <div
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium text-slate-500/50 opacity-40 cursor-not-allowed select-none transition-colors"
                      title={`${item.label} (Disabled)`}
                    >
                      <div className="flex items-center space-x-3 pointer-events-none">
                        <item.icon className="w-4 h-4 shrink-0 text-slate-600" />
                        <span>{item.label}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${isActive
                      ? "bg-[#0E1726] text-white"
                      : "text-slate-300 hover:text-white hover:bg-[#0B1324]"
                    }`}
                >
                  <div className="flex items-center space-x-3">
                    <item.icon
                      className={`w-4 h-4 shrink-0 ${isActive ? "text-[#38BDF8]" : "text-slate-400"
                        }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.hasChevron && (
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* User Footer */}
        <div className="border-t border-[#121C2E] bg-[#060B16]">
          <div className="p-3 flex items-center justify-between">
            <div className="flex items-center space-x-3 overflow-hidden">
              <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-sm text-slate-200 shrink-0">
                {userName.split(" ").map((n) => n[0]).join("").slice(0, 2) || "TS"}
              </div>
              <div className="overflow-hidden">
                <div className="text-xs font-semibold text-slate-200 truncate">{userName}</div>
                <div className="text-[11px] text-slate-400 truncate">{userRole}</div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="pb-2 flex justify-center">
            <span className="text-[10px] text-slate-600 tracking-wide">Version {version}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
