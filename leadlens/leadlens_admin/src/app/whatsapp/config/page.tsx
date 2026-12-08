'use client';

import React, { useState, useEffect } from 'react';
import { AppShell } from '@/components/AppShell/AppShell';
import {
  WabaAccount,
  getWabaAccounts,
  getActiveWabaAccount,
  saveWabaAccountRemote,
  deleteWabaAccountRemote,
  setActiveWabaAccountRemote,
  syncWabaAccountsFromServer,
  WABA_ACCOUNT_CHANGE_EVENT,
} from '@/lib/wabaConfig';
import {
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Edit2,
  RefreshCcw,
  Eye,
  EyeOff,
  Building2,
  Phone,
  ShieldCheck,
  ExternalLink,
  Layers,
  Sparkles,
  Copy,
  Check,
  Radio,
  HelpCircle,
  Server,
  Globe,
  Link2,
  FileCode2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  fetchWebhookConfig,
  WebhookConfig,
  fetchReceiptPollingConfig,
  saveReceiptPollingConfig,
  triggerReceiptSync,
  ReceiptPollingConfig,
} from '@/lib/whatsappApi';

export default function WabaConfigPage() {
  const [accounts, setAccounts] = useState<WabaAccount[]>([]);
  const [activeAccount, setActiveAccount] = useState<WabaAccount | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [accountName, setAccountName] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [appId, setAppId] = useState('');
  const [apiVersion, setApiVersion] = useState('v21.0');
  const [isDefault, setIsDefault] = useState(false);

  // UI state
  const [showToken, setShowToken] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message?: string;
    account?: any;
    phone?: any;
  } | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Webhook Configuration State
  const [webhookConfig, setWebhookConfig] = useState<WebhookConfig | null>(null);
  const [loadingWebhook, setLoadingWebhook] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showVerifyToken, setShowVerifyToken] = useState(false);

  // Webhook / Callback Tracking Configuration State
  const [receiptMode, setReceiptMode] = useState<'external_webhook' | 'direct_meta_webhook'>('external_webhook');
  const [pollingConfig, setPollingConfig] = useState<ReceiptPollingConfig | null>(null);
  const [loadingPolling, setLoadingPolling] = useState(false);
  const [savingPolling, setSavingPolling] = useState(false);
  const [syncingReceipts, setSyncingReceipts] = useState(false);
  const [pollUrlInput, setPollUrlInput] = useState('');
  const [pushUrlInput, setPushUrlInput] = useState('');
  const [authHeaderInput, setAuthHeaderInput] = useState('X-API-KEY');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiSecretInput, setApiSecretInput] = useState('');
  const [pollingEnabled, setPollingEnabled] = useState(true);
  const [showPollingSecret, setShowPollingSecret] = useState(false);
  const [showApiSpecs, setShowApiSpecs] = useState(false);

  const loadPollingInfo = async () => {
    try {
      setLoadingPolling(true);
      const cfg = await fetchReceiptPollingConfig();
      setPollingConfig(cfg);
      setPollUrlInput(cfg.poll_url || '');
      setPushUrlInput(cfg.push_url || '');
      setAuthHeaderInput(cfg.auth_header_name || 'X-API-KEY');
      setApiKeyInput(cfg.api_key || '');
      setApiSecretInput(cfg.api_secret || '');
      setPollingEnabled(cfg.enabled ?? true);
      if (cfg.receipt_mode) {
        setReceiptMode(cfg.receipt_mode);
      }
    } catch (e) {
      console.warn('Receipt polling config fetch warning:', e);
    } finally {
      setLoadingPolling(false);
    }
  };

  const handleModeChange = async (mode: 'external_webhook' | 'direct_meta_webhook') => {
    setReceiptMode(mode);
    try {
      const updated = await saveReceiptPollingConfig({
        poll_url: pollUrlInput.trim(),
        push_url: pushUrlInput.trim(),
        enabled: pollingEnabled,
        auth_header_name: authHeaderInput.trim() || 'X-API-KEY',
        api_key: apiKeyInput.trim(),
        api_secret: apiSecretInput.trim(),
        receipt_mode: mode,
      });
      setPollingConfig(updated);
      toast.success(
        mode === 'external_webhook'
          ? 'Active tracking mode: External Webhook / ERP Polling'
          : 'Active tracking mode: Direct LeadLens Meta Webhook'
      );
    } catch (err: any) {
      console.error('Mode change error:', err);
    }
  };

  const handleSavePolling = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pollUrlInput.trim() && !pollUrlInput.trim().startsWith('http')) {
      toast.error('Please enter a valid HTTP/HTTPS Inbound Polling URL');
      return;
    }
    if (pushUrlInput.trim() && !pushUrlInput.trim().startsWith('http')) {
      toast.error('Please enter a valid HTTP/HTTPS Outbound Push URL');
      return;
    }
    try {
      setSavingPolling(true);
      const updated = await saveReceiptPollingConfig({
        poll_url: pollUrlInput.trim(),
        push_url: pushUrlInput.trim(),
        enabled: pollingEnabled,
        auth_header_name: authHeaderInput.trim() || 'X-API-KEY',
        api_key: apiKeyInput.trim(),
        api_secret: apiSecretInput.trim(),
        receipt_mode: receiptMode,
      });
      setPollingConfig(updated);
      toast.success('Receipt polling configuration saved successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save polling configuration');
    } finally {
      setSavingPolling(false);
    }
  };

  const handleTriggerSync = async () => {
    try {
      setSyncingReceipts(true);
      const res = await triggerReceiptSync();
      toast.success(res.message || 'Delivery & read receipts synchronized successfully!');
      loadPollingInfo();
      loadWebhookInfo();
    } catch (err: any) {
      toast.error(err.message || 'Failed to synchronize receipts from endpoint');
    } finally {
      setSyncingReceipts(false);
    }
  };

  const loadWebhookInfo = async () => {
    try {
      setLoadingWebhook(true);
      const cfg = await fetchWebhookConfig();
      setWebhookConfig(cfg);
    } catch (e) {
      console.warn('Webhook config fetch warning:', e);
    } finally {
      setLoadingWebhook(false);
    }
  };

  const handleCopy = (val: string, label: string) => {
    navigator.clipboard.writeText(val);
    setCopiedField(label);
    toast.success(`${label} copied to clipboard!`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const [isSyncing, setIsSyncing] = useState(false);

  const refreshAccounts = () => {
    const list = getWabaAccounts();
    setAccounts(list);
    const active = getActiveWabaAccount();
    setActiveAccount(active);
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const serverList = await syncWabaAccountsFromServer();
      setAccounts(serverList);
      setActiveAccount(getActiveWabaAccount());
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    refreshAccounts();
    loadWebhookInfo();
    loadPollingInfo();

    setIsSyncing(true);
    syncWabaAccountsFromServer()
      .then((serverList) => {
        setAccounts(serverList);
        setActiveAccount(getActiveWabaAccount());
      })
      .finally(() => {
        setIsSyncing(false);
      });

    const handleAccountChange = () => {
      refreshAccounts();
    };

    window.addEventListener(WABA_ACCOUNT_CHANGE_EVENT, handleAccountChange);
    return () => {
      window.removeEventListener(WABA_ACCOUNT_CHANGE_EVENT, handleAccountChange);
    };
  }, []);

  const handleOpenAddForm = () => {
    setEditingId(null);
    setAccountName('');
    setWabaId('');
    setAccessToken('');
    setPhoneNumberId('');
    setAppId('');
    setApiVersion('v21.0');
    setIsDefault(accounts.length === 0);
    setTestResult(null);
    setSaveSuccessMsg(null);
    setIsFormOpen(true);
  };

  const handleEditAccount = (acc: WabaAccount) => {
    setEditingId(acc.id);
    setAccountName(acc.name);
    setWabaId(acc.wabaId);
    setAccessToken(acc.accessToken);
    setPhoneNumberId(acc.phoneNumberId || '');
    setAppId(acc.appId || '');
    setApiVersion(acc.apiVersion || 'v21.0');
    setIsDefault(acc.isDefault || false);
    setTestResult(null);
    setSaveSuccessMsg(null);
    setIsFormOpen(true);
  };

  const handleTestConnection = async () => {
    if (!wabaId.trim() || !accessToken.trim()) {
      setTestResult({
        success: false,
        message: 'Please provide both WABA ID and Meta Access Token to test.',
      });
      return;
    }

    try {
      setTestingConnection(true);
      setTestResult(null);

      const res = await fetch('/api/waba/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          wabaId: wabaId.trim(),
          accessToken: accessToken.trim(),
          apiVersion: apiVersion.trim() || 'v21.0',
          phoneNumberId: phoneNumberId.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setTestResult({
          success: true,
          message: 'Connection Verified! Meta Graph API responded with authenticated account details.',
          account: data.account,
          phone: data.phone,
        });
      } else {
        setTestResult({
          success: false,
          message: data.error || 'Meta returned an authentication error. Please verify token and ID.',
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Network error while attempting to connect to Meta API.',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accountName.trim()) {
      alert('Please provide an Account Label (e.g. "Primary Account").');
      return;
    }
    if (!wabaId.trim()) {
      alert('Please provide the WhatsApp Business Account ID (WABA ID).');
      return;
    }
    if (!accessToken.trim()) {
      alert('Please provide the Meta Permanent Access Token.');
      return;
    }

    try {
      const saved = await saveWabaAccountRemote({
        ...(editingId ? { id: editingId } : {}),
        name: accountName.trim(),
        wabaId: wabaId.trim(),
        accessToken: accessToken.trim(),
        phoneNumberId: phoneNumberId.trim() || undefined,
        appId: appId.trim() || undefined,
        apiVersion: apiVersion.trim() || 'v21.0',
        isDefault: isDefault,
        verifiedName: testResult?.account?.name,
        displayPhoneNumber: testResult?.phone?.display_phone_number,
        qualityRating: testResult?.phone?.quality_rating,
      });

      setSaveSuccessMsg(`Account "${saved.name}" saved & synchronized across devices!`);
      setIsFormOpen(false);
      refreshAccounts();
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Error saving account to server');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete "${name}"? Templates will no longer fetch using this account.`)) {
      await deleteWabaAccountRemote(id);
      refreshAccounts();
    }
  };

  const handleSelectActive = async (id: string) => {
    await setActiveWabaAccountRemote(id);
    refreshAccounts();
  };

  return (
    <AppShell
      title="WhatsApp Configuration"
      subtitle="Connect, manage, and switch WhatsApp Business Accounts (WABA) dynamically without modifying environment files."
    >
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Top Notification / Success Banner */}
        {saveSuccessMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span className="text-sm font-medium">{saveSuccessMsg}</span>
          </div>
        )}

        {/* Active Account Status Hero Card */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900/90 via-slate-900/80 to-slate-950/90 border border-slate-800 shadow-xl backdrop-blur-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  Currently Active WABA
                </span>
                {activeAccount?.qualityRating && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Quality: {activeAccount.qualityRating}
                  </span>
                )}
              </div>

              {activeAccount ? (
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                    {activeAccount.name}
                    {activeAccount.verifiedName && (
                      <span className="text-sm text-slate-400 font-normal">
                        ({activeAccount.verifiedName})
                      </span>
                    )}
                  </h2>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                    <span className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700/50">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      WABA ID: <span className="font-mono text-slate-200">{activeAccount.wabaId}</span>
                    </span>
                    {activeAccount.displayPhoneNumber ? (
                      <span className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700/50">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        Phone: <span className="font-mono text-slate-200">{activeAccount.displayPhoneNumber}</span>
                      </span>
                    ) : activeAccount.phoneNumberId ? (
                      <span className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700/50">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        Phone ID: <span className="font-mono text-slate-200">{activeAccount.phoneNumberId}</span>
                      </span>
                    ) : null}
                    <span className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700/50">
                      <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                      API: <span className="font-mono text-slate-200">{activeAccount.apiVersion || 'v21.0'}</span>
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="text-xl font-bold text-white">No WABA Account Configured</h2>
                  <p className="text-sm text-slate-400 mt-1 max-w-xl">
                    Add your Meta WhatsApp Business credentials below to start synchronizing templates and broadcasting campaigns.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 shrink-0 md:ml-auto">
              <Link
                href="/whatsapp/templates"
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-all flex items-center gap-2 border border-slate-700/70 shrink-0 whitespace-nowrap"
              >
                <Layers className="h-4 w-4 text-cyan-400" />
                View Templates
              </Link>
              <button
                onClick={handleOpenAddForm}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-semibold shadow-lg shadow-cyan-600/20 transition-all flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add WABA Account
              </button>
            </div>
          </div>
        </div>

        {/* Unified WhatsApp Delivery Receipts & Webhook Setup Card */}
        <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-6 shadow-xl relative overflow-hidden backdrop-blur-md">
          <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800 relative z-10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
                <Radio className="h-6 w-6 animate-pulse" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
                  WhatsApp Delivery Receipts & Tracking Setup
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    Tenant Isolated: {webhookConfig?.org_code || 'Auto'}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure how your organization receives WhatsApp delivery receipts (Sent, Delivered, Read, Failed) so your campaign statistics stay accurate.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto">
              {receiptMode === 'direct_meta_webhook' ? (
                webhookConfig?.total_receipts_delivered && webhookConfig.total_receipts_delivered > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    Direct Webhook Active ({webhookConfig.total_receipts_delivered} delivered, {webhookConfig.total_receipts_read || 0} read)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                    Direct Webhook Ready
                  </span>
                )
              ) : (
                <button
                  type="button"
                  onClick={handleTriggerSync}
                  disabled={syncingReceipts}
                  className="px-3.5 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-cyan-900/20 disabled:opacity-50 cursor-pointer"
                  title="Immediately poll and update campaign receipts"
                >
                  <RefreshCcw className={`h-4 w-4 ${syncingReceipts ? 'animate-spin' : ''}`} />
                  {syncingReceipts ? 'Syncing Receipts...' : 'Sync Receipts Now'}
                </button>
              )}
            </div>
          </div>

          {/* Mode Selector Radio Cards */}
          <div className="mt-5">
            <label className="text-xs font-bold text-slate-300 block mb-2.5">
              Select how your organization tracks delivery receipts:
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Option A: External Webhook Receiver / ERP */}
              <div
                onClick={() => handleModeChange('external_webhook')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  receiptMode === 'external_webhook'
                    ? 'bg-cyan-950/40 border-cyan-500/60 ring-1 ring-cyan-500/40 shadow-lg shadow-cyan-950/30'
                    : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-950/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 p-1 rounded-full ${receiptMode === 'external_webhook' ? 'text-cyan-400' : 'text-slate-500'}`}>
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${receiptMode === 'external_webhook' ? 'border-cyan-400' : 'border-slate-600'}`}>
                      {receiptMode === 'external_webhook' && <div className="w-2 h-2 rounded-full bg-cyan-400" />}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      I have my own Webhook / ERP in Meta
                      <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-cyan-500/10 text-cyan-300 rounded border border-cyan-500/20">
                        Auto-Polls
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Your Meta Developer App sends receipts to your existing server/ERP URL. LeadLens dynamically polls that URL and syncs stats to your tenant database.
                    </p>
                  </div>
                </div>
              </div>

              {/* Option B: Direct LeadLens Meta Webhook */}
              <div
                onClick={() => handleModeChange('direct_meta_webhook')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  receiptMode === 'direct_meta_webhook'
                    ? 'bg-cyan-950/40 border-cyan-500/60 ring-1 ring-cyan-500/40 shadow-lg shadow-cyan-950/30'
                    : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-950/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 p-1 rounded-full ${receiptMode === 'direct_meta_webhook' ? 'text-cyan-400' : 'text-slate-500'}`}>
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${receiptMode === 'direct_meta_webhook' ? 'border-cyan-400' : 'border-slate-600'}`}>
                      {receiptMode === 'direct_meta_webhook' && <div className="w-2 h-2 rounded-full bg-cyan-400" />}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      Let LeadLens receive receipts directly
                      <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-emerald-500/10 text-emerald-300 rounded border border-emerald-500/20">
                        Direct Push
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      You don't have a custom webhook server. Paste LeadLens's dedicated organization endpoint and secret token into your Meta App for live push receipts.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Body based on selected mode */}
          {receiptMode === 'external_webhook' ? (
            <div className="mt-5 space-y-4 pt-4 border-t border-slate-800/80">
              {/* Sync Status Banner */}
              {pollingConfig?.last_synced_at && (
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${pollingConfig.last_sync_status === 'SUCCESS' ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                    <span className="text-slate-400">
                      Last Sync: <strong className="text-slate-200">{new Date(pollingConfig.last_synced_at).toLocaleString()}</strong>
                    </span>
                    {pollingConfig.last_sync_message && (
                      <span className="text-cyan-400 font-mono text-[11px] bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                        {pollingConfig.last_sync_message}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>Background Auto-Poller:</span>
                    <span className={pollingConfig.enabled ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                      {pollingConfig.enabled ? 'Active (~30s interval)' : 'Disabled'}
                    </span>
                  </div>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSavePolling} className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Poll URL */}
                  <div className="lg:col-span-6 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span>Receipts Polling Endpoint (GET)</span>
                      <span className="text-[10px] text-cyan-400 font-mono">Receives Statuses</span>
                    </label>
                    <input
                      type="url"
                      value={pollUrlInput}
                      onChange={(e) => setPollUrlInput(e.target.value)}
                      placeholder="https://your-domain.com/api/campaign_logs"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-hidden focus:border-cyan-500/50 font-mono"
                    />
                    <p className="text-[11px] text-slate-500">
                      Where LeadLens polls to fetch latest message delivery & read statuses.
                    </p>
                  </div>

                  {/* Push URL */}
                  <div className="lg:col-span-6 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span>Outbound Push Endpoint (POST) <span className="text-slate-500 font-normal">(Optional)</span></span>
                      <span className="text-[10px] text-slate-500 font-mono">Defaults to Polling URL</span>
                    </label>
                    <input
                      type="url"
                      value={pushUrlInput}
                      onChange={(e) => setPushUrlInput(e.target.value)}
                      placeholder="Leave empty if your server uses 1 URL for both GET and POST"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-hidden focus:border-cyan-500/50 font-mono"
                    />
                    <p className="text-[11px] text-slate-500">
                      Where LeadLens pushes dispatched campaign details & message IDs (wamids).
                    </p>
                  </div>

                  {/* Auth Header Type */}
                  <div className="lg:col-span-4 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">Auth Header Name</label>
                    <select
                      value={authHeaderInput}
                      onChange={(e) => setAuthHeaderInput(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-hidden focus:border-cyan-500/50"
                    >
                      <option value="X-API-KEY">X-API-KEY (ERP / Custom)</option>
                      <option value="Authorization">Authorization (Bearer / Basic Token)</option>
                      <option value="X-Webhook-Secret">X-Webhook-Secret</option>
                      <option value="X-Secret-Key">X-Secret-Key</option>
                    </select>
                  </div>

                  {/* API Key */}
                  <div className="lg:col-span-4 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">API Key / Token (Optional)</label>
                    <input
                      type="text"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="Enter API key or Bearer token..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-slate-600 focus:outline-hidden focus:border-cyan-500/50"
                    />
                  </div>

                  {/* API Secret */}
                  <div className="lg:col-span-4 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                      <span>API Secret (Optional)</span>
                      <button
                        type="button"
                        onClick={() => setShowPollingSecret(!showPollingSecret)}
                        className="text-[10px] text-slate-400 hover:text-cyan-400"
                      >
                        {showPollingSecret ? 'Hide' : 'Reveal'}
                      </button>
                    </label>
                    <input
                      type={showPollingSecret ? 'text' : 'password'}
                      value={apiSecretInput}
                      onChange={(e) => setApiSecretInput(e.target.value)}
                      placeholder="Enter API secret if required..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-slate-600 focus:outline-hidden focus:border-cyan-500/50"
                    />
                  </div>
                </div>

                {/* Bottom Row */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pollingEnabled}
                        onChange={(e) => setPollingEnabled(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-cyan-500/40"
                      />
                      <span>Automatically poll receipts in background (~30s intervals)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowApiSpecs(!showApiSpecs)}
                      className="text-xs text-cyan-400 hover:text-cyan-300 font-medium flex items-center gap-1.5 cursor-pointer underline underline-offset-4"
                    >
                      <FileCode2 className="h-3.5 w-3.5" />
                      <span>{showApiSpecs ? 'Hide ERP Integration Specs' : 'View ERP API Payload Specs'}</span>
                      {showApiSpecs ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingPolling}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all border border-slate-700 disabled:opacity-50 cursor-pointer"
                    >
                      {savingPolling ? 'Saving...' : 'Save Polling Settings'}
                    </button>
                  </div>
                </div>

                {/* Developer Documentation & JSON Payload Drawer */}
                {showApiSpecs && (
                  <div className="mt-4 p-4 rounded-xl bg-slate-950/90 border border-cyan-500/30 text-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        <Server className="h-4 w-4 text-cyan-400" />
                        <span className="font-semibold text-white">How Your Organization Server Integrates with LeadLens</span>
                      </div>
                      <span className="text-[11px] text-slate-400">Single URL or Separate Endpoints Supported</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Step 1: POST Dispatch */}
                      <div className="space-y-2 p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[10px] text-cyan-300">POST</span>
                            Outbound Push (LeadLens → Your Server)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(JSON.stringify({
                              campaign_id: "cmp_1793899552965_nbirn",
                              template_name: "b2c_ganesh_offfers",
                              total_count: 1,
                              sent_count: 1,
                              scheduled_at: "2026-11-05 17:25:00",
                              sender_name: "admin@company.com",
                              recipients_log: [
                                {
                                  recipient_name: "John Doe",
                                  phone_number: "9876543210",
                                  status: "Sent",
                                  message_id: "wamid.HBgMOTE5Mjg..."
                                }
                              ]
                            }, null, 2), "POST Payload")}
                            className="text-[10px] text-slate-400 hover:text-cyan-400 flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" /> Copy
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Sent immediately when a broadcast starts. Store the <code className="text-cyan-300">message_id (wamid)</code> to match future delivery receipts.
                        </p>
                        <pre className="p-2.5 rounded bg-slate-950 font-mono text-[10px] text-slate-300 overflow-x-auto border border-slate-800">
{`{
  "campaign_id": "cmp_1793899552965_nbirn",
  "template_name": "b2c_ganesh_offfers",
  "total_count": 1,
  "sent_count": 1,
  "recipients_log": [
    {
      "recipient_name": "John Doe",
      "phone_number": "9876543210",
      "status": "Sent",
      "message_id": "wamid.HBgMOTE5Mjg..."
    }
  ]
}`}
                        </pre>
                      </div>

                      {/* Step 2: GET Polling */}
                      <div className="space-y-2 p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] text-emerald-300">GET</span>
                            Inbound Polling (Your Server → LeadLens)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(JSON.stringify({
                              data: [
                                {
                                  campaign_id: "cmp_1793899552965_nbirn",
                                  recipients_log: [
                                    {
                                      phone_number: "9876543210",
                                      message_id: "wamid.HBgMOTE5Mjg...",
                                      status: "Read"
                                    }
                                  ]
                                }
                              ]
                            }, null, 2), "GET Response")}
                            className="text-[10px] text-slate-400 hover:text-emerald-400 flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" /> Copy
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          LeadLens polls this periodically. Return recipient statuses as <code className="text-emerald-300">Delivered</code>, <code className="text-emerald-300">Read</code>, or <code className="text-rose-300">Failed</code>.
                        </p>
                        <pre className="p-2.5 rounded bg-slate-950 font-mono text-[10px] text-slate-300 overflow-x-auto border border-slate-800">
{`{
  "data": [
    {
      "campaign_id": "cmp_1793899552965_nbirn",
      "recipients_log": [
        {
          "phone_number": "9876543210",
          "message_id": "wamid.HBgMOTE5Mjg...",
          "status": "Read"
        }
      ]
    }
  ]
}`}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}
              </form>
            </div>
          ) : (
            <div className="mt-5 space-y-4 pt-4 border-t border-slate-800/80">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Field 1: Callback URL */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>Webhook Callback URL (Paste in Meta Developer App)</span>
                    <span className="text-[10px] text-cyan-400 font-mono">Organization: {webhookConfig?.org_code || 'Auto'}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={webhookConfig?.callback_url || 'Loading webhook endpoint...'}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-cyan-300 font-mono select-all focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(webhookConfig?.callback_url || '', 'Callback URL')}
                      className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 border border-slate-700"
                    >
                      {copiedField === 'Callback URL' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                      {copiedField === 'Callback URL' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Meta App Dashboard → WhatsApp → Configuration → Edit Webhook → Paste into <strong>Callback URL</strong>.
                  </p>
                </div>

                {/* Field 2: Verify Token */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>Webhook Verify Token (Secret handshake token)</span>
                    <button
                      type="button"
                      onClick={() => setShowVerifyToken(!showVerifyToken)}
                      className="text-[10px] text-slate-400 hover:text-cyan-400 transition-colors"
                    >
                      {showVerifyToken ? 'Hide' : 'Reveal'}
                    </button>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type={showVerifyToken ? 'text' : 'password'}
                      readOnly
                      value={webhookConfig?.verify_token || '••••••••••••••••••••••••'}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 font-mono select-all focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(webhookConfig?.verify_token || '', 'Verify Token')}
                      className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 border border-slate-700"
                    >
                      {copiedField === 'Verify Token' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                      {copiedField === 'Verify Token' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Paste into Meta's <strong>Verify Token</strong> field, click <strong>Verify and Save</strong>, then check <strong>messages</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
        {isFormOpen && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-cyan-500/30 shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-cyan-400" />
                  {editingId ? 'Edit WhatsApp Business Account' : 'Connect New WhatsApp Business Account'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Credentials are encrypted and used dynamically to communicate with Meta Graph API.
                </p>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Account Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Account Label / Name <span className="text-cyan-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Primary GBRU Store or Marketing WABA"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>

                {/* WABA ID */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>
                      WhatsApp Business Account ID (WABA ID) <span className="text-cyan-400">*</span>
                    </span>
                    <a
                      href="https://business.facebook.com/wa/manage/home"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-cyan-400 hover:underline flex items-center gap-0.5"
                    >
                      Find in Meta <ExternalLink className="h-3 w-3 inline" />
                    </a>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 745367028452487"
                    value={wabaId}
                    onChange={(e) => setWabaId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 font-mono text-sm focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>
              </div>

              {/* Access Token */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>
                    Meta System User Access Token <span className="text-cyan-400">*</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Requires <code className="text-cyan-300">whatsapp_business_messaging</code> & <code className="text-cyan-300">whatsapp_business_management</code>
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={showToken ? 'text' : 'password'}
                    required
                    placeholder="EAASKtnYeE3UBSmd1..."
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 font-mono text-xs focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Phone Number ID */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Phone Number ID <span className="text-slate-500 font-normal">(for broadcasts)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 733726233157245"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 font-mono text-sm focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>

                {/* App ID */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Meta App ID <span className="text-slate-500 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 1278416177206133"
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 font-mono text-sm focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>

                {/* API Version */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Graph API Version
                  </label>
                  <select
                    value={apiVersion}
                    onChange={(e) => setApiVersion(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-cyan-500 transition-colors"
                  >
                    <option value="v21.0">v21.0 (Recommended)</option>
                    <option value="v22.0">v22.0 (Latest)</option>
                    <option value="v20.0">v20.0</option>
                  </select>
                </div>
              </div>

              {/* Set as Active Checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-cyan-500 focus:ring-0 focus:ring-offset-0"
                />
                <label htmlFor="isDefault" className="text-xs text-slate-300 select-none cursor-pointer">
                  Set this account as the active account for template syncing & messaging
                </label>
              </div>

              {/* Test Connection Result Box */}
              {testResult && (
                <div
                  className={`p-4 rounded-xl border text-sm transition-all ${
                    testResult.success
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {testResult.success ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
                    )}
                    <div className="space-y-1.5">
                      <p className="font-medium">{testResult.message}</p>
                      {testResult.account && (
                        <div className="text-xs text-slate-300 flex flex-wrap gap-x-4 gap-y-1 mt-1">
                          <span>
                            <strong>Name:</strong> {testResult.account.name}
                          </span>
                          <span>
                            <strong>Currency:</strong> {testResult.account.currency}
                          </span>
                          {testResult.phone?.display_phone_number && (
                            <span>
                              <strong>Verified Phone:</strong> {testResult.phone.display_phone_number}
                            </span>
                          )}
                          {testResult.phone?.quality_rating && (
                            <span>
                              <strong>Quality:</strong> {testResult.phone.quality_rating}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testingConnection}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 text-xs font-semibold border border-cyan-500/20 transition-all flex items-center gap-2"
                >
                  {testingConnection ? (
                    <RefreshCcw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {testingConnection ? 'Verifying with Meta...' : 'Test Connection'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md shadow-cyan-600/30 transition-all"
                  >
                    {editingId ? 'Update Account' : 'Save & Activate'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Saved Accounts List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-cyan-400" />
                Configured Accounts ({accounts.length})
              </h3>
              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                title="Synchronize with backend database"
                className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/50 text-xs text-slate-300 hover:text-white transition-all flex items-center gap-1.5"
              >
                <RefreshCcw className={`h-3 w-3 ${isSyncing ? 'animate-spin text-cyan-400' : 'text-slate-400'}`} />
                <span>{isSyncing ? 'Syncing...' : 'Sync Cloud'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Click &quot;Set as Active&quot; on any account to immediately switch template sources.
            </p>
          </div>

          {accounts.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800 space-y-4">
              <div className="w-12 h-12 rounded-full bg-slate-800/80 text-slate-400 flex items-center justify-center mx-auto">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-200">No accounts configured yet</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  Add your Meta WhatsApp Business credentials to start fetching templates dynamically and managing broadcasts.
                </p>
              </div>
              <button
                onClick={handleOpenAddForm}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-all inline-flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Your First WABA Account
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {accounts.map((acc) => {
                const isActive = activeAccount?.id === acc.id;
                return (
                  <div
                    key={acc.id}
                    className={`p-5 rounded-2xl border transition-all relative overflow-hidden ${
                      isActive
                        ? 'bg-slate-900/90 border-cyan-500/40 shadow-lg shadow-cyan-500/5'
                        : 'bg-slate-900/40 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-white tracking-tight">{acc.name}</h4>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                              Active
                            </span>
                          )}
                        </div>
                        {acc.verifiedName && (
                          <p className="text-xs text-slate-400 mt-0.5">{acc.verifiedName}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEditAccount(acc)}
                          className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 rounded-lg transition-colors"
                          title="Edit Account"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(acc.id, acc.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
                          title="Delete Account"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-slate-400">
                        <span>WABA ID:</span>
                        <span className="font-mono text-slate-200">{acc.wabaId}</span>
                      </div>
                      {acc.phoneNumberId && (
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Phone ID:</span>
                          <span className="font-mono text-slate-200">{acc.phoneNumberId}</span>
                        </div>
                      )}
                      {acc.displayPhoneNumber && (
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Display Phone:</span>
                          <span className="font-mono text-slate-200">{acc.displayPhoneNumber}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Access Token:</span>
                        <span className="font-mono text-slate-500">••••••••••••••••</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 flex items-center justify-between gap-2">
                      {isActive ? (
                        <span className="text-xs text-cyan-400 flex items-center gap-1.5 font-medium">
                          <CheckCircle2 className="h-4 w-4" />
                          Using for all templates
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSelectActive(acc.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-600 text-slate-300 hover:text-white text-xs font-semibold transition-all"
                        >
                          Set as Active Account
                        </button>
                      )}

                      <Link
                        href="/whatsapp/templates"
                        className="text-xs text-slate-400 hover:text-cyan-400 flex items-center gap-1 transition-colors"
                      >
                        Browse Templates →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
