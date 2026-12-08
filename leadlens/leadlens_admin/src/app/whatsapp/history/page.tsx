'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  fetchCampaignHistory,
  fetchCampaignDetail,
  syncErpCampaignLogs,
  triggerReceiptSync,
  executeScheduledJob,
  CampaignHistoryItem,
  API_BASE_URL,
  getAuthHeaders,
  formatIndianDateTime,
} from '@/lib/whatsappApi';
import { getStoredToken } from '@/lib/api';
import { AppShell } from '@/components/AppShell/AppShell';
import {
  History,
  FileSpreadsheet,
  Download,
  RefreshCcw,
  Loader2,
  AlertCircle,
  X,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Filter,
  RotateCcw,
  Users,
  Send,
  CloudDownload,
  Check,
  ChevronDown,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function CampaignHistoryPage() {
  const [campaigns, setCampaigns] = useState<CampaignHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingErp, setSyncingErp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [statusDropOpen, setStatusDropOpen] = useState(false);
  const statusDropRef = useRef<HTMLDivElement>(null);

  // Inspection Drawer
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [campaignDetail, setCampaignDetail] = useState<CampaignHistoryItem | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [retrying, setRetrying] = useState(false);

  const loadHistory = async (showSpinner = false) => {
    try {
      if (showSpinner) setRefreshing(true);
      setError(null);
      const data = await fetchCampaignHistory(0, 200);
      setCampaigns(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch campaign history from tenant database.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statusDropRef.current && !statusDropRef.current.contains(e.target as Node)) {
        setStatusDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    loadHistory(false);

    // Auto-poll delivery & read receipts in background every 25s
    const pollInterval = setInterval(() => {
      triggerReceiptSync()
        .then(() => loadHistory(false))
        .catch(() => {});
      if (selectedCampaignId) {
        fetchCampaignDetail(selectedCampaignId)
          .then((d) => setCampaignDetail(d))
          .catch(() => {});
      }
    }, 25000);

    return () => clearInterval(pollInterval);
  }, [selectedCampaignId]);

  const handleSyncErp = async () => {
    try {
      setSyncingErp(true);
      const res = await triggerReceiptSync();
      toast.success(res.message || 'Delivery and read receipts synchronized successfully!');
      loadHistory(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to sync delivery receipts.');
    } finally {
      setSyncingErp(false);
    }
  };

  const handleInspect = async (campaignId: string) => {
    setSelectedCampaignId(campaignId);
    setLoadingDetail(true);
    setRecipientSearch('');
    try {
      const detail = await fetchCampaignDetail(campaignId);
      setCampaignDetail(detail);
    } catch (err: any) {
      toast.error('Failed to load campaign details.');
      setSelectedCampaignId(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const downloadWithAuth = async (urlPath: string, defaultFilename: string) => {
    try {
      const token = getStoredToken();
      const queryParam = token ? `?token=${encodeURIComponent(token)}` : '';
      const fullUrl = `${API_BASE_URL}${urlPath}${queryParam}`;

      const res = await fetch(fullUrl, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        throw new Error(`Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const disp = res.headers.get('content-disposition');
      let filename = defaultFilename;
      if (disp && disp.includes('filename=')) {
        filename = disp.split('filename=')[1].replace(/["']/g, '').trim();
      }
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
      toast.success('Report downloaded successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to download file');
    }
  };

  const handleDownloadCsv = (campaignId: string) => {
    downloadWithAuth(`/api/whatsapp/history/${campaignId}/export`, `whatsapp_campaign_${campaignId}_report.csv`);
  };

  const handleDownloadExcel = (campaignId: string) => {
    downloadWithAuth(`/api/whatsapp/history/${campaignId}/export-excel`, `whatsapp_campaign_${campaignId}_report.xlsx`);
  };

  const handleDownloadAllExcel = () => {
    downloadWithAuth(`/api/whatsapp/history/export/all-excel`, `whatsapp_campaigns_master_report.xlsx`);
  };

  const handleRetryCampaign = async (campaignId: string) => {
    setRetrying(true);
    try {
      const res = await executeScheduledJob(campaignId);
      toast.success(`Broadcast retried! Sent: ${res.success}, Failed: ${res.failed}`);
      const updated = await fetchCampaignDetail(campaignId);
      setCampaignDetail(updated);
      loadHistory(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to retry broadcast');
    } finally {
      setRetrying(false);
    }
  };

  // Filtered campaigns
  const filteredCampaigns = campaigns.filter((c) => {
    const matchesSearch =
      c.template_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.campaign_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.sender_name && c.sender_name.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'COMPLETED' && (c.status === 'completed' || c.status === 'Sent')) ||
      (statusFilter === 'FAILED' && (c.status === 'failed' || c.failed_count > 0));

    return matchesSearch && matchesStatus;
  });

  // Calculate Metrics
  const totalBroadcasts = campaigns.length;
  const totalRecipients = campaigns.reduce((acc, c) => acc + (c.total_count || 0), 0);
  const totalSuccess = campaigns.reduce((acc, c) => acc + (c.success_count || 0), 0);
  const totalFailed = campaigns.reduce((acc, c) => acc + (c.failed_count || 0), 0);
  const overallSuccessRate = totalRecipients > 0 ? Math.round((totalSuccess / totalRecipients) * 100) : 0;
  const formatISTDate = (val: string | null | undefined) => formatIndianDateTime(val);

  return (
    <AppShell
      title="WhatsApp Campaign History"
      subtitle="Audit logs, delivery metrics, and historical logs of broadcasts in your organization database."
    >
      <div className="space-y-6">
        {/* Top Header Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <History className="h-5 w-5 text-cyan-400" />
              Broadcast History & Logs
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Historical broadcasts isolated within your tenant database.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleSyncErp}
              disabled={syncingErp}
              className="flex items-center gap-2 px-3.5 py-2 bg-slate-900 text-slate-300 font-semibold border border-slate-800 rounded-xl hover:bg-slate-800 hover:text-white text-xs transition-all disabled:opacity-50 cursor-pointer shadow-sm"
              title="Poll and update live delivery and read receipts from configured endpoint"
            >
              <CloudDownload className={`h-3.5 w-3.5 text-cyan-400 ${syncingErp ? 'animate-spin' : ''}`} />
              {syncingErp ? 'Syncing Receipts...' : 'Sync Delivery Receipts'}
            </button>

            <button
              onClick={handleDownloadAllExcel}
              className="flex items-center gap-2 px-3.5 py-2 bg-emerald-950/40 text-emerald-300 font-semibold border border-emerald-800/60 rounded-xl hover:bg-emerald-900/60 hover:text-white text-xs transition-all cursor-pointer shadow-sm"
              title="Download executive summary report of all campaigns as Excel (.xlsx)"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              Export All (.xlsx)
            </button>

            <button
              onClick={() => loadHistory(true)}
              disabled={refreshing}
              className="flex items-center gap-2 px-3.5 py-2 bg-slate-900 text-slate-300 font-semibold border border-slate-800 rounded-xl hover:bg-slate-800 hover:text-white text-xs transition-all disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <RefreshCcw className={`h-3.5 w-3.5 text-cyan-400 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Aggregate KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-xl flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Broadcasts</p>
              <p className="text-xl font-extrabold text-white mt-0.5">{totalBroadcasts}</p>
            </div>
          </div>

          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-xl flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-cyan-600/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Contacts</p>
              <p className="text-xl font-extrabold text-white mt-0.5">{totalRecipients.toLocaleString()}</p>
            </div>
          </div>

          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-xl flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Success Rate</p>
              <p className="text-xl font-extrabold text-emerald-400 mt-0.5">{overallSuccessRate}%</p>
            </div>
          </div>

          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 shadow-xl flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Failed Messages</p>
              <p className="text-xl font-extrabold text-rose-400 mt-0.5">{totalFailed.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-3.5 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by template name, campaign id, or sender..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800/90 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-cyan-500"
            />
          </div>

          <div className="relative" ref={statusDropRef}>
            <button
              type="button"
              onClick={() => setStatusDropOpen(!statusDropOpen)}
              className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                statusFilter !== 'ALL'
                  ? 'bg-[#11203B] text-blue-300 border-blue-500/40'
                  : 'bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]'
              }`}
            >
              <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{statusFilter === 'ALL' ? 'All Statuses' : statusFilter === 'COMPLETED' ? 'Completed' : 'With Failures'}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${statusDropOpen ? 'rotate-180' : ''}`} />
            </button>
            {statusDropOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-44 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="space-y-0.5">
                  {([
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'COMPLETED', label: 'Completed' },
                    { value: 'FAILED', label: 'With Failures' },
                  ] as const).map((opt) => {
                    const isSelected = statusFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => { setStatusFilter(opt.value); setStatusDropOpen(false); }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                          isSelected ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-[#121E36]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl flex items-start gap-3 backdrop-blur-md">
            <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-semibold block mb-0.5">Database Error</span>
              {error}
            </div>
          </div>
        )}

        {/* Main Table */}
        {loading ? (
          <div className="flex flex-col items-center justify-center min-h-[350px] gap-3">
            <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
            <p className="text-sm font-semibold text-slate-400">Loading campaign history from tenant database...</p>
          </div>
        ) : filteredCampaigns.length > 0 ? (
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-slate-900/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Template Layout</th>
                    <th className="px-5 py-3.5">Recipients</th>
                    <th className="px-5 py-3.5">Delivery Status</th>
                    <th className="px-5 py-3.5">Date & Time</th>
                    <th className="px-5 py-3.5">Sender</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {filteredCampaigns.map((camp) => {
                    const successPct =
                      camp.total_count > 0
                        ? Math.round((camp.success_count / camp.total_count) * 100)
                        : 0;

                    return (
                      <tr
                        key={camp.campaign_id}
                        className="hover:bg-slate-900/40 transition-colors"
                      >
                        {/* Template Layout */}
                        <td className="px-5 py-3.5 font-medium text-white">
                          <div className="flex flex-col">
                            <span className="font-bold capitalize">{camp.template_name.replace(/_/g, ' ')}</span>
                            <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                              ID: {camp.campaign_id.slice(0, 18)}...
                            </span>
                          </div>
                        </td>

                        {/* Recipients */}
                        <td className="px-5 py-3.5">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-extrabold text-white text-sm">{camp.total_count} leads</span>
                              {camp.failed_count > 0 && (
                                <span className="text-[10px] text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20 font-medium">
                                  ✕ {camp.failed_count}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400">
                              <span className="text-blue-400" title="Sent to Meta">Sent: {camp.success_count}</span>
                              <span className="text-emerald-400 font-medium" title="Delivered to Device">Delivered: {camp.delivered_count || 0}</span>
                              <span className="text-cyan-400 font-bold" title="Read by Customer">Read: {camp.read_count || 0}</span>
                            </div>
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="px-5 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                camp.status === 'completed' || camp.status === 'Sent'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : camp.status === 'partially_failed'
                                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                              {camp.status.toUpperCase()}
                            </span>
                            <span className="text-[10px] text-slate-500 font-medium">
                              {successPct}% success rate
                            </span>
                          </div>
                        </td>

                        {/* Date */}
                        <td className="px-5 py-3.5 text-slate-300">
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <Clock className="h-3 w-3 text-cyan-400" />
                            {formatISTDate(camp.scheduled_at || camp.created_at)}
                          </div>
                        </td>

                        {/* Sender */}
                        <td className="px-5 py-3.5 text-slate-400 font-mono text-[11px]">
                          {camp.sender_name || 'Admin'}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleInspect(camp.campaign_id)}
                              className="px-2.5 py-1 text-xs font-semibold text-cyan-300 bg-cyan-950/40 hover:bg-cyan-900/40 border border-cyan-800/50 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                            >
                              <Eye className="h-3 w-3" />
                              Inspect
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadExcel(camp.campaign_id)}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-300 bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-800/50 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Export Excel (.xlsx)"
                            >
                              <FileSpreadsheet className="h-3 w-3 text-emerald-400" />
                              Excel
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadCsv(camp.campaign_id)}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Export CSV"
                            >
                              <Download className="h-3 w-3" />
                              CSV
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-12 text-center shadow-xl space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 mx-auto flex items-center justify-center text-slate-500">
              <History className="h-6 w-6" />
            </div>
            <h4 className="font-bold text-white text-base">No Broadcasts Found</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Your organization has not recorded any WhatsApp broadcasts yet, or matching your search filter.
            </p>
            <button
              onClick={handleSyncErp}
              disabled={syncingErp}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              <CloudDownload className="h-4 w-4" />
              {syncingErp ? 'Syncing Receipts...' : 'Sync Delivery Receipts'}
            </button>
          </div>
        )}

        {/* Campaign Inspection Modal / Drawer */}
        {selectedCampaignId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-3xl max-h-[85vh] bg-slate-900 rounded-2xl shadow-2xl border border-slate-800 flex flex-col overflow-hidden">
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-white text-base flex items-center gap-2">
                    <FileSpreadsheet className="h-5 w-5 text-cyan-400" />
                    Campaign Delivery Breakdown
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono">
                    ID: {selectedCampaignId}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedCampaignId(null)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                {loadingDetail ? (
                  <div className="flex flex-col items-center justify-center py-16 gap-3">
                    <Loader2 className="h-7 w-7 text-cyan-400 animate-spin" />
                    <p className="text-xs text-slate-400">Loading recipient breakdown...</p>
                  </div>
                ) : campaignDetail ? (
                  <>
                    {/* Summary row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Template</span>
                        <span className="text-xs font-bold text-white capitalize">{campaignDetail.template_name.replace(/_/g, ' ')}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Total</span>
                        <span className="text-xs font-bold text-white">{campaignDetail.total_count}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Success</span>
                        <span className="text-xs font-bold text-emerald-400">{campaignDetail.success_count}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Failed</span>
                        <span className="text-xs font-bold text-rose-400">{campaignDetail.failed_count}</span>
                      </div>
                    </div>

                    {/* Recipient Filter */}
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Filter recipients by name or phone..."
                        value={recipientSearch}
                        onChange={(e) => setRecipientSearch(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-cyan-500"
                      />
                    </div>

                    {/* Recipients List */}
                    <div className="border border-slate-800 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-950 sticky top-0 border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase">
                          <tr>
                            <th className="px-3 py-2">Phone</th>
                            <th className="px-3 py-2">Name</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2">Message ID / Error</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {(campaignDetail.recipients || [])
                            .filter((r) => {
                              const s = recipientSearch.toLowerCase();
                              return (
                                r.phone_number.includes(s) ||
                                (r.recipient_name && r.recipient_name.toLowerCase().includes(s))
                              );
                            })
                            .map((r, idx) => (
                              <tr key={idx} className="hover:bg-slate-950/40">
                                <td className="px-3 py-2 font-mono text-cyan-300">{r.phone_number}</td>
                                <td className="px-3 py-2 text-white">{r.recipient_name || '-'}</td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                      r.status === 'Read'
                                        ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                                        : r.status === 'Delivered'
                                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                        : r.status === 'Sent'
                                        ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                                        : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                    }`}
                                  >
                                    {r.status === 'Read' ? '✓✓ Read' : r.status === 'Delivered' ? '✓✓ Delivered' : r.status === 'Sent' ? '✓ Sent' : r.status}
                                  </span>
                                  {r.read_at && (
                                    <span className="block text-[9px] text-cyan-400/80 mt-0.5 font-mono">
                                      Read: {formatISTDate(r.read_at)}
                                    </span>
                                  )}
                                  {!r.read_at && r.delivered_at && (
                                    <span className="block text-[9px] text-emerald-400/80 mt-0.5 font-mono">
                                      Delivered: {formatISTDate(r.delivered_at)}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-400 font-mono text-[10px] truncate max-w-xs">
                                  {r.error_log ? (
                                    <span className="text-rose-400 font-sans" title={r.error_log}>{r.error_log}</span>
                                  ) : (
                                    r.message_id || '-'
                                  )}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : null}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadExcel(selectedCampaignId)}
                    className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-md shadow-emerald-900/30"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Download Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadCsv(selectedCampaignId)}
                    className="px-3 py-2 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {campaignDetail && (campaignDetail.status === 'failed' || campaignDetail.failed_count > 0) && (
                    <button
                      type="button"
                      onClick={() => handleRetryCampaign(selectedCampaignId)}
                      disabled={retrying}
                      className="px-4 py-2 text-xs font-bold text-amber-200 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-800/60 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {retrying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Retry Broadcast
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedCampaignId(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
