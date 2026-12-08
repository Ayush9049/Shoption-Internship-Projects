import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, API_KEY, getEvents, getFunnel, getOverview, getProjects, getModularFunnels } from '../services/api';
import type { AnalyticsOverview, EventItem, FunnelResponse, Project, ModularFunnelsResponse } from '../types';
import EventTable from '../components/EventTable';
import FunnelChart from '../components/FunnelChart';
import StatsCards from '../components/StatsCards';
import ModularFunnelWidget from '../components/ModularFunnelWidget';
import AnalyticsTrendChart from '../components/AnalyticsTrendChart';
import EventBreakdownChart from '../components/EventBreakdownChart';
import HourlyActivityChart from '../components/HourlyActivityChart';
import UserTypeBreakdownChart from '../components/UserTypeBreakdownChart';
import { formatToIST, formatEventName } from '../utils/format';
import logoImage from '/icon.png';

const eventTypeStyles: Record<string, string> = {
  purchase: 'border-[#16A34A] text-[#16A34A]',
  payment_initiated: 'border-[#16A34A] text-[#16A34A]',
  add_to_cart: 'border-[#2563EB] text-[#2563EB]',
  product_view: 'border-[#2563EB] text-[#2563EB]',
  checkout_started: 'border-[#2563EB] text-[#2563EB]',
  login: 'border-[#F97316] text-[#F97316]',
};

