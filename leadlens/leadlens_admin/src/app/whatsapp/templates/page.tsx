'use client';

import React, { useEffect, useState, useRef } from 'react';
import { fetchTemplates, Template } from '@/lib/whatsappApi';
import {
  WabaAccount,
  getWabaAccounts,
  getActiveWabaAccount,
  setActiveWabaAccount,
  syncWabaAccountsFromServer,
  WABA_ACCOUNT_CHANGE_EVENT,
} from '@/lib/wabaConfig';
import { TemplateCard } from '@/components/whatsapp/TemplateCard';
import { WhatsAppPreviewModal } from '@/components/whatsapp/WhatsAppPreviewModal';
import { CreateCarouselTemplateModal } from '@/components/whatsapp/CreateCarouselTemplateModal';
import { CreateTemplateModal } from '@/components/whatsapp/CreateTemplateModal';
import { AppShell } from '@/components/AppShell/AppShell';
import {
  FileText,
  Search,
  Loader2,
  AlertCircle,
  RefreshCcw,
  Plus,
  Sparkles,
  Settings,
  Building2,
  ExternalLink,
  ChevronDown,
  Check,
} from 'lucide-react';
import Link from 'next/link';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [filteredTemplates, setFilteredTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // WABA Accounts state
  const [wabaAccounts, setWabaAccounts] = useState<WabaAccount[]>([]);
  const [activeAccount, setActiveAccount] = useState<WabaAccount | null>(null);
  
  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Dropdown open states
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const categoryRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // Modal states
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [isCreateTemplateOpen, setIsCreateTemplateOpen] = useState(false);
  const [isCreateCarouselOpen, setIsCreateCarouselOpen] = useState(false);

  const handleEdit = (tpl: Template) => {
    setEditingTemplate(tpl);
    if (tpl.components.some((c) => c.type === 'CAROUSEL')) {
      setIsCreateCarouselOpen(true);
    } else {
      setIsCreateTemplateOpen(true);
    }
  };

  const refreshWabaAccounts = () => {
    const list = getWabaAccounts();
    setWabaAccounts(list);
    setActiveAccount(getActiveWabaAccount());
  };

  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTemplates();
      setTemplates(data);
      setFilteredTemplates(data);
    } catch (err: any) {
      setError(err.message || 'Failed to retrieve message templates from Meta Graph API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshWabaAccounts();
    loadTemplates();

    syncWabaAccountsFromServer().then((accs) => {
      refreshWabaAccounts();
      if (accs.length > 0) {
        loadTemplates();
      }
    });

    const handleAccountChange = () => {
      refreshWabaAccounts();
      loadTemplates();
    };

    window.addEventListener(WABA_ACCOUNT_CHANGE_EVENT, handleAccountChange);
    return () => {
      window.removeEventListener(WABA_ACCOUNT_CHANGE_EVENT, handleAccountChange);
    };
  }, []);

  // Filter templates list on change of queries or filter parameters
  useEffect(() => {
    let result = templates;

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      );
    }

    if (selectedCategory !== 'ALL') {
      result = result.filter((t) => t.category === selectedCategory);
    }

    if (selectedStatus !== 'ALL') {
      result = result.filter((t) => t.status === selectedStatus);
    }

    setFilteredTemplates(result);
  }, [searchQuery, selectedCategory, selectedStatus, templates]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (categoryRef.current && !categoryRef.current.contains(t)) setCategoryOpen(false);
      if (statusRef.current && !statusRef.current.contains(t)) setStatusOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Extract unique categories for filter list
  const categories = ['ALL', ...Array.from(new Set(templates.map((t) => t.category)))];
  const statuses = ['ALL', 'APPROVED', 'PENDING', 'REJECTED'];

  return (
    <AppShell
      title="WhatsApp Templates"
      subtitle="Browse, preview, edit, and create WhatsApp templates synchronized with your Meta WABA account."
    >
      <div className="space-y-6">
        {/* Top Control Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <FileText className="h-5 w-5 text-cyan-400" />
              Verified WhatsApp Templates
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {templates.length} templates configured on Meta Graph API
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => {
                setEditingTemplate(null);
                setIsCreateTemplateOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-blue-500/20"
            >
              <Plus className="h-4 w-4" />
              Create Template
            </button>

            <button
              onClick={() => setIsCreateCarouselOpen(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold rounded-xl text-xs transition-all border border-cyan-500/30 hover:border-cyan-500/60"
            >
              <Sparkles className="h-4 w-4 text-cyan-400" />
              Carousel Template
            </button>

            <button
              onClick={loadTemplates}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-slate-300 font-semibold border border-slate-800 rounded-xl hover:bg-slate-800 hover:text-white text-xs transition-all"
            >
              <RefreshCcw className="h-3.5 w-3.5 text-slate-400" />
              Sync Meta
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
          {/* Search */}
          <div className="relative max-w-sm w-full">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              placeholder="Search templates by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-950/70 border border-slate-800 rounded-xl text-xs focus:outline-hidden focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 text-white placeholder-slate-500"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Category Dropdown */}
            <div className="relative" ref={categoryRef}>
              <button
                type="button"
                onClick={() => { setCategoryOpen(!categoryOpen); setStatusOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  selectedCategory !== 'ALL'
                    ? 'bg-[#11203B] text-blue-300 border-blue-500/40'
                    : 'bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]'
                }`}
              >
                <span className="truncate max-w-[120px]">
                  {selectedCategory === 'ALL' ? 'All Categories' : selectedCategory.replace(/_/g, ' ')}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${categoryOpen ? 'rotate-180' : ''}`} />
              </button>
              {categoryOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-48 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="max-h-56 overflow-y-auto space-y-0.5">
                    {categories.map((c) => {
                      const isSelected = selectedCategory === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => { setSelectedCategory(c); setCategoryOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                            isSelected ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-[#121E36]'
                          }`}
                        >
                          <span>{c === 'ALL' ? 'All Categories' : c.replace(/_/g, ' ')}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Status Dropdown */}
            <div className="relative" ref={statusRef}>
              <button
                type="button"
                onClick={() => { setStatusOpen(!statusOpen); setCategoryOpen(false); }}
                className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  selectedStatus !== 'ALL'
                    ? 'bg-[#11203B] text-blue-300 border-blue-500/40'
                    : 'bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]'
                }`}
              >
                <span className="truncate max-w-[100px]">
                  {selectedStatus === 'ALL' ? 'All Statuses' : selectedStatus}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${statusOpen ? 'rotate-180' : ''}`} />
              </button>
              {statusOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-40 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="space-y-0.5">
                    {statuses.map((s) => {
                      const isSelected = selectedStatus === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => { setSelectedStatus(s); setStatusOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                            isSelected ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-[#121E36]'
                          }`}
                        >
                          <span>{s === 'ALL' ? 'All Statuses' : s}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Account Selector Bar */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Active Account:</span>
                <span className="text-xs font-bold text-white">
                  {activeAccount ? activeAccount.name : 'Default Environment Account'}
                </span>
                {activeAccount?.wabaId && (
                  <span className="font-mono text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                    ID: {activeAccount.wabaId}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Templates are fetched dynamically from this Meta WhatsApp Business Account.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {wabaAccounts.length > 1 && (
              <select
                value={activeAccount?.id || ''}
                onChange={(e) => setActiveWabaAccount(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-hidden focus:border-cyan-500"
              >
                {wabaAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.wabaId.slice(-4)})
                  </option>
                ))}
              </select>
            )}

            <Link
              href="/whatsapp/config"
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 text-xs font-semibold border border-cyan-500/20 transition-all flex items-center gap-1.5 shrink-0"
            >
              <Settings className="h-3.5 w-3.5" />
              Manage Accounts
            </Link>
          </div>
        </div>

        {/* Content Section: Loading, Error, or Grid */}
        {loading ? (
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-16 flex flex-col items-center justify-center gap-3 backdrop-blur-md">
            <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
            <p className="text-xs text-slate-400 font-medium">Fetching verified templates from Meta Graph API...</p>
          </div>
        ) : error ? (
          <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-6 flex items-start gap-4 text-rose-300">
            <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-white mb-1">Failed to Load Templates</h4>
              <p className="text-xs text-rose-300/90 leading-relaxed mb-3">{error}</p>
              <div className="flex items-center gap-3">
                <button
                  onClick={loadTemplates}
                  className="px-3.5 py-1.5 bg-rose-900/50 hover:bg-rose-900/80 border border-rose-500/40 rounded-xl text-xs font-semibold text-rose-100 transition-colors"
                >
                  Try Again
                </button>
                <Link
                  href="/whatsapp/config"
                  className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Configure WABA Account
                </Link>
              </div>
            </div>
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-16 text-center backdrop-blur-md">
            <div className="w-12 h-12 bg-slate-800/80 rounded-2xl flex items-center justify-center mx-auto mb-3 text-slate-400 border border-slate-700/60">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">No templates found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mb-5">
              No WhatsApp templates match your current filter criteria or search query.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setSelectedStatus('ALL');
              }}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onPreview={(tpl) => setPreviewTemplate(tpl)}
                onEdit={handleEdit}
                onDeleted={loadTemplates}
              />
            ))}
          </div>
        )}
      </div>

      {/* WhatsApp Preview Modal */}
      {previewTemplate && (
        <WhatsAppPreviewModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
        />
      )}

      {/* Standard Template Modal */}
      <CreateTemplateModal
        isOpen={isCreateTemplateOpen}
        onClose={() => {
          setIsCreateTemplateOpen(false);
          setEditingTemplate(null);
        }}
        onSuccess={() => {
          setIsCreateTemplateOpen(false);
          setEditingTemplate(null);
          loadTemplates();
        }}
        onOpenCarousel={() => {
          setIsCreateTemplateOpen(false);
          setIsCreateCarouselOpen(true);
        }}
        editTemplateData={editingTemplate || undefined}
        templates={templates}
      />

      {/* Carousel Template Modal */}
      <CreateCarouselTemplateModal
        isOpen={isCreateCarouselOpen}
        onClose={() => {
          setIsCreateCarouselOpen(false);
          setEditingTemplate(null);
        }}
        onSuccess={() => {
          setIsCreateCarouselOpen(false);
          setEditingTemplate(null);
          loadTemplates();
        }}
        editTemplateData={editingTemplate || undefined}
        templates={templates}
      />
    </AppShell>
  );
}
