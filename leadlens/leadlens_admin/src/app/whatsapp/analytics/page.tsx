'use client';

import React, { useEffect, useState } from 'react';
import {
  fetchPricingAnalytics,
  PricingAnalyticsResponse,
  RateCardParams,
  CampaignBillingItem,
  TemplatePricingItem,
  fetchExtendedCreditBalance,
  ExtendedCreditBalanceResponse,
} from '@/lib/whatsappApi';
import { AppShell } from '@/components/AppShell/AppShell';
import {
  CircleDollarSign,
  TrendingUp,
  Receipt,
  Download,
  RefreshCcw,
  SlidersHorizontal,
  Search,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Info,
  Building2,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Tag,
  DollarSign,
  Calendar,
  X,
  Wallet,
} from 'lucide-react';
import { ThemedDatePicker } from '@/components/Common/ThemedDatePicker';
import { ThemedDateRangePicker } from '@/components/Common/ThemedDateRangePicker';
import toast from 'react-hot-toast';

export default function PricingAnalyticsPage() {
  const [data, setData] = useState<PricingAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Rate card parameters state (Default INR rates)
  const [rateParams, setRateParams] = useState<RateCardParams>({
    marketing_rate: 0.8634,
    utility_rate: 0.1350,
    auth_rate: 0.1350,
    markup_fee: 0.1000,
    gst_rate: 18.0,
    start_date: '',
    end_date: ''
  });

  // Date Filter Mode: 'ALL' | 'SINGLE_DAY' | 'DATE_RANGE'
  const [dateFilterMode, setDateFilterMode] = useState<'ALL' | 'SINGLE_DAY' | 'DATE_RANGE'>('ALL');
  const [singleDate, setSingleDate] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Drawer / Settings modal toggle
  const [showRateSettings, setShowRateSettings] = useState(false);

  // Search & Filter state for Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Meta Extended Credits / Remaining Balance state
  const [balanceData, setBalanceData] = useState<ExtendedCreditBalanceResponse | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [portfolioIdInput, setPortfolioIdInput] = useState('339064207064801');
  const [showCreditConfig, setShowCreditConfig] = useState(false);

  const loadBalance = async (overrideId?: string) => {
    try {
      setBalanceLoading(true);
      const res = await fetchExtendedCreditBalance(overrideId || portfolioIdInput);
      setBalanceData(res);
      if (res.success) {
        toast.success('Live Meta credit balance updated!');
      }
    } catch (e: any) {
      console.warn('Could not fetch Meta extended credit balance:', e);
    } finally {
      setBalanceLoading(false);
    }
  };

  const loadData = async (params: RateCardParams = rateParams) => {
    try {
      setLoading(true);
      setError(null);

      // Build parameters according to date filter mode
      const activeParams: RateCardParams = { ...params };
      if (dateFilterMode === 'SINGLE_DAY' && singleDate) {
        activeParams.start_date = singleDate;
        activeParams.end_date = singleDate;
      } else if (dateFilterMode === 'DATE_RANGE') {
        activeParams.start_date = startDate || undefined;
        activeParams.end_date = endDate || undefined;
      } else {
        activeParams.start_date = undefined;
        activeParams.end_date = undefined;
      }

      const res = await fetchPricingAnalytics(activeParams);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load pricing & billing analytics.');
      toast.error('Could not fetch pricing analytics data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    loadBalance();
  }, []);

  const handleApplyRateCard = (e: React.FormEvent) => {
    e.preventDefault();
    loadData(rateParams);
    setShowRateSettings(false);
    toast.success('Updated billing calculations with new rate card!');
  };

  // CSV Export for Financial Ledger
  const exportLedgerCSV = () => {
    if (!data || !data.campaign_ledger || data.campaign_ledger.length === 0) {
      toast.error('No billing records available to export.');
      return;
    }

    const headers = [
      'Campaign ID',
      'Template Name',
      'Category',
      'Sender/Operator',
      'Date',
      'Total Contacts',
      'Sent Count',
      'Delivered Count',
      'Read Count',
      'Failed Count',
      'Meta Direct Cost (INR)',
      'Platform Markup (INR)',
      'Total Billed (INR)',
      'Cost Per Delivered (INR)',
      'Cost Per Read (INR)'
    ];

    const rows = data.campaign_ledger.map((item) => [
      `"${item.campaign_id}"`,
      `"${item.template_name}"`,
      `"${item.category}"`,
      `"${item.sender_name}"`,
      `"${item.date}"`,
      item.total_contacts,
      item.sent_count,
      item.delivered_count,
      item.read_count,
      item.failed_count,
      item.meta_direct_cost,
      item.platform_markup,
      item.total_billing,
      item.cost_per_delivered,
      item.cost_per_read
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `leadlens_whatsapp_billing_ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Exported financial billing ledger to CSV!');
  };

  // Filtered Ledger List
  const filteredLedger = data?.campaign_ledger.filter((item) => {
    const matchesSearch =
      item.campaign_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.template_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sender_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  }) || [];

  return (
    <AppShell
      title="WhatsApp Analytics & Pricing"
      subtitle="Revenue-critical spend analysis, Meta Cloud API rate breakdown, and campaign delivery ledger."
    >
      <div className="space-y-6 pb-12">
        {/* Top Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <div className="p-2 bg-blue-600/20 text-cyan-400 border border-blue-500/30 rounded-xl">
                <CircleDollarSign className="h-5 w-5" />
              </div>
              Pricing & Billing Analytics
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Revenue-critical spend analysis, Meta Cloud API rate breakdown, and financial billing ledger.
            </p>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setShowRateSettings(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-slate-900 text-slate-200 font-bold border border-slate-800 rounded-xl hover:bg-slate-800 hover:text-white text-xs transition-all shadow-lg"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
              Rate Card Settings
            </button>

            <button
              onClick={exportLedgerCSV}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-blue-950/40 hover:bg-blue-900/40 text-cyan-300 font-extrabold rounded-xl text-xs transition-all border border-blue-800/40 shadow-lg"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              Export Ledger CSV
            </button>

            <button
              onClick={() => {
                loadData();
                loadBalance();
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-extrabold rounded-xl text-xs transition-all shadow-lg shadow-blue-900/30 cursor-pointer"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* Date Filter Controls Bar */}
        <div className="relative z-10 bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-cyan-400" />
            <span className="text-xs font-extrabold text-slate-300 uppercase tracking-wider">Date Analytics Filter:</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Mode Selector Buttons */}
            <div className="bg-slate-950 p-1 rounded-xl flex items-center gap-1 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setDateFilterMode('ALL');
                  setSingleDate('');
                  setStartDate('');
                  setEndDate('');
                  loadData({ ...rateParams, start_date: undefined, end_date: undefined });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  dateFilterMode === 'ALL'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Time
              </button>

              <button
                type="button"
                onClick={() => setDateFilterMode('SINGLE_DAY')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  dateFilterMode === 'SINGLE_DAY'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Particular Day
              </button>

              <button
                type="button"
                onClick={() => setDateFilterMode('DATE_RANGE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  dateFilterMode === 'DATE_RANGE'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Date Range
              </button>
            </div>

            {/* Dynamic Themed Inputs based on mode */}
            {dateFilterMode === 'SINGLE_DAY' && (
              <div className="flex items-center gap-2">
                <ThemedDatePicker
                  value={singleDate}
                  onChange={(val) => setSingleDate(val)}
                  placeholder="Select day..."
                  className="w-48"
                />
                <button
                  type="button"
                  onClick={() => loadData()}
                  className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-md cursor-pointer shrink-0"
                >
                  Apply Day
                </button>
              </div>
            )}

            {dateFilterMode === 'DATE_RANGE' && (
              <div className="flex items-center gap-2">
                <ThemedDateRangePicker
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(start, end) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  placeholder="Select range..."
                />
                <button
                  type="button"
                  onClick={() => loadData()}
                  className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-md cursor-pointer shrink-0"
                >
                  Apply Range
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Error state alert */}
        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center gap-3 text-rose-300 text-xs font-semibold backdrop-blur-md">
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !data ? (
          <div className="flex flex-col items-center justify-center p-16 bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl">
            <RefreshCcw className="h-8 w-8 text-cyan-400 animate-spin mb-3" />
            <p className="text-xs font-bold text-slate-400">Computing pricing analytics and billing metrics...</p>
          </div>
        ) : data ? (
          <>
            {/* Meta Extended Credit & Remaining Balance Executive Card */}
            <div className="bg-[#080E1E] border border-cyan-500/30 rounded-2xl p-5 shadow-2xl relative overflow-hidden backdrop-blur-md">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 text-emerald-400 rounded-xl">
                    <Wallet className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-black text-white tracking-tight">Meta Extended Credit &amp; Remaining Funds</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                        Live Meta Cloud API
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Real-time credit line tracking via Meta Graph Extended Credits API
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreditConfig(!showCreditConfig)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Configure Portfolio ID"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                    Portfolio ID: <span className="font-mono text-cyan-300 font-bold">{portfolioIdInput || 'Auto'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => loadBalance()}
                    disabled={balanceLoading}
                    className="px-3.5 py-1.5 rounded-xl bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCcw className={`h-3.5 w-3.5 ${balanceLoading ? 'animate-spin' : ''}`} />
                    {balanceLoading ? 'Checking...' : 'Refresh Balance'}
                  </button>
                </div>
              </div>

              {/* Optional Portfolio ID configuration drawer */}
              {showCreditConfig && (
                <div className="mt-4 p-4 bg-slate-950/80 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">Meta Business Portfolio ID Settings</span>
                    <button
                      type="button"
                      onClick={() => setShowCreditConfig(false)}
                      className="text-slate-400 hover:text-white text-xs cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Found in Meta Business Settings &gt; Business Info (e.g. <code className="text-cyan-300">339064207064801</code>).
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={portfolioIdInput}
                      onChange={(e) => setPortfolioIdInput(e.target.value)}
                      placeholder="Enter Meta Business Portfolio ID"
                      className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        loadBalance(portfolioIdInput);
                        setShowCreditConfig(false);
                      }}
                      className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      Apply &amp; Test
                    </button>
                  </div>
                </div>
              )}

              {/* Balance Metrics Display */}
              {balanceData?.success ? (
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Remaining Balance */}
                  <div className="bg-slate-950/80 border border-emerald-500/30 rounded-xl p-4 shadow-inner">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 block mb-1">
                      Remaining Available Balance
                    </span>
                    <div className="text-2xl sm:text-3xl font-black text-emerald-300 tracking-tight">
                      {balanceData.currency === 'INR' ? '₹' : balanceData.currency + ' '}
                      {(balanceData.remaining_balance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Credit Type:</span>
                      <span className="font-bold text-slate-200">{balanceData.credit_type}</span>
                    </div>
                  </div>

                  {/* Online Max Balance (Credit Limit) */}
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 shadow-inner">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-400 block mb-1">
                      Total Credit Limit (Max Balance)
                    </span>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
                      {balanceData.currency === 'INR' ? '₹' : balanceData.currency + ' '}
                      {(balanceData.online_max_balance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Portfolio ID:</span>
                      <span className="font-mono text-cyan-300 font-bold">{balanceData.business_id}</span>
                    </div>
                  </div>

                  {/* Amount Spent (Outstanding) */}
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 shadow-inner">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 block mb-1">
                      Amount Spent (Billed)
                    </span>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
                      {balanceData.currency === 'INR' ? '₹' : balanceData.currency + ' '}
                      {(balanceData.balance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Legal Entity:</span>
                      <span className="font-bold text-slate-200 truncate max-w-[150px]">{balanceData.business_name}</span>
                    </div>
                  </div>
                </div>
              ) : balanceData?.is_permission_error ? (
                <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>Permission Required on Meta System User Access Token</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    The Meta Extended Credits endpoint <code className="bg-slate-900 px-1.5 py-0.5 rounded text-cyan-300 font-mono">/{balanceData.business_id || '339064207064801'}/extendedcredits</code> returned:
                    <span className="text-amber-200 font-mono block mt-1 font-semibold">&ldquo;Requires business_management permission to manage the object&rdquo;</span>
                  </p>
                  <div className="pt-2 border-t border-amber-500/20 text-[11px] text-slate-400 space-y-1">
                    <p className="font-semibold text-slate-300">To enable automatic live remaining balance display:</p>
                    <ol className="list-decimal list-inside space-y-0.5 text-slate-400 pl-1">
                      <li>Open Meta Business Settings for portfolio <strong className="text-cyan-300">{balanceData.business_id || '339064207064801'}</strong> ({balanceData.business_name || 'shoption.india'})</li>
                      <li>Navigate to <strong className="text-white">Users &gt; System Users</strong></li>
                      <li>Select your active System User &rarr; Click <strong className="text-white">Generate New Token</strong></li>
                      <li>Check permission: <strong className="text-emerald-400 font-mono">business_management</strong> (in addition to whatsapp_business_messaging &amp; whatsapp_business_management)</li>
                      <li>Update your <code className="text-cyan-300">META_ACCESS_TOKEN</code> and click <strong className="text-white">Refresh Balance</strong> above</li>
                    </ol>
                  </div>
                </div>
              ) : balanceData?.error ? (
                <div className="mt-4 p-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-slate-400 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-cyan-400 shrink-0" />
                    <span>{balanceData.error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadBalance()}
                    className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : balanceLoading ? (
                <div className="mt-4 p-4 flex items-center justify-center gap-2 text-slate-400 text-xs">
                  <RefreshCcw className="h-4 w-4 animate-spin text-cyan-400" />
                  <span>Connecting to Meta Extended Credits API...</span>
                </div>
              ) : null}
            </div>

            {/* Executive Summary Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Gross Billed Amount */}
              <div className="bg-linear-to-br from-blue-950/80 via-slate-900 to-cyan-950/80 border border-cyan-800/50 rounded-2xl p-5 text-white shadow-xl relative overflow-hidden flex flex-col justify-between">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Receipt className="h-24 w-24 text-cyan-400" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-cyan-300 uppercase tracking-wider block mb-1">
                    Net Billed Total (with GST)
                  </span>
                  <div className="text-3xl font-black tracking-tight text-white flex items-baseline gap-1">
                    <span>₹{data.summary.net_billed_total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 font-medium">
                    Subtotal: ₹{data.summary.gross_subtotal.toLocaleString('en-IN')} + GST ({data.rate_card.gst_rate}%): ₹{data.summary.gst_amount.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-cyan-300 font-semibold">
                  <span>Total Messages Billed:</span>
                  <span className="font-extrabold text-white">{data.summary.total_sent.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Meta Direct Cloud API Cost */}
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Meta Direct Cloud Cost
                    </span>
                    <span className="p-1 px-2 bg-blue-500/10 text-cyan-400 border border-blue-500/20 rounded-lg text-[10px] font-bold">
                      Meta Rate
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold text-slate-100 tracking-tight">
                    ₹{data.summary.total_meta_direct_cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Direct raw message charges by Meta Cloud API
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <span>Marketing Rate:</span>
                  <span className="font-bold text-slate-200">₹{data.rate_card.marketing_rate}/msg</span>
                </div>
              </div>

              {/* Platform Markup Fee */}
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Platform Service Markup
                    </span>
                    <span className="p-1 px-2 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg text-[10px] font-bold">
                      Fee
                    </span>
                  </div>
                  <div className="text-2xl font-extrabold text-slate-100 tracking-tight">
                    ₹{data.summary.total_platform_markup.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Platform management fee (₹{data.rate_card.markup_fee}/msg)
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <span>Utility Rate:</span>
                  <span className="font-bold text-slate-200">₹{data.rate_card.utility_rate}/msg</span>
                </div>
              </div>

              {/* Cost Efficiency KPIs */}
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Engagement Cost Metrics
                    </span>
                    <span className="p-1 px-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-[10px] font-bold">
                      CAC / Read
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400 font-medium">Cost / Delivered:</span>
                      <span className="text-sm font-extrabold text-slate-100">₹{data.summary.cost_per_delivered}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400 font-medium">Cost / Read:</span>
                      <span className="text-sm font-black text-emerald-400">₹{data.summary.cost_per_read}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-rose-400 font-bold">Failed Msg Cost:</span>
                  <span className="font-mono text-rose-300 font-extrabold">₹{data.summary.wasted_failed_cost}</span>
                </div>
              </div>
            </div>

            {/* Category Spend Distribution Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Marketing Category */}
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-cyan-400" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                      Marketing Messages
                    </span>
                  </div>
                  <span className="text-xs font-bold text-cyan-300 bg-cyan-950/60 border border-cyan-800/50 px-2 py-0.5 rounded-full">
                    ₹{data.rate_card.marketing_rate}/msg
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-xl font-black text-slate-100">
                    ₹{data.categories.MARKETING.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Meta Cost: ₹{data.categories.MARKETING.meta_cost} | Markup: ₹{data.categories.MARKETING.platform_markup}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Volume Broadcasted</span>
                    <span className="font-bold text-slate-200">{data.categories.MARKETING.volume.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Read Count</span>
                    <span className="font-bold text-cyan-400">{data.categories.MARKETING.read.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Utility Category */}
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-blue-500" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                      Utility Messages
                    </span>
                  </div>
                  <span className="text-xs font-bold text-blue-300 bg-blue-950/60 border border-blue-800/50 px-2 py-0.5 rounded-full">
                    ₹{data.rate_card.utility_rate}/msg
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-xl font-black text-slate-100">
                    ₹{data.categories.UTILITY.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Meta Cost: ₹{data.categories.UTILITY.meta_cost} | Markup: ₹{data.categories.UTILITY.platform_markup}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Volume Broadcasted</span>
                    <span className="font-bold text-slate-200">{data.categories.UTILITY.volume.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Delivered Count</span>
                    <span className="font-bold text-blue-400">{data.categories.UTILITY.delivered.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Free Tier & Billing Policy Card */}
              <div className="bg-linear-to-br from-slate-900 via-blue-950/30 to-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <ShieldCheck className="h-4 w-4 text-cyan-400" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                      Meta Free Tier Policy
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed font-medium">
                    Meta provides <strong className="text-cyan-300">1,000 free Service conversations</strong> per WABA account each month. Charges apply per 24-hour conversation window.
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-semibold">Active Currency:</span>
                  <span className="font-black text-cyan-300 uppercase bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                    INR (₹)
                  </span>
                </div>
              </div>
            </div>

            {/* Template-Level Cost & ROI Table */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-cyan-400" />
                    Template-Level Cost & ROI Analysis
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Detailed spend, cost per read, and ROI performance rating per template.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 bg-slate-900/50 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4">Template Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Broadcast Volume</th>
                      <th className="py-3 px-4 text-right">Meta Direct Cost</th>
                      <th className="py-3 px-4 text-right">Platform Fee</th>
                      <th className="py-3 px-4 text-right">Total Billing</th>
                      <th className="py-3 px-4 text-right">Cost / Read</th>
                      <th className="py-3 px-4 text-center">ROI Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs font-medium text-slate-300">
                    {data.templates.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500">
                          No campaign log data recorded yet for template cost analysis.
                        </td>
                      </tr>
                    ) : (
                      data.templates.map((tpl, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 font-bold text-white">
                            {tpl.template_name}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                tpl.category === 'MARKETING'
                                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                                  : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                              }`}
                            >
                              {tpl.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono">{tpl.volume.toLocaleString('en-IN')}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-400">₹{tpl.meta_cost}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-400">₹{tpl.platform_markup}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-white">₹{tpl.total_cost}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-cyan-400">
                            {tpl.cost_per_read > 0 ? `₹${tpl.cost_per_read}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                                tpl.efficiency_rating === 'High ROI'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : tpl.efficiency_rating === 'Optimal'
                                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              {tpl.efficiency_rating}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial Audit Campaign Billing Ledger */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
                    <Receipt className="h-5 w-5 text-cyan-400" />
                    Itemized Campaign Billing Ledger
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Complete line-item campaign ledger for financial audits and billing statements.
                  </p>
                </div>

                {/* Search & Filters */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative max-w-xs w-full">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Search className="h-3.5 w-3.5" />
                    </span>
                    <input
                      type="text"
                      placeholder="Search campaign ID or template..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs focus:outline-hidden focus:border-cyan-500 text-slate-200 font-medium placeholder-slate-500"
                    />
                  </div>

                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-bold text-slate-300"
                  >
                    <option value="ALL">All Categories</option>
                    <option value="MARKETING">Marketing</option>
                    <option value="UTILITY">Utility</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/80 bg-slate-900/50 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4">Campaign ID</th>
                      <th className="py-3 px-4">Template</th>
                      <th className="py-3 px-4">Operator</th>
                      <th className="py-3 px-4">Recipients</th>
                      <th className="py-3 px-4 text-right">Meta Cost</th>
                      <th className="py-3 px-4 text-right">Markup Fee</th>
                      <th className="py-3 px-4 text-right">Total Billing</th>
                      <th className="py-3 px-4 text-right">Cost/Read</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs font-medium text-slate-300">
                    {filteredLedger.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500">
                          No billing items match your current search query.
                        </td>
                      </tr>
                    ) : (
                      filteredLedger.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-slate-200 truncate max-w-[140px]">
                            {item.campaign_id}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-white block">{item.template_name}</span>
                            <span className="text-[10px] text-slate-500 font-semibold">{item.category}</span>
                          </td>
                          <td className="py-3 px-4 text-slate-300 font-semibold">{item.sender_name}</td>
                          <td className="py-3 px-4 font-mono">{item.total_contacts.toLocaleString('en-IN')}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-400">₹{item.meta_direct_cost}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-400">₹{item.platform_markup}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-cyan-300">
                            ₹{item.total_billing}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-200">
                            {item.cost_per_read > 0 ? `₹${item.cost_per_read}` : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}

        {/* Rate Card & Tax Configurator Modal */}
        {showRateSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto animate-fade-in">
            <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 w-full max-w-lg p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-blue-600/20 text-cyan-400 border border-blue-500/30 rounded-xl">
                    <SlidersHorizontal className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-white">Rate Card & Tax Configurator</h3>
                    <p className="text-xs text-slate-400">Configure Meta Cloud rates, platform markup & GST tax.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowRateSettings(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleApplyRateCard} className="space-y-4">
                <div className="space-y-3">
                  {/* Marketing Rate */}
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      Marketing Message Rate (₹ per msg)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={rateParams.marketing_rate}
                      onChange={(e) => setRateParams({ ...rateParams, marketing_rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono font-bold text-white focus:outline-hidden focus:border-cyan-500"
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Meta India Standard: ₹0.8634 / msg</p>
                  </div>

                  {/* Utility Rate */}
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      Utility Message Rate (₹ per msg)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={rateParams.utility_rate}
                      onChange={(e) => setRateParams({ ...rateParams, utility_rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono font-bold text-white focus:outline-hidden focus:border-cyan-500"
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Meta India Standard: ₹0.1350 / msg</p>
                  </div>

                  {/* Platform Markup Fee */}
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      Platform Service Markup Fee (₹ per msg)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={rateParams.markup_fee}
                      onChange={(e) => setRateParams({ ...rateParams, markup_fee: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono font-bold text-white focus:outline-hidden focus:border-cyan-500"
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Platform management fee added per broadcast</p>
                  </div>

                  {/* GST Rate */}
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      GST Tax Percentage (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={rateParams.gst_rate}
                      onChange={(e) => setRateParams({ ...rateParams, gst_rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono font-bold text-white focus:outline-hidden focus:border-cyan-500"
                    />
                    <p className="text-[10px] text-slate-500 mt-0.5">Standard Indian GST tax rate: 18.0%</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowRateSettings(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 rounded-xl hover:bg-slate-700 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-extrabold text-white bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-xl transition-all shadow-lg shadow-blue-900/30"
                  >
                    Apply Rate Card Settings
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
