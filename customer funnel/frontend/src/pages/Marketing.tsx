import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import logoImage from '/icon.png';
import { getProjects, API_KEY, searchProducts, getProductEvents, SearchResultProduct } from '../services/api';
import type { EventItem } from '../types';

export default function MarketingPage() {
  const navigate = useNavigate();

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [userTypeFilter, setUserTypeFilter] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState<SearchResultProduct | null>(null);

  // Data State
  const [projectId, setProjectId] = useState<number>(1);
  const [funnelProducts, setFunnelProducts] = useState<SearchResultProduct[]>([]);
  const [productEvents, setProductEvents] = useState<EventItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Resolve Project ID and Load Initial Product Catalog from Funnel DB
  useEffect(() => {
    let isMounted = true;

    async function initCatalog() {
      setLoadingProducts(true);
      setError(null);
      try {
        const projects = await getProjects();
        const activeProj = projects.find((p) => p.api_key === API_KEY) || projects[0];
        const projId = activeProj?.id || 1;
        setProjectId(projId);

        const prods = await searchProducts('', projId);
        if (isMounted) {
          setFunnelProducts(prods);
          if (prods.length > 0) {
            setSelectedProduct(prods[0]);
          }
        }
      } catch (err) {
        console.error('Error initializing product catalog:', err);
        if (isMounted) {
          setError('Failed to load product catalog. Please check API connection.');
        }
      } finally {
        if (isMounted) {
          setLoadingProducts(false);
        }
      }
    }

    initCatalog();

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Perform Dynamic Product Search on Query Change
  useEffect(() => {
    let isMounted = true;

    async function handleSearch() {
      if (!projectId) return;
      setLoadingProducts(true);
      try {
        const prods = await searchProducts(searchQuery, projectId);
        if (isMounted) {
          setFunnelProducts(prods);
          if (prods.length > 0 && (!selectedProduct || !prods.some(p => p.item_name === selectedProduct.item_name))) {
            setSelectedProduct(prods[0]);
          } else if (prods.length === 0) {
            setSelectedProduct(null);
          }
        }
      } catch (err) {
        console.error('Error searching products:', err);
      } finally {
        if (isMounted) {
          setLoadingProducts(false);
        }
      }
    }

    const timer = setTimeout(handleSearch, 300);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, projectId]);

  // 3. Fetch All Events for Selected Product from Backend
  useEffect(() => {
    let isMounted = true;

    async function fetchEventsForProduct() {
      if (!selectedProduct || !projectId) {
        setProductEvents([]);
        return;
      }

      setLoadingEvents(true);
      try {
        const events = await getProductEvents(
          selectedProduct.item_code,
          selectedProduct.item_name,
          projectId
        );
        if (isMounted) {
          setProductEvents(events);
        }
      } catch (err) {
        console.error('Error fetching product events:', err);
      } finally {
        if (isMounted) {
          setLoadingEvents(false);
        }
      }
    }

    fetchEventsForProduct();

    return () => {
      isMounted = false;
    };
  }, [selectedProduct, projectId]);

  // Filter product events locally by stage and user type
  const filteredEvents = useMemo(() => {
    return productEvents.filter((e) => {
      if (stageFilter !== 'all' && e.event_name !== stageFilter) {
        return false;
      }
      if (userTypeFilter === 'logged_in' && !e.user_id) {
        return false;
      }
      if (userTypeFilter === 'anonymous' && e.user_id) {
        return false;
      }
      return true;
    });
  }, [productEvents, stageFilter, userTypeFilter]);

  // Compute Funnel Metrics specifically for selected product activities
  const metrics = useMemo(() => {
    const productViews = productEvents.filter((e) => e.event_name === 'product_view' || e.event_name === 'product_viewed').length;
    const addToCarts = productEvents.filter((e) => e.event_name === 'add_to_cart').length;
    const checkouts = productEvents.filter((e) => e.event_name === 'checkout_started' || e.event_name === 'Checkout Started').length;
    const purchases = productEvents.filter((e) => e.event_name === 'purchase' || e.event_name === 'Order Placed' || e.event_name === 'payment_initiated').length;

    const uniqueUsersSet = new Set(
      productEvents.map((e) => e.user_id || e.anonymous_id).filter(Boolean)
    );
    const uniqueUsers = uniqueUsersSet.size;

    const conversionRate = productViews > 0 ? ((purchases / productViews) * 100).toFixed(1) : '0.0';

    return {
      productViews,
      addToCarts,
      checkouts,
      purchases,
      totalEvents: productEvents.length,
      uniqueUsers,
      conversionRate,
    };
  }, [productEvents]);

  // Extract unique registered customer contacts (name and phone) for marketing outreach sheet
  const registeredContacts = useMemo(() => {
    const map = new Map<string, { name: string; phone: string }>();

    filteredEvents.forEach((item) => {
      const isRegistered = !!item.user_id || !!item.properties?.user_id;

      const name = String(
        item.customer_name ||
          item.properties?.customer_name ||
          item.user_id ||
          item.properties?.user_id ||
          ''
      ).trim();

      let phone = String(
        item.customer_phone ||
          item.properties?.customer_phone ||
          item.properties?.phone ||
          ''
      ).trim();

      if (phone === '-') phone = '';

      if (isRegistered || name || (phone && phone !== '-')) {
        const key = `${name.toLowerCase()}_${phone}`;
        if (!map.has(key)) {
          map.set(key, {
            name: name || 'Registered User',
            phone: phone || '-',
          });
        }
      }
    });

    return Array.from(map.values());
  }, [filteredEvents]);

  // Export registered user marketing sheet in exact format: name, phone
  const handleExportCSV = () => {
    if (!selectedProduct || registeredContacts.length === 0) return;

    const headers = ['name', 'phone'];

    const rows = registeredContacts.map((contact) => [
      contact.name,
      contact.phone,
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const sanitizedProductName = selectedProduct.item_name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const dateStr = new Date().toISOString().split('T')[0];

    link.setAttribute('href', url);
    link.setAttribute('download', `marketing_contacts_${sanitizedProductName}_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-[#F5F1EA] text-[#3E362E]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">

        {/* Header Navigation */}
        <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] px-6 py-5 shadow-soft flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img src="/icon.png" alt="Shoption Analytics logo" className="h-12 w-12 object-contain" />
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#9E472A]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#9E472A] uppercase tracking-wider">
                  Marketing Section
                </span>
              </div>
              <h1 className="text-xl font-bold text-[#3E362E]">Product Search & Funnel Activities</h1>
            </div>
          </div>

          <button
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] px-4 py-2.5 text-xs font-semibold text-[#3E362E] hover:bg-[#F8F4ED] shadow-soft transition"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Dashboard
          </button>
        </div>

        {/* Product Search Center */}
        <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
                Funnel Activity Product Search
              </span>
              <h2 className="text-xl font-bold text-[#3E362E] mt-0.5">Search Products in Funnel Activities</h2>
            </div>
            <span className="text-xs text-[#8C8275] font-medium">
              Loaded {funnelProducts.length} unique products from funnel entries
            </span>
          </div>

          {/* Search Bar Input */}
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#8C8275]">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product name or keyword (e.g., GBRU Motor Mitra Smart, tiller, 8175)..."
              className="w-full rounded-2xl border border-[#DDD3C6] bg-[#FFFDF9] py-3.5 pl-11 pr-10 text-sm font-semibold text-[#3E362E] placeholder-[#A3988A] focus:border-[#9E472A] focus:outline-none shadow-soft transition"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-[#8C8275] hover:text-[#3E362E]"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Matching Products Slide / Carousel */}
          {funnelProducts.length > 0 && (
            <div className="pt-2">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[#3E362E]">
                  Products in Funnel ({funnelProducts.length}) — Click to view events:
                </span>
                <span className="text-[11px] text-[#8C8275] font-medium">Scroll horizontally</span>
              </div>

              <div className="flex gap-4 overflow-x-auto pb-3 pt-1 scrollbar-thin scrollbar-thumb-[#DDD3C6]">
                {funnelProducts.map((product) => {
                  const isSelected = selectedProduct?.item_name === product.item_name;
                  return (
                    <div
                      key={product.item_name}
                      onClick={() => setSelectedProduct(product)}
                      className={`min-w-[260px] max-w-[280px] flex-shrink-0 cursor-pointer rounded-2xl border p-4 transition-all duration-200 shadow-soft ${
                        isSelected
                          ? 'border-[#9E472A] bg-[#FFFDF9] ring-2 ring-[#9E472A]/20 scale-[1.02]'
                          : 'border-[#DDD3C6] bg-[#F8F4ED]/80 hover:bg-[#FFFDF9] hover:border-[#9E472A]/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-14 w-14 flex-shrink-0 rounded-xl bg-[#FFFDF9] border border-[#DDD3C6] flex items-center justify-center p-1 text-[#9E472A]">
                          <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="inline-block rounded-full bg-[#9E472A]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#9E472A]">
                            #{product.item_code}
                          </span>
                          <h4 className="text-xs font-bold text-[#3E362E] truncate mt-0.5" title={product.item_name}>
                            {product.item_name}
                          </h4>
                          {product.price > 0 && (
                            <p className="text-xs font-extrabold text-[#9E472A] mt-0.5">
                              ₹{product.price.toLocaleString()}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between text-[11px] text-[#6F665E] border-t border-[#DDD3C6]/60 pt-2 font-medium">
                        <span>{product.item_group}</span>
                        {isSelected ? (
                          <span className="font-bold text-[#16A34A] flex items-center gap-1">
                            Selected
                          </span>
                        ) : (
                          <span className="text-[#9E472A] hover:underline font-semibold">Select</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EXPLICIT NO PRODUCT FOUND BANNER */}
          {searchQuery.trim() !== '' && funnelProducts.length === 0 && !loadingProducts && (
            <div className="rounded-2xl border border-dashed border-red-300 bg-red-50/60 p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600 mb-3">
                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-red-800">No Product Found</h3>
              <p className="text-xs font-medium text-red-600 mt-1 max-w-md mx-auto">
                No product entries found in funnel dashboard activities matching "<b>{searchQuery}</b>".
              </p>
            </div>
          )}
        </div>

        {/* Selected Product Details Card */}
        {selectedProduct && (
          <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft flex flex-col md:flex-row items-start gap-6">
            <div className="h-24 w-24 flex-shrink-0 rounded-2xl bg-[#F8F4ED] border border-[#DDD3C6] flex items-center justify-center p-2 text-[#9E472A]">
              <svg className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#9E472A]/10 border border-[#9E472A]/20 px-2.5 py-0.5 text-xs font-bold text-[#9E472A]">
                  Item Code: {selectedProduct.item_code}
                </span>
                <span className="rounded-full bg-[#2563EB]/10 border border-[#2563EB]/20 px-2.5 py-0.5 text-xs font-bold text-[#2563EB]">
                  {selectedProduct.brand}
                </span>
                <span className="rounded-full bg-[#16A34A]/10 border border-[#16A34A]/20 px-2.5 py-0.5 text-xs font-bold text-[#16A34A]">
                  In Funnel Activity Stream
                </span>
              </div>

              <h2 className="text-2xl font-bold text-[#3E362E]">{selectedProduct.item_name}</h2>

              <div className="flex flex-wrap items-baseline gap-4 text-sm">
                {selectedProduct.price > 0 && (
                  <span className="text-xl font-bold text-[#9E472A]">₹{selectedProduct.price.toLocaleString()}</span>
                )}
                <span className="text-xs text-[#6F665E] font-medium">Category: <b>{selectedProduct.item_group}</b></span>
              </div>
            </div>
          </div>
        )}

        {/* Selected Product Funnel Metrics Grid */}
        {selectedProduct && !loadingEvents && (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-[24px] border border-[#DDD3C6] bg-[#FFFDF9] p-5 shadow-soft">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">Total Funnel Events</span>
              <p className="mt-1 text-2xl font-extrabold text-[#3E362E]">{metrics.totalEvents}</p>
              <p className="mt-0.5 text-[11px] text-[#6F665E]">All activities for product</p>
            </div>

            <div className="rounded-[24px] border border-[#DDD3C6] bg-[#FFFDF9] p-5 shadow-soft">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">Unique Engaged Users</span>
              <p className="mt-1 text-2xl font-extrabold text-[#2563EB]">{metrics.uniqueUsers}</p>
              <p className="mt-0.5 text-[11px] text-[#6F665E]">Distinct user sessions</p>
            </div>

            <div className="rounded-[24px] border border-[#DDD3C6] bg-[#FFFDF9] p-5 shadow-soft">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">Product Views</span>
              <p className="mt-1 text-2xl font-extrabold text-[#9E472A]">{metrics.productViews}</p>
              <p className="mt-0.5 text-[11px] text-[#6F665E]">Impressions</p>
            </div>

            <div className="rounded-[24px] border border-[#DDD3C6] bg-[#FFFDF9] p-5 shadow-soft">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">Purchases</span>
              <p className="mt-1 text-2xl font-extrabold text-[#16A34A]">{metrics.purchases}</p>
              <p className="mt-0.5 text-[11px] text-[#6F665E]">Orders completed</p>
            </div>

            <div className="rounded-[24px] border border-[#DDD3C6] bg-[#FFFDF9] p-5 shadow-soft col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">Conversion Rate</span>
              <p className="mt-1 text-2xl font-extrabold text-[#9E472A]">{metrics.conversionRate}%</p>
              <p className="mt-0.5 text-[11px] text-[#6F665E]">View-to-Purchase</p>
            </div>
          </div>
        )}

        {/* Loading State */}
        {(loadingProducts || loadingEvents) && (
          <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-12 text-center shadow-soft">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[#9E472A] border-r-transparent mb-3" />
            <p className="text-sm font-semibold text-[#3E362E]">Loading funnel activities...</p>
          </div>
        )}

        {error && (
          <div className="rounded-[32px] border border-red-200 bg-red-50 p-6 text-center shadow-soft">
            <p className="text-sm font-semibold text-red-700">{error}</p>
          </div>
        )}

        {/* Detailed Events Table for Selected Product */}
        {selectedProduct && !loadingEvents && (
          <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
                  Funnel Activity Log
                </span>
                <h2 className="text-xl font-bold text-[#3E362E] mt-0.5">
                  Events for "{selectedProduct.item_name}" ({filteredEvents.length})
                </h2>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={userTypeFilter}
                  onChange={(e) => setUserTypeFilter(e.target.value)}
                  className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#3E362E] focus:border-[#9E472A] focus:outline-none shadow-soft cursor-pointer"
                >
                  <option value="all">All Visitors</option>
                  <option value="logged_in">Registered Users</option>
                  <option value="anonymous">Anonymous Guests</option>
                </select>

                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#3E362E] focus:border-[#9E472A] focus:outline-none shadow-soft cursor-pointer"
                >
                  <option value="all">All Funnel Stages</option>
                  <option value="product_view">Product View</option>
                  <option value="add_to_cart">Add to Cart</option>
                  <option value="checkout_started">Checkout</option>
                  <option value="payment_initiated">Payment Initiated</option>
                  <option value="purchase">Purchase</option>
                  <option value="nova_support">Nova Support</option>
                  <option value="call_support">Call Support</option>
                </select>

                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={registeredContacts.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#9E472A] bg-[#9E472A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#853a21] shadow-soft transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer"
                  title={
                    registeredContacts.length > 0
                      ? `Export ${registeredContacts.length} registered contacts (name, phone) to CSV sheet`
                      : 'No registered customer contacts available to export'
                  }
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export Sheet ({registeredContacts.length})
                </button>
              </div>
            </div>

            {/* Product Funnel Events Table */}
            {filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DDD3C6] bg-[#F8F4ED]/40 p-8 text-center">
                <p className="text-sm font-semibold text-[#6F665E]">No funnel events logged yet for "{selectedProduct.item_name}".</p>
                <p className="text-xs text-[#8C8275] mt-1">Try selecting another product or clear filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#DDD3C6]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F4ED] text-[#6F665E] font-bold uppercase tracking-wider text-[10px] border-b border-[#DDD3C6]">
                    <tr>
                      <th className="px-4 py-3.5">Name</th>
                      <th className="px-4 py-3.5">Phone No</th>
                      <th className="px-4 py-3.5">Time</th>
                      <th className="px-4 py-3.5">Event Name</th>
                      <th className="px-4 py-3.5">User Type</th>
                      <th className="px-4 py-3.5">Event Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EADFCF] bg-[#FFFDF9] font-medium text-[#3E362E]">
                    {filteredEvents.map((item) => {
                      const isRegistered = !!item.user_id;

                      const customerName = String(
                        item.customer_name ||
                        item.properties?.customer_name ||
                        item.user_id ||
                        item.properties?.user_id ||
                        item.anonymous_id ||
                        'Guest User'
                      );

                      const customerPhone = String(
                        item.customer_phone ||
                        item.properties?.customer_phone ||
                        item.properties?.phone ||
                        '-'
                      );

                      const formattedTime = item.created_at
                        ? new Date(item.created_at).toLocaleString()
                        : 'N/A';

                      return (
                        <tr key={item.id} className="hover:bg-[#F8F4ED]/60 transition">
                          {/* Name */}
                          <td className="px-4 py-3.5 font-bold text-[#3E362E] whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="h-7 w-7 rounded-full bg-[#F8F4ED] border border-[#DDD3C6] flex items-center justify-center text-xs font-bold text-[#9E472A]">
                                {String(customerName).charAt(0).toUpperCase()}
                              </span>
                              <div>
                                <span>{customerName}</span>
                                {item.customer_email && (
                                  <div className="text-[10px] text-[#6F665E] font-normal">{item.customer_email}</div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Phone No */}
                          <td className="px-4 py-3.5 font-semibold text-[#6F665E] whitespace-nowrap">
                            {customerPhone !== '-' && customerPhone !== '' ? (
                              <span className="inline-flex items-center gap-1 text-[#3E362E]">
                                {customerPhone}
                              </span>
                            ) : (
                              <span className="text-[#A3988A]">-</span>
                            )}
                          </td>

                          {/* Time */}
                          <td className="px-4 py-3.5 text-[#6F665E] font-semibold whitespace-nowrap">
                            {formattedTime}
                          </td>

                          {/* Event Name */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="rounded-lg bg-[#F8F4ED] border border-[#DDD3C6] px-2.5 py-1 text-xs font-bold text-[#3E362E]">
                              {item.event_name.replace(/_/g, ' ').toUpperCase()}
                            </span>
                          </td>

                          {/* User Type */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {isRegistered ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#9E472A]/10 border border-[#9E472A]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#9E472A]">
                                Registered
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB]/10 border border-[#2563EB]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                                Anonymous
                              </span>
                            )}
                          </td>

                          {/* Event Details */}
                          <td className="px-4 py-3.5">
                            <div className="max-w-xs truncate text-[11px] font-mono text-[#6F665E] bg-[#F8F4ED]/60 p-1.5 rounded-md border border-[#DDD3C6]/60">
                              {JSON.stringify(item.properties || {})}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </div>
    </main>
  );
}