function getEventStyle(eventName: string) {
  return eventTypeStyles[eventName] ?? 'border-[#CBD5E1] text-[#6B7280]';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [funnel, setFunnel] = useState<FunnelResponse | null>(null);
  const [modularFunnels, setModularFunnels] = useState<ModularFunnelsResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'modular'>('overview');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [page, setPage] = useState(1);
  const [eventName, setEventName] = useState('');
  const [pageSize] = useState(10);
  const [days, setDays] = useState(30);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projectsDebugPayload, setProjectsDebugPayload] = useState<unknown>(null);
  const [lastRefreshTime, setLastRefreshTime] = useState<Date | null>(null);
  const [isAutoRefreshing, setIsAutoRefreshing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'logged_in' | 'anonymous'>('all');
  const [refreshIntervalSec, setRefreshIntervalSec] = useState<number>(15);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user') || sessionStorage.getItem('user');
      if (stored) {
        setCurrentUser(JSON.parse(stored));
        return;
      }

      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      if (token) {
        const parts = token.split('.');
        if (parts.length >= 2) {
          try {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            setCurrentUser(payload || null);
          } catch (e) {
            setCurrentUser(null);
          }
        }
      }
    } catch (err) {
      setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!profileRef.current) return;
      if (!profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const isSidebarOpenRef = useRef(isSidebarOpen);
  isSidebarOpenRef.current = isSidebarOpen;

  const isProfileOpenRef = useRef(isProfileOpen);
  isProfileOpenRef.current = isProfileOpen;

  // Smart browser back button handler
  useEffect(() => {
    window.history.pushState({ page: 'dashboard' }, '', window.location.href);

    const handlePopState = (e: PopStateEvent) => {
      e.preventDefault();

      // If sidebar is open, back button closes sidebar
      if (isSidebarOpenRef.current) {
        setIsSidebarOpen(false);
        window.history.pushState({ page: 'dashboard' }, '', window.location.href);
        return;
      }

      // If profile menu is open, back button closes it
      if (isProfileOpenRef.current) {
        setIsProfileOpen(false);
        window.history.pushState({ page: 'dashboard' }, '', window.location.href);
        return;
      }

      // Otherwise on plain dashboard, open profile/logout tab
      window.history.pushState({ page: 'dashboard' }, '', window.location.href);
      setIsProfileOpen(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    async function fetchProjects() {
      setLoading(true);
      setError(null);

      try {
        const list = await getProjects();
        console.log('Current API Key:', API_KEY);
        console.log('API Base URL:', API_BASE_URL);
        console.log('Projects Response (raw):', list);
        console.log('Projects Response type:', typeof list, Array.isArray(list));
        console.log('Projects Count (raw):', (list as any)?.length);
        console.log('Projects keys:', (list as any)?.map?.((p: any) => ({ id: p.id, api_key: p.api_key })));
        setProjects(list);
        setProjectsDebugPayload(list);

        if (list.length > 0) {
          const matched = list.find((p) => p.api_key === API_KEY);
          setSelectedProject(matched || list[0]);
        } else {
          setError(
            `No projects available for API key ${API_KEY}. Projects returned: ${list.length}. Response payload: ${JSON.stringify(
              list
            )}`
          );
          setLoading(false);
        }
      } catch (e) {
        console.error('Failed to load projects:', e);
        setError(e instanceof Error ? e.message : 'Failed to load projects.');
        setLoading(false);
      }
    }
    void fetchProjects();
  }, []);

  const activeProjectId = selectedProject?.id;

  useEffect(() => {
    if (!activeProjectId) {
      return;
    }

    const projectId = activeProjectId;
    let cancelled = false;
    let intervalId: number | null = null;

    async function loadData(isAutoRefresh = false) {
      const isInitialLoad = !isAutoRefresh;
      
      if (isInitialLoad) {
        setLoading(true);
      } else {
        console.log('[AUTO-REFRESH] Refreshing events and analytics...', {
          projectId,
          timestamp: new Date().toISOString(),
          page,
          eventName,
          pageSize,
        });
        setIsAutoRefreshing(true);
      }
      
      setError(null);

      try {
        const startTime = performance.now();
        
        const [overviewData, funnelData, eventsData, modularData] = await Promise.all([
          getOverview(projectId, days),
          getFunnel(projectId, days),
          getEvents({
            projectId,
            days,
            page,
            pageSize,
            eventName,
            search: searchQuery,
            userType: userTypeFilter,
          }),
          getModularFunnels(projectId),
        ]);
        const endTime = performance.now();
        const fetchDuration = Math.round(endTime - startTime);

        if (!cancelled) {
          setOverview(overviewData);
          setFunnel(funnelData);
          setModularFunnels(modularData);
          const rawEventsData = eventsData as any;

          const eventsArray = rawEventsData?.data ?? rawEventsData?.items ?? rawEventsData?.results ?? rawEventsData?.events ?? [];
          setEvents(eventsArray);

          const totalCount =
            rawEventsData?.total ?? rawEventsData?.total_count ?? rawEventsData?.count ?? eventsArray.length;

          setTotal(totalCount);
          setTotalPages(eventsData?.total_pages ?? Math.max(1, Math.ceil(totalCount / pageSize)));

          const now = new Date();
          setLastRefreshTime(now);

          if (isAutoRefresh) {
            console.log('[AUTO-REFRESH] Events updated successfully', {
              eventsCount: eventsArray.length,
              totalEvents: totalCount,
              fetchDurationMs: fetchDuration,
              timestamp: now.toISOString(),
            });
          } else {
            console.log('[INITIAL LOAD] Dashboard loaded', {
              eventsCount: eventsArray.length,
              totalEvents: totalCount,
              fetchDurationMs: fetchDuration,
              timestamp: now.toISOString(),
            });
          }
        }
      } catch (fetchError) {
        console.error('[REFRESH ERROR] Failed to load analytics data:', {
          projectId,
          isAutoRefresh,
          error: fetchError instanceof Error ? fetchError.message : String(fetchError),
          timestamp: new Date().toISOString(),
        });
        
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : 'Failed to load analytics data');
        }
      } finally {
        if (!cancelled) {
          if (isInitialLoad) {
            setLoading(false);
          }
        }
      }
    }

    // Initial load
    loadData(false);

    // Set up auto-refresh interval based on user preference
    if (refreshIntervalSec > 0) {
      intervalId = window.setInterval(() => {
        void loadData(true);
      }, refreshIntervalSec * 1000);
    }

    return () => {
      cancelled = true;
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [activeProjectId, eventName, page, pageSize, days, searchQuery, userTypeFilter, refreshIntervalSec]);


  return (
    <main className="min-h-screen bg-[#F5F1EA] text-[#3E362E]">
      {/* Left Hamburger Sidebar Drawer */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsSidebarOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative flex w-80 max-w-full flex-1 flex-col bg-[#FFFDF9] p-6 shadow-2xl border-r border-[#DDD3C6] z-50">
            <div className="flex items-center justify-between border-b border-[#EADFCF] pb-4 mb-6">
              <div className="flex items-center gap-3">
                <img src="/icon.png" alt="Shoption Analytics logo" className="h-10 w-10 object-contain" />
                <div>
                  <h2 className="text-base font-bold text-[#3E362E]">Funnel Navigation</h2>
                  <p className="text-xs text-[#6F665E]">Analytics & Marketing</p>
                </div>
              </div>
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="rounded-xl p-2 text-[#6F665E] hover:bg-[#F8F4ED] hover:text-[#3E362E] border border-[#DDD3C6] bg-[#FFFDF9] shadow-soft transition"
                aria-label="Back"
                title="Back"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
            </div>

            <nav className="flex flex-col gap-2 flex-1 overflow-y-auto">
              <div className="text-[11px] font-bold text-[#9B8F7E] uppercase tracking-wider px-3 mb-1">
                Analytics Views
              </div>

              <button
                onClick={() => {
                  setActiveTab('overview');
                  setIsSidebarOpen(false);
                }}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  activeTab === 'overview'
                    ? 'bg-[#B89B72] text-white shadow-button'
                    : 'text-[#3E362E] hover:bg-[#F8F4ED]'
                }`}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
                Overview Dashboard
              </button>

              <div className="mt-6 text-[11px] font-bold text-[#9B8F7E] uppercase tracking-wider px-3 mb-1">
                Marketing & Growth
              </div>

              <button
                onClick={() => {
                  setIsSidebarOpen(false);
                  navigate('/marketing');
                }}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-[#9E472A] hover:bg-[#F8F4ED] transition border border-[#DDD3C6]/80 bg-[#FFFDF9] shadow-soft"
              >
                <svg className="h-5 w-5 text-[#9E472A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                </svg>
                Marketing Section
              </button>
            </nav>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] px-5 py-5 shadow-soft flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="inline-flex items-center justify-center rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] p-3 text-[#3E362E] hover:bg-[#F8F4ED] focus:outline-none shadow-soft transition"
              aria-label="Open Navigation Menu"
              title="Open Navigation Menu"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <img src="/icon.png" alt="Shoption Analytics logo" className="h-16 w-16 object-contain" />
            <div>
              <p className="text-sm font-bold text-[#3E362E]">Shoption Analytics</p>
              <p className="text-sm text-[#6F665E]">Performance dashboard for customer funnels</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">

            <div className="inline-flex items-center rounded-[12px] border border-[#DDD3C6] bg-[#FFFDF9] px-4 py-3 shadow-soft">
              <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="bg-transparent text-sm font-semibold text-[#6F665E] outline-none">
                <option value={1}>Last 1 Day</option>
                <option value={2}>Last 2 Days</option>
                <option value={3}>Last 3 Days</option>
                <option value={7}>Last 7 Days</option>
                <option value={15}>Last 15 Days</option>
                <option value={30}>Last 30 Days</option>
              </select>
            </div>
            {lastRefreshTime && (
              <div className="inline-flex items-center gap-2 rounded-3xl border border-[#DDD3C6] bg-[#F8F4ED] px-4 py-3 text-sm text-[#6F665E] font-medium">
                <svg className={`h-4 w-4 ${isAutoRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Updated {lastRefreshTime.toLocaleTimeString()}</span>
              </div>
            )}
            {/* Profile / User menu */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setIsProfileOpen((s) => !s)}
                className="inline-flex items-center gap-3 rounded-full border border-[#DDD3C6] bg-[#F8F4ED] px-3 py-2 text-sm text-[#3E362E] font-medium focus:outline-none"
                aria-haspopup="true"
                aria-expanded={isProfileOpen}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EADFCF] text-sm font-semibold text-[#3E362E]">
                    {currentUser && (currentUser.name || currentUser.full_name || currentUser.first_name)
                      ? String((currentUser.name || currentUser.full_name || currentUser.first_name)[0]).toUpperCase()
                      : 'U'}
                  </div>
                  <div className="hidden min-w-0 flex-col truncate sm:flex">
                    <span className="text-sm font-semibold text-[#3E362E] truncate">{currentUser?.name || currentUser?.email || 'User'}</span>
                    <span className="text-xs text-[#6F665E] truncate">{currentUser?.email || ''}</span>
                  </div>
                </div>
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-[#E7DCC9] bg-[#FFFDF9] p-4 shadow-md" role="menu">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EADFCF] text-lg font-bold text-[#3E362E]">
                      {currentUser && (currentUser.name || currentUser.full_name || currentUser.first_name)
                        ? String((currentUser.name || currentUser.full_name || currentUser.first_name)[0]).toUpperCase()
                        : 'U'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#3E362E] truncate">{currentUser?.name || 'Unnamed User'}</div>
                      <div className="mt-1 text-xs text-[#6F665E] truncate">{currentUser?.email || 'No email'}</div>
                      <div className="mt-2">
                        <span className="inline-flex items-center rounded-full bg-[#F1E7D9] px-2.5 py-0.5 text-xs font-semibold text-[#8A6A3E]">{(currentUser?.role || currentUser?.roles || currentUser?.is_admin) ? (currentUser?.role || (currentUser?.is_admin ? 'Admin' : 'User')) : 'User'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="my-3 h-px bg-[#EDE1D4]" />

                  <div className="flex justify-end">
                    <button
                      onClick={() => {
                        try {
                          localStorage.removeItem('token');
                          localStorage.removeItem('user');
                          sessionStorage.removeItem('token');
                          sessionStorage.removeItem('user');
                          sessionStorage.clear();
                        } finally {
                          window.location.assign('/');
                        }
                      }}
                      className="w-full rounded-lg bg-[#B89B72] px-3 py-2 text-sm font-semibold text-white hover:bg-[#A88A61]"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <section className="mb-8 rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] px-6 py-7 shadow-soft">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-bold tracking-tight text-[#3E362E]">Shoption Analytics</h1>
              <p className="mt-3 text-sm leading-7 text-[#6F665E]">
                Track login-to-purchase behavior, inspect individual events, and surface a concise dashboard for the product funnel.
              </p>
            </div>
          </div>
        </section>
        {error ? (
          <div className="mb-6 flex items-center justify-between rounded-[24px] border border-[#DDD3C6] bg-[#FFFDF9] px-6 py-4 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D97706] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-[#D97706]"></span>
              </span>
              <div>
                <p className="text-sm font-bold text-[#3E362E]">Analytics Server Reconnecting</p>
                <p className="text-xs text-[#6F665E]">Showing live preview mode while connecting to backend.</p>
              </div>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="rounded-full bg-[#B89B72] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#8C6D43] shadow-button"
            >
              Retry Connection
            </button>
          </div>
        ) : null}

        {/* Interactive Funnel Filters & Control Center */}
        <div className="mb-8 rounded-[28px] border border-[#DDD3C6] bg-[#FFFDF9] p-5 shadow-soft">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-[#16A34A] animate-pulse" />
                <h3 className="text-xs font-bold text-[#3E362E] uppercase tracking-wider">
                  Funnel Filter & Segmentation Center
                </h3>
              </div>
              
              {(searchQuery || userTypeFilter !== 'all' || eventName || days !== 30) ? (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setUserTypeFilter('all');
                    setEventName('');
                    setDays(30);
                    setPage(1);
                  }}
                  className="text-xs font-semibold text-[#9E472A] hover:underline flex items-center gap-1 self-start sm:self-auto"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Reset All Filters
                </button>
              ) : (
                <span className="text-xs text-[#9B8F7E] font-medium">All filters active</span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {/* Search Input */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search user, phone, email..."
                  value={searchQuery}
                  onChange={(e) => {
                    setPage(1);
                    setSearchQuery(e.target.value);
                  }}
                  className="w-full rounded-[12px] border border-[#DDD3C6] bg-[#FFFDF9] pl-9 pr-3 py-2.5 text-xs font-semibold text-[#3E362E] placeholder-[#9B8F7E] focus:border-[#9E472A] focus:outline-none shadow-soft"
                />
                <svg className="absolute left-3 top-3 h-3.5 w-3.5 text-[#9B8F7E]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              {/* User Type Segment */}
              <div>
                <select
                  value={userTypeFilter}
                  onChange={(e) => {
                    setPage(1);
                    setUserTypeFilter(e.target.value as 'all' | 'logged_in' | 'anonymous');
                  }}
                  className="w-full appearance-none rounded-[12px] border border-[#DDD3C6] bg-[#FFFDF9] px-3 py-2.5 text-xs font-semibold text-[#3E362E] focus:border-[#9E472A] focus:outline-none shadow-soft cursor-pointer"
                >
                  <option value="all">All Visitors</option>
                  <option value="logged_in">Registered Users</option>
                  <option value="anonymous">Anonymous Guests</option>
                </select>
              </div>

              {/* Event Stage Filter */}
              <div>
                <select
                  value={eventName}
                  onChange={(e) => {
                    setPage(1);
                    setEventName(e.target.value);
                  }}
                  className="w-full appearance-none rounded-[12px] border border-[#DDD3C6] bg-[#FFFDF9] px-3 py-2.5 text-xs font-semibold text-[#3E362E] focus:border-[#9E472A] focus:outline-none shadow-soft cursor-pointer"
                >
                  <option value="">All Events</option>
                  <option value="login">Login</option>
                  <option value="product_view">Product View</option>
                  <option value="add_to_cart">Add to Cart</option>
                  <option value="checkout_started">Checkout Started</option>
                  <option value="payment_initiated">Payment Initiated</option>
                  <option value="purchase">Purchase</option>
                  <option value="nova_support">Nova Support</option>
                  <option value="call_support">Call Support</option>
                  <option value="website_landed">Website Landed</option>
                </select>
              </div>

              {/* Live Refresh Rate */}
              <div>
                <select
                  value={refreshIntervalSec}
                  onChange={(e) => setRefreshIntervalSec(Number(e.target.value))}
                  className="w-full appearance-none rounded-[12px] border border-[#DDD3C6] bg-[#FFFDF9] px-3 py-2.5 text-xs font-semibold text-[#3E362E] focus:border-[#9E472A] focus:outline-none shadow-soft cursor-pointer"
                >
                  <option value={15}>Auto-Refresh: 15s</option>
                  <option value={30}>Auto-Refresh: 30s</option>
                  <option value={60}>Auto-Refresh: 60s</option>
                  <option value={0}>Pause Auto-Refresh</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Event Viewer Table (Positioned directly below Funnel Filter Center) */}
        <div className="mb-8">
          <EventTable
            events={events}
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            eventName={eventName}
            onEventNameChange={(value) => {
              setPage(1);
              setEventName(value);
            }}
            onPageChange={setPage}
          />
        </div>

        <div className="mb-8 flex gap-4 rounded-full border border-[#DDD3C6] bg-[#F8F4ED] px-3 py-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
              activeTab === 'overview'
                ? 'bg-[#B89B72] text-white shadow-button'
                : 'text-[#6F665E] hover:text-[#3E362E]'
            }`}
          >
            Overview Dashboard
          </button>
          <button
            onClick={() => setActiveTab('modular')}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
              activeTab === 'modular'
                ? 'bg-[#B89B72] text-white shadow-button'
                : 'text-[#6F665E] hover:text-[#3E362E]'
            }`}
          >
            Categorized Funnels
          </button>
        </div>

        {loading ? (
          <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] px-6 py-16 text-center text-[#3E362E] shadow-soft font-medium">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#B89B72] border-t-transparent mb-3" />
            Loading analytics dashboard data...
          </div>
        ) : (
          <>
            {activeTab === 'overview' ? (
              <>
                <StatsCards overview={overview} />

                {/* Main Interactive Charts Row */}
                <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr] mb-8">
                  <AnalyticsTrendChart events={events} days={days} />
                  <EventBreakdownChart events={events} />
                </div>

                {/* Funnel Step Chart Row */}
                <div className="mb-8">
                  <FunnelChart data={funnel} />
                </div>

                {/* Hourly Activity & User Type Segmentation Charts (Stacked vertically) */}
                <div className="mb-8 flex flex-col gap-8">
                  <HourlyActivityChart events={events} />
                  <UserTypeBreakdownChart events={events} />
                </div>

                {/* Live Feed Activity Row */}
                <div className="mb-8 rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft">
                  <div className="flex flex-col gap-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.24em] text-[#8C8275] font-semibold">LIVE FEED</p>
                      <h2 className="mt-1 text-2xl font-bold text-[#3E362E]">Recent Activity</h2>
                    </div>
                    <div className="divide-y divide-[#EADFCF]">
                      {((overview?.recent_events && overview.recent_events.length > 0)
                        ? overview.recent_events
                        : events.slice(0, 5)
                      ).map((event, index) => {
                        const customerName = event.customer_name || event.properties?.customer_name;
                        const customerPhone = event.customer_phone || event.properties?.customer_phone;
                        const customerEmail = event.customer_email || event.properties?.customer_email;

                        const primaryUser = (customerName as string) || (customerPhone as string) || (customerEmail as string) || event.user_id || event.anonymous_id || 'Anonymous user';

                        let secondaryUser = '';
                        if (customerPhone && primaryUser !== customerPhone) {
                          secondaryUser = customerPhone as string;
                        } else if (customerEmail && primaryUser !== customerEmail) {
                          secondaryUser = customerEmail as string;
                        } else if (event.anonymous_id && primaryUser !== event.anonymous_id) {
                          secondaryUser = event.anonymous_id;
                        } else if (event.user_id && primaryUser !== event.user_id) {
                          secondaryUser = event.user_id;
                        }

                        const isFirst = index === 0;

                        return (
                          <div
                            key={event.id}
                            className={`flex items-start justify-between py-4 pl-4 pr-1 transition-colors ${
                              isFirst ? 'border-l-[4px] border-l-[#E65100]' : 'border-l-[4px] border-l-transparent'
                            }`}
                          >
                            <div className="min-w-0 pr-4">
                              <p className="text-base font-bold text-[#3E362E]">
                                {formatEventName(event.event_name)}
                              </p>
                              <p className="mt-0.5 text-sm font-semibold text-[#6F665E] truncate">
                                {primaryUser}
                              </p>
                              {secondaryUser && (
                                <p className="mt-0.5 text-xs text-[#9B8F7E] font-medium truncate">
                                  {secondaryUser}
                                </p>
                              )}
                            </div>
                            <p className="text-xs text-[#9B8F7E] font-medium whitespace-nowrap pt-0.5 text-right">
                              {formatToIST(event.created_at)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {modularFunnels ? (
                  <div className="grid gap-8 md:grid-cols-2 mb-8">
                    <ModularFunnelWidget data={modularFunnels.authentication} />
                    <ModularFunnelWidget data={modularFunnels.discovery} />
                    <ModularFunnelWidget data={modularFunnels.cart} />
                    <ModularFunnelWidget data={modularFunnels.checkout} />
                    <ModularFunnelWidget data={modularFunnels.orders} />
                    {modularFunnels.support && <ModularFunnelWidget data={modularFunnels.support} />}
                  </div>
                ) : (
                  <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] px-6 py-10 text-center text-[#3E362E] shadow-soft font-medium mb-8">
                    No modular funnels data available.
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

