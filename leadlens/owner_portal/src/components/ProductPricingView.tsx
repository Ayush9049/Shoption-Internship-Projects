'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Layers,
  FileEdit,
  Archive,
  Users,
  Plus,
  Phone,
  BarChart3,
  Check,
  Edit3,
  MoreVertical,
  X,
  Star,
  ArrowLeft,
  ArrowRight,
  PhoneCall,
  ArrowLeftRight,
  Disc,
  FileText,
  Sparkles,
  TrendingUp,
  Tag,
  Upload,
  MessageSquare,
  Mic,
  LayoutGrid,
  Box,
  Megaphone,
  Filter,
  ShieldCheck,
  Target,
  Image as ImageIcon,
  CheckCircle2,
  Trash2,
} from 'lucide-react';

export interface PlanItem {
  id: string;
  name: string;
  iconType: string;
  imageUrl?: string;
  isPopular?: boolean;
  status: 'Published' | 'Draft' | 'Archived';
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  savingsPercentage: number;
  features: string[];
  moreFeaturesCount: number;
  allFeaturesList?: string[];
  gst_rate_id?: number;
}

export interface PlanVersion {
  id: string;
  plan: string;
  version: string;
  updatedOn: string;
  changes: string;
  effectiveFrom: string;
  status: string;
}

interface FeatureOption {
  id: string;
  label: string;
  icon: React.ElementType;
}

const AVAILABLE_FEATURES: FeatureOption[] = [
  { id: 'auto_dialer', label: 'Auto & Manual Dialer', icon: PhoneCall },
  { id: 'inbound_outbound', label: 'Inbound & Outbound Calling', icon: ArrowLeftRight },
  { id: 'call_recording', label: 'Call Recording & Playback', icon: Disc },
  { id: 'call_disposition', label: 'Call Disposition & Notes', icon: FileText },
  { id: 'lead_management', label: 'Lead Management', icon: Users },
  { id: 'call_analytics', label: 'Call Analytics & Insights', icon: BarChart3 },
  { id: 'ai_sentiment', label: 'AI Sentiment Analysis', icon: Sparkles },
  { id: 'call_summaries', label: 'Call Summaries', icon: FileText },
  { id: 'team_campaign', label: 'Team & Campaign Performance', icon: TrendingUp },
];

const INITIAL_PLANS: PlanItem[] = [
  {
    id: 'connect',
    name: 'Connect',
    iconType: 'phone',
    status: 'Published',
    description: 'Outbound & inbound calling with a powerful dialer.',
    monthlyPrice: 499,
    yearlyPrice: 4990,
    savingsPercentage: 17,
    features: [
      'Auto & Manual Dialer',
      'Inbound & Outbound Calling',
      'Call Recording & Playback',
      'Call Disposition & Notes',
    ],
    moreFeaturesCount: 2,
    allFeaturesList: [
      'Auto & Manual Dialer',
      'Inbound & Outbound Calling',
      'Call Recording & Playback',
      'Call Disposition & Notes',
      'Basic contact management',
      'Standard call history export',
    ],
  },
  {
    id: 'insight',
    name: 'Insight',
    iconType: 'chart',
    isPopular: true,
    status: 'Published',
    description: 'Call analytics, reporting and team performance insights.',
    monthlyPrice: 799,
    yearlyPrice: 7990,
    savingsPercentage: 17,
    features: [
      'Everything in Connect',
      'Call analytics & insights',
      'Team & campaign performance',
      'Custom reports & exports',
    ],
    moreFeaturesCount: 3,
    allFeaturesList: [
      'Everything in Connect',
      'Call analytics & insights',
      'Team & campaign performance',
      'Custom reports & exports',
      'Live agent monitoring',
      'Scheduled automated reports',
      'Custom dashboard widgets',
    ],
  },
  {
    id: 'intelligence',
    name: 'Intelligence',
    iconType: 'ai',
    status: 'Published',
    description: 'AI-powered call intelligence, sentiment analysis and advanced',
    monthlyPrice: 1299,
    yearlyPrice: 12990,
    savingsPercentage: 17,
    features: [
      'Everything in Insight',
      'AI sentiment analysis',
      'Call summaries & key highlights',
      'Conversation intelligence',
    ],
    moreFeaturesCount: 4,
    allFeaturesList: [
      'Everything in Insight',
      'AI sentiment analysis',
      'Call summaries & key highlights',
      'Conversation intelligence',
      'Automated objection detection',
      'Speech-to-text transcriptions',
      'Keyword trigger notifications',
      'Dedicated compliance audit trail',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    iconType: 'mic',
    status: 'Draft',
    description: 'Basic single-agent calling dialer for testing and trial campaigns.',
    monthlyPrice: 299,
    yearlyPrice: 2990,
    savingsPercentage: 17,
    features: [
      'Manual Web Dialer',
      'Basic Call Logging',
      'Standard Audio Quality',
      'CSV Call Reports',
    ],
    moreFeaturesCount: 1,
    allFeaturesList: [
      'Manual Web Dialer',
      'Basic Call Logging',
      'Standard Audio Quality',
      'CSV Call Reports',
      'Email Support',
    ],
  },
  {
    id: 'omnichannel',
    name: 'OmniChannel AI',
    iconType: 'message',
    status: 'Draft',
    description: 'Unified calling, WhatsApp automation and AI conversation intelligence.',
    monthlyPrice: 1999,
    yearlyPrice: 19990,
    savingsPercentage: 17,
    features: [
      'Everything in Intelligence',
      'WhatsApp Business API',
      'Broadcast Campaigns',
      'Smart Routing Queue',
    ],
    moreFeaturesCount: 3,
    allFeaturesList: [
      'Everything in Intelligence',
      'WhatsApp Business API',
      'Broadcast Campaigns',
      'Smart Routing Queue',
      'Custom Webhooks',
      'CRM 2-way Sync',
      'Multi-agent Inbox',
    ],
  },
  {
    id: 'legacy-standard',
    name: 'Standard Legacy',
    iconType: 'box',
    status: 'Archived',
    description: 'Old generation standard plan. Deprecated for new signups.',
    monthlyPrice: 399,
    yearlyPrice: 3990,
    savingsPercentage: 17,
    features: [
      'Basic Dialer',
      'Call Recording',
      'CSV Contact Upload',
      'Daily Reports',
    ],
    moreFeaturesCount: 0,
    allFeaturesList: [
      'Basic Dialer',
      'Call Recording',
      'CSV Contact Upload',
      'Daily Reports',
    ],
  },
];

const PLAN_VERSIONS: PlanVersion[] = [
  {
    id: 'v1',
    plan: 'Connect',
    version: 'v2.1',
    updatedOn: '10 Nov 2026, 03:24 PM',
    changes: 'Price update, Added 1 feature',
    effectiveFrom: '16 Nov 2026',
    status: 'Published',
  },
  {
    id: 'v2',
    plan: 'Insight',
    version: 'v2.0',
    updatedOn: '05 Nov 2026, 11:10 AM',
    changes: 'Updated feature limits',
    effectiveFrom: '05 Nov 2026',
    status: 'Published',
  },
  {
    id: 'v3',
    plan: 'Intelligence',
    version: 'v1.2',
    updatedOn: '28 Oct 2026, 04:32 PM',
    changes: 'Added AI call summary, Revised pricing',
    effectiveFrom: '01 Nov 2026',
    status: 'Published',
  },
];

export interface IconOption {
  id: string;
  label: string;
  icon: React.ElementType;
}

export const ICON_LIBRARY: IconOption[] = [
  { id: 'phone', label: 'Phone Dialer', icon: Phone },
  { id: 'chart', label: 'Analytics Chart', icon: BarChart3 },
  { id: 'message', label: 'WhatsApp / Chat', icon: MessageSquare },
  { id: 'mic', label: 'Voice & Calls', icon: Mic },
  { id: 'layout', label: 'Dashboard & Grid', icon: LayoutGrid },
  { id: 'box', label: 'Package & Addon', icon: Box },
  { id: 'megaphone', label: 'Campaigns & Broadcast', icon: Megaphone },
  { id: 'filter', label: 'Leads & Filters', icon: Filter },
  { id: 'shield', label: 'Security & Compliance', icon: ShieldCheck },
  { id: 'target', label: 'Performance & Goals', icon: Target },
];

const renderPlanLogo = (
  iconType: string,
  sizeClass = 'w-11 h-11 rounded-2xl',
  imageUrl?: string
) => {
  const effectiveUrl =
    imageUrl ||
    (iconType && (iconType.startsWith('http') || iconType.startsWith('data:'))
      ? iconType
      : undefined);

  if (effectiveUrl) {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center shrink-0 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-md relative`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={effectiveUrl} alt="Plan logo" className="w-full h-full object-cover" />
      </div>
    );
  }
  if (iconType === 'chart' || iconType === 'chart-bar') {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center shrink-0 bg-[#059669] shadow-md shadow-[#059669]/25 text-white`}
      >
        <BarChart3 className="w-5 h-5 text-white stroke-[2.2]" />
      </div>
    );
  }
  if (iconType === 'ai' || iconType === 'zap') {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center shrink-0 bg-[#9333EA] shadow-md shadow-[#9333EA]/25 text-white`}
      >
        <Star className="w-5 h-5 text-white fill-white" />
      </div>
    );
  }
  if (iconType === 'message' || iconType === 'message-circle') {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center shrink-0 bg-[#0D9488] shadow-md shadow-[#0D9488]/25 text-white`}
      >
        <MessageSquare className="w-5 h-5 text-white stroke-[2.2]" />
      </div>
    );
  }
  const matched = ICON_LIBRARY.find((item) => item.id === iconType);
  const IconComp = matched ? matched.icon : Phone;
  return (
    <div
      className={`${sizeClass} flex items-center justify-center shrink-0 bg-[#1D68F2] shadow-md shadow-[#1D68F2]/30 text-white`}
    >
      <IconComp className="w-5 h-5 text-white stroke-[2.2]" />
    </div>
  );
};

interface ProductPricingViewProps {
  subTab?: 'product_pricing' | 'features_modules' | 'pricing_billing' | 'addons';
}

export const ProductPricingView: React.FC<ProductPricingViewProps> = ({
  subTab = 'product_pricing',
}) => {
  const [plans, setPlans] = useState<PlanItem[]>(INITIAL_PLANS);
  const [activeFilterTab, setActiveFilterTab] = useState<'all' | 'drafts' | 'archived'>('all');
  const [activeTableTab, setActiveTableTab] = useState<'versions' | 'history'>('versions');

  // Dynamic Features & Icon Library fetched from backend
  const [availableFeatures, setAvailableFeatures] = useState<FeatureOption[]>(AVAILABLE_FEATURES);
  const [iconLibrary, setIconLibrary] = useState<IconOption[]>(ICON_LIBRARY);
  const [isLoadingPlans, setIsLoadingPlans] = useState<boolean>(false);
  const [isUploadingIcon, setIsUploadingIcon] = useState<boolean>(false);
  const [isSavingPlan, setIsSavingPlan] = useState<boolean>(false);

  // Page mode: List vs Create/Edit Plan
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  // Form state matching the exact screenshot
  const [formName, setFormName] = useState('Connect');
  const [formTag, setFormTag] = useState('');
  const [formIconType, setFormIconType] = useState<string>('phone');
  const [formImageUrl, setFormImageUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formDescription, setFormDescription] = useState(
    'Outbound & inbound calling with a powerful dialer.'
  );
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<string[]>([
    'auto_dialer',
    'inbound_outbound',
    'call_recording',
    'call_disposition',
  ]);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [monthlyPrice, setMonthlyPrice] = useState<number>(499);
  const [yearlyPrice, setYearlyPrice] = useState<number>(4990);
  const [planStatus, setPlanStatus] = useState<'Published' | 'Draft' | 'Archived'>('Published');
  const [planSavedToast, setPlanSavedToast] = useState<string | null>(null);
  const [gstRates, setGstRates] = useState<any[]>([
    { id: 1, title: 'Non-GST', gst_treatment: 'Non-GST', company: 'LeadLens', value: 0.0, is_enabled: true },
    { id: 2, title: 'Exempted', gst_treatment: 'Exempted', company: 'LeadLens', value: 0.0, is_enabled: true },
    { id: 3, title: 'Nil-Rated', gst_treatment: 'Nil-Rated', company: 'LeadLens', value: 0.0, is_enabled: true },
    { id: 4, title: 'GST 5%', gst_treatment: 'Taxable', company: 'LeadLens', value: 5.0, is_enabled: true },
    { id: 5, title: 'GST 12%', gst_treatment: 'Taxable', company: 'LeadLens', value: 12.0, is_enabled: true },
    { id: 6, title: 'GST 18%', gst_treatment: 'Taxable', company: 'LeadLens', value: 18.0, is_enabled: true },
    { id: 7, title: 'GST 28%', gst_treatment: 'Taxable', company: 'LeadLens', value: 28.0, is_enabled: true },
  ]);
  const [selectedGstRateId, setSelectedGstRateId] = useState<number>(6);

  // Modals for Plan list
  const [usageModalPlan, setUsageModalPlan] = useState<PlanItem | null>(null);
  const [expandedFeaturesPlan, setExpandedFeaturesPlan] = useState<PlanItem | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<PlanVersion | null>(null);

  // 3-dots dropdown state & outside click handler
  const [openDropdownPlanId, setOpenDropdownPlanId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Helper to map backend plan format to PlanItem
  const mapBackendPlanToPlanItem = useCallback((bp: any): PlanItem => {
    const isImage = bp.icon && (bp.icon.startsWith('http') || bp.icon.startsWith('data:'));
    const rawStatus = (bp.status || 'published').toLowerCase();
    const status: 'Published' | 'Draft' | 'Archived' =
      rawStatus === 'draft' ? 'Draft' : rawStatus === 'archived' ? 'Archived' : 'Published';

    let featureLabels: string[] = [];
    if (Array.isArray(bp.feature_details) && bp.feature_details.length > 0) {
      featureLabels = bp.feature_details.map((f: any) => f.description || f.key);
    } else if (Array.isArray(bp.features) && bp.features.length > 0) {
      featureLabels = bp.features.map((f: any) => {
        const match = availableFeatures.find((af) => af.id === f || af.id === f.replace(/_/g, ' '));
        return match ? match.label : f.replace(/_/g, ' ');
      });
    }

    const mPrice = Number(bp.monthly_price ?? bp.pricing?.monthly ?? 0);
    const yPrice = Number(bp.yearly_price ?? bp.pricing?.yearly ?? 0);
    const savings = bp.yearly_savings_percent ?? (mPrice > 0 ? Math.round((1 - yPrice / (mPrice * 12)) * 100) : 17);

    return {
      id: String(bp.id),
      name: bp.name,
      iconType: isImage ? 'phone' : (bp.icon || 'phone'),
      imageUrl: isImage ? bp.icon : undefined,
      isPopular: Boolean(bp.tag && bp.tag.toLowerCase().includes('popular')),
      status,
      description: bp.short_description || bp.description || '',
      monthlyPrice: mPrice,
      yearlyPrice: yPrice,
      savingsPercentage: savings > 0 ? savings : 17,
      features: featureLabels.slice(0, 4),
      moreFeaturesCount: Math.max(0, featureLabels.length - 4),
      allFeaturesList: featureLabels.length > 0 ? featureLabels : undefined,
      gst_rate_id: bp.gst_rate_id ?? bp.gst_rate?.id ?? 6,
    };
  }, [availableFeatures]);

  // Fetch plans from backend
  const fetchPlans = useCallback(async (statusFilter = activeFilterTab) => {
    setIsLoadingPlans(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/owner/plans?status=${statusFilter}`, { headers });
      if (res.ok) {
        const json = await res.json();
        const rawList = Array.isArray(json.data) ? json.data : json;
        if (Array.isArray(rawList) && rawList.length > 0) {
          setPlans(rawList.map(mapBackendPlanToPlanItem));
        }
      }
    } catch (_err) {
      // Keep existing plans on network failure
    } finally {
      setIsLoadingPlans(false);
    }
  }, [activeFilterTab, mapBackendPlanToPlanItem]);

  // Sync plans when filter tab changes
  useEffect(() => {
    fetchPlans(activeFilterTab);
  }, [activeFilterTab, fetchPlans]);

  // Fetch Features and Icon Library catalog from backend on mount
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        // 1. Fetch Features
        const featRes = await fetch('/api/owner/features', { headers });
        if (featRes.ok) {
          const featJson = await featRes.json();
          const rawFeats = Array.isArray(featJson.data) ? featJson.data : featJson;
          if (Array.isArray(rawFeats) && rawFeats.length > 0) {
            const mapped: FeatureOption[] = rawFeats.map((f: any) => {
              const existing = AVAILABLE_FEATURES.find((af) => af.id === (f.key || f.id));
              return {
                id: f.key || f.id,
                label: f.description || f.label || f.key,
                icon: existing?.icon || Check,
              };
            });
            setAvailableFeatures(mapped);
          }
        }

        // 2. Fetch Icon Library
        const iconRes = await fetch('/api/owner/plans/icon-library', { headers });
        if (iconRes.ok) {
          const iconJson = await iconRes.json();
          const rawIcons = Array.isArray(iconJson.data) ? iconJson.data : iconJson;
          if (Array.isArray(rawIcons) && rawIcons.length > 0) {
            const mappedIcons: IconOption[] = rawIcons.map((ic: any) => {
              const existing = ICON_LIBRARY.find((item) => item.id === (ic.key || ic.id));
              return {
                id: ic.key || ic.id,
                label: ic.label || ic.key,
                icon: existing?.icon || Phone,
              };
            });
            setIconLibrary(mappedIcons);
          }
        }

        // 3. Fetch GST Rates catalog
        const gstRes = await fetch('/api/owner/gst-rates', { headers });
        if (gstRes.ok) {
          const gstJson = await gstRes.json();
          const rawGst = Array.isArray(gstJson.data) ? gstJson.data : gstJson;
          if (Array.isArray(rawGst) && rawGst.length > 0) {
            setGstRates(rawGst);
          }
        }
      } catch (_err) {
        // Fallbacks already in place
      }
    };

    fetchMetadata();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdownPlanId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdownPlanId(null);
      }
    };
    if (openDropdownPlanId) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdownPlanId]);

  // Handler to update plan visibility directly from 3-dots menu
  const handleChangePlanVisibility = async (
    planId: string,
    newStatus: 'Published' | 'Draft' | 'Archived'
  ) => {
    setPlans((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, status: newStatus } : p))
    );
    setOpenDropdownPlanId(null);
    const targetPlan = plans.find((p) => p.id === planId);
    const planName = targetPlan?.name || 'Plan';
    setPlanSavedToast(`${planName} visibility changed to ${newStatus}`);
    setTimeout(() => setPlanSavedToast(null), 3500);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/owner/plans/${encodeURIComponent(planId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ status: newStatus.toLowerCase() }),
      });
    } catch (_err) {
      // Local state already updated
    }
  };

  // Handler to toggle "Most Popular" badge
  const handleToggleMostPopular = async (planId: string) => {
    const targetPlan = plans.find((p) => p.id === planId);
    const isNowPopular = !targetPlan?.isPopular;

    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId ? { ...p, isPopular: isNowPopular } : p
      )
    );
    setOpenDropdownPlanId(null);
    setPlanSavedToast(
      `${targetPlan?.name || 'Plan'} ${
        isNowPopular ? 'marked as Most Popular' : 'removed from Most Popular'
      }`
    );
    setTimeout(() => setPlanSavedToast(null), 3000);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/owner/plans/${encodeURIComponent(planId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ tag: isNowPopular ? 'Most Popular' : '' }),
      });
    } catch (_err) {
      // Local state already updated
    }
  };

  // Delete plan state & handler
  const [planToDelete, setPlanToDelete] = useState<PlanItem | null>(null);

  const handleConfirmDelete = async () => {
    if (!planToDelete) return;
    const planId = planToDelete.id;
    const planName = planToDelete.name;

    setPlans((prev) => prev.filter((p) => p.id !== planId));
    if (editingPlanId === planId) {
      setIsCreatingPlan(false);
      setEditingPlanId(null);
    }
    setPlanToDelete(null);
    setOpenDropdownPlanId(null);
    setPlanSavedToast(`${planName} has been deleted successfully`);
    setTimeout(() => setPlanSavedToast(null), 3500);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`/api/owner/plans/${encodeURIComponent(planId)}?hard_delete=false`, {
        method: 'DELETE',
        headers,
      });
    } catch (_err) {
      // Local state already updated
    }
  };

  const renderDeleteModal = () => {
    if (!planToDelete) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
        <div className="bg-[#0A101D] border border-rose-900/40 rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl space-y-5 animate-scaleUp text-left">
          <div className="flex items-start space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-rose-950/60 border border-rose-800/50 flex items-center justify-center text-rose-400 shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-bold text-white">
                Delete &ldquo;{planToDelete.name}&rdquo;?
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Are you sure you want to permanently delete this plan? This action cannot be undone and will remove it from all pricing listings.
              </p>
            </div>
          </div>

          <div className="bg-[#070D18] border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            {renderPlanLogo(planToDelete.iconType, 'w-10 h-10 rounded-xl', planToDelete.imageUrl)}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">{planToDelete.name}</div>
              <div className="text-[11px] text-slate-400">
                ₹{planToDelete.monthlyPrice.toLocaleString('en-IN')}/mo • Status: {planToDelete.status}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3 pt-2">
            <button
              type="button"
              onClick={() => setPlanToDelete(null)}
              className="flex-1 py-2.5 bg-[#0B1322] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl text-xs font-semibold transition-all cursor-pointer text-center"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-rose-600/30 flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Plan</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Keep Features & Modules, Pricing & Billing, and Add-ons pages completely blank as requested
  if (
    subTab === 'features_modules' ||
    subTab === 'pricing_billing' ||
    subTab === 'addons'
  ) {
    return <div className="min-h-[500px] w-full" />;
  }

  // Toggle single feature checkbox
  const handleToggleFeature = (id: string) => {
    setSelectedFeatureIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Toggle select all features
  const isAllSelected = selectedFeatureIds.length === availableFeatures.length;
  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedFeatureIds([]);
    } else {
      setSelectedFeatureIds(availableFeatures.map((f) => f.id));
    }
  };

  // Image upload handler (connects to Azure Blob Storage upload route)
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, SVG, WebP).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Image file size must be less than 2MB.');
      return;
    }

    setIsUploadingIcon(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const formData = new FormData();
      formData.append('file', file);

      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/owner/plans/upload-icon', {
        method: 'POST',
        headers,
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.icon_url) {
          setFormImageUrl(data.icon_url);
          setPlanSavedToast(data.is_cloud ? 'Icon uploaded to Azure Blob Storage' : 'Icon loaded for preview');
          setTimeout(() => setPlanSavedToast(null), 3000);
          return;
        }
      }
      throw new Error('Upload failed');
    } catch (_err) {
      // Local fallback via FileReader
      const reader = new FileReader();
      reader.onload = () => {
        setFormImageUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsUploadingIcon(false);
    }
  };

  const handleRemoveImage = () => {
    setFormImageUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Open Create page
  const handleOpenCreatePage = () => {
    setEditingPlanId(null);
    setFormName('Connect');
    setFormTag('');
    setFormIconType('phone');
    setFormImageUrl(null);
    setFormDescription('Outbound & inbound calling with a powerful dialer.');
    setSelectedFeatureIds([
      'auto_dialer',
      'inbound_outbound',
      'call_recording',
      'call_disposition',
    ]);
    setBillingCycle('monthly');
    setMonthlyPrice(499);
    setYearlyPrice(4990);
    setSelectedGstRateId(6);
    setPlanStatus('Published');
    setIsCreatingPlan(true);
  };

  // Open Edit page pre-filling the selected plan
  const handleOpenEditPage = (plan: PlanItem) => {
    setEditingPlanId(plan.id);
    setFormName(plan.name);
    setFormTag(plan.isPopular ? 'Most Popular' : '');
    setFormIconType(plan.iconType);
    setFormImageUrl(plan.imageUrl || null);
    setFormDescription(plan.description);

    // Map feature labels to IDs
    const matchedIds = availableFeatures.filter((af) =>
      plan.features.some(
        (pf) => pf.toLowerCase().includes(af.label.toLowerCase()) || af.label.toLowerCase().includes(pf.toLowerCase())
      )
    ).map((af) => af.id);

    setSelectedFeatureIds(
      matchedIds.length ? matchedIds : ['auto_dialer', 'inbound_outbound', 'call_recording', 'call_disposition']
    );
    setMonthlyPrice(plan.monthlyPrice);
    setYearlyPrice(plan.yearlyPrice);
    setSelectedGstRateId(plan.gst_rate_id ?? 6);
    setPlanStatus(plan.status);
    setIsCreatingPlan(true);
  };

  // Save / Publish plan (POST /owner/plans or PUT /owner/plans/{id})
  const handlePublishPlan = async () => {
    setIsSavingPlan(true);
    const featureLabels = selectedFeatureIds.map(
      (id) => availableFeatures.find((f) => f.id === id)?.label || id
    );

    const payload = {
      name: formName || 'New Plan',
      tag: formTag || (formTag.toLowerCase().includes('popular') ? 'Most Popular' : ''),
      short_description: formDescription || 'Custom subscription tier.',
      icon: formImageUrl || formIconType || 'phone',
      status: planStatus.toLowerCase(),
      display_order: 1,
      currency: 'INR',
      monthly_price: Number(monthlyPrice),
      yearly_price: Number(yearlyPrice),
      gst_rate_id: selectedGstRateId,
      features: selectedFeatureIds,
    };

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      if (editingPlanId) {
        await fetch(`/api/owner/plans/${encodeURIComponent(editingPlanId)}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload),
        });
        setPlanSavedToast(`Plan "${formName}" updated successfully`);
      } else {
        await fetch('/api/owner/plans', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        setPlanSavedToast(`Plan "${formName}" published successfully`);
      }
    } catch (_err) {
      // Local optimistic update if offline
      if (editingPlanId) {
        setPlans((prev) =>
          prev.map((p) =>
            p.id === editingPlanId
              ? {
                  ...p,
                  name: formName,
                  iconType: formIconType,
                  imageUrl: formImageUrl || undefined,
                  isPopular: formTag.toLowerCase().includes('popular'),
                  description: formDescription,
                  monthlyPrice,
                  yearlyPrice,
                  status: planStatus,
                  features: featureLabels.slice(0, 4),
                  moreFeaturesCount: Math.max(0, featureLabels.length - 4),
                  allFeaturesList: featureLabels,
                }
              : p
          )
        );
      } else {
        const newPlan: PlanItem = {
          id: `plan_${Date.now()}`,
          name: formName || 'New Plan',
          iconType: formIconType,
          imageUrl: formImageUrl || undefined,
          isPopular: formTag.toLowerCase().includes('popular'),
          description: formDescription || 'Custom subscription tier.',
          monthlyPrice,
          yearlyPrice,
          savingsPercentage: 17,
          status: planStatus,
          features: featureLabels.slice(0, 4),
          moreFeaturesCount: Math.max(0, featureLabels.length - 4),
          allFeaturesList: featureLabels,
        };
        setPlans((prev) => [newPlan, ...prev]);
      }
    } finally {
      setIsSavingPlan(false);
      setIsCreatingPlan(false);
      setTimeout(() => setPlanSavedToast(null), 3500);
      fetchPlans(activeFilterTab);
    }
  };

  // Quick save from Pricing & Limits card
  const handleSavePlanQuick = async () => {
    setIsSavingPlan(true);
    const featureLabels = selectedFeatureIds.map(
      (id) => availableFeatures.find((f) => f.id === id)?.label || id
    );

    const payload = {
      name: formName || 'New Plan',
      tag: formTag || (formTag.toLowerCase().includes('popular') ? 'Most Popular' : ''),
      short_description: formDescription || 'Custom subscription tier.',
      icon: formImageUrl || formIconType || 'phone',
      status: planStatus.toLowerCase(),
      display_order: 1,
      currency: 'INR',
      monthly_price: Number(monthlyPrice),
      yearly_price: Number(yearlyPrice),
      gst_rate_id: selectedGstRateId,
      features: selectedFeatureIds,
    };

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('leadlens_access_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      if (editingPlanId) {
        await fetch(`/api/owner/plans/${encodeURIComponent(editingPlanId)}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload),
        });
      } else {
        const res = await fetch('/api/owner/plans', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const json = await res.json();
          if (json.data?.id) {
            setEditingPlanId(String(json.data.id));
          }
        }
      }
      setPlanSavedToast('Plan pricing and details saved successfully');
    } catch (_err) {
      setPlanSavedToast('Plan pricing and details saved (offline)');
    } finally {
      setIsSavingPlan(false);
      setTimeout(() => setPlanSavedToast(null), 3000);
      fetchPlans(activeFilterTab);
    }
  };

  // =========================================================================
  // VIEW 1: CREATE / EDIT PLAN FULL PAGE MATCHING SCREENSHOT EXACTLY
  // =========================================================================
  if (isCreatingPlan) {
    // Derive selected feature labels for preview
    const previewFeatureLabels = selectedFeatureIds.map(
      (id) => availableFeatures.find((f) => f.id === id)?.label || id
    );
    const visiblePreviewFeatures = previewFeatureLabels.slice(0, 4);
    const hiddenPreviewCount = Math.max(0, previewFeatureLabels.length - 4);

    return (
      <div className="space-y-6 animate-fadeIn pb-12 select-none relative">
        {/* Toast Notification */}
        {planSavedToast && (
          <div className="fixed top-6 right-6 z-50 flex items-center space-x-2.5 bg-[#0F2342] border border-blue-500/50 text-white px-4 py-3 rounded-xl shadow-2xl animate-slideDown">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-semibold">{planSavedToast}</span>
          </div>
        )}

        {/* Top Breadcrumb & Page Header */}
        <div>
          <div className="text-xs text-slate-400 mb-2.5 flex items-center space-x-1.5 font-medium">
            <button
              type="button"
              onClick={() => setIsCreatingPlan(false)}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Plan Management
            </button>
            <span className="text-slate-600">&gt;</span>
            <span className="text-slate-300 font-semibold">
              {editingPlanId ? 'Edit Plan' : 'Create New Plan'}
            </span>
          </div>

          <div className="flex items-center space-x-3.5">
            <button
              type="button"
              onClick={() => setIsCreatingPlan(false)}
              className="w-9 h-9 rounded-xl bg-[#0B1322] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-sm"
              title="Back to Plan Management"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-sans">
                {editingPlanId ? 'Edit Plan' : 'Create New Plan'}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Add plan details, choose features, set pricing and usage limits.
              </p>
            </div>
          </div>
        </div>

        {/* Two-Column Grid: Form (Left ~65%) and Preview + Status (Right ~35%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ================= LEFT COLUMN ================= */}
          <div className="lg:col-span-8 space-y-6">
            {/* Card 1: Plan Details */}
            <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="flex items-center space-x-2.5 border-b border-slate-800/80 pb-4">
                <div className="w-8 h-8 rounded-lg bg-[#0E223D] border border-blue-900/50 flex items-center justify-center text-[#38BDF8]">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Plan Details</h3>
                  <p className="text-[11px] text-slate-400">Basic information about the plan.</p>
                </div>
              </div>

              <div className="space-y-4">
                {/* Row 1: Plan Name & Plan Tag */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-7 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Plan Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Connect"
                      className="w-full bg-[#070D18] border border-slate-800/90 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="sm:col-span-5 space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">
                      Plan Tag <span className="text-slate-500 text-[10px] font-normal">(Optional)</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={formTag}
                        onChange={(e) => setFormTag(e.target.value)}
                        placeholder="e.g. Most Popular"
                        className="w-full bg-[#070D18] border border-slate-800/90 rounded-xl pl-4 pr-9 py-2.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
                      />
                      {formTag && (
                        <button
                          type="button"
                          onClick={() => setFormTag('')}
                          className="absolute right-3 top-2.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row 2: Short Description */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Short Description <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Short marketing summary of the plan"
                    className="w-full bg-[#070D18] border border-slate-800/90 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
                  />
                  <div className="flex justify-end pt-0.5">
                    <span className="text-[10px] text-slate-500">
                      {formDescription.length}/120
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 2: Plan Icon (NEW CARD MATCHING SCREENSHOT) */}
            <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="flex items-center space-x-2.5 border-b border-slate-800/80 pb-4">
                <div className="w-8 h-8 rounded-lg bg-[#0E223D] border border-blue-900/50 flex items-center justify-center text-[#38BDF8]">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Plan Icon</h3>
                  <p className="text-[11px] text-slate-400">
                    Add an icon for this plan. It will be shown on the pricing page and plan listings.
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
                {/* Left: Upload Icon Box */}
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) {
                      if (!file.type.startsWith('image/')) {
                        alert('Please select an image file');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => setFormImageUrl(reader.result as string);
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="md:col-span-5 border-2 border-dashed border-slate-800 rounded-2xl bg-[#070D18] p-5 flex flex-col items-center justify-center text-center space-y-2.5 min-h-[160px] relative transition-colors hover:border-slate-700"
                >
                  {formImageUrl ? (
                    <div className="flex flex-col items-center space-y-2">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shadow-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={formImageUrl} alt="Uploaded logo" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-2.5 py-1 bg-[#1D68F2] text-white rounded-lg text-[11px] font-semibold hover:bg-blue-600 transition-colors cursor-pointer"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="px-2.5 py-1 bg-rose-950/60 border border-rose-800/60 text-rose-300 rounded-lg text-[11px] font-semibold hover:bg-rose-900 transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : isUploadingIcon ? (
                    <div className="flex flex-col items-center justify-center space-y-2 py-6">
                      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <div className="text-xs font-semibold text-blue-400">Uploading to Azure Blob Storage...</div>
                      <div className="text-[10px] text-slate-500">Storing under plan-icons/</div>
                    </div>
                  ) : (
                    <>
                      <div className="w-10 h-10 rounded-full bg-[#0E2042] border border-blue-900/50 text-[#38BDF8] flex items-center justify-center shadow-sm">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">Upload Icon</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Drag &amp; drop a file here or</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-1.5 bg-[#1D68F2] hover:bg-blue-600 text-white rounded-lg text-xs font-semibold transition-all shadow-md cursor-pointer"
                      >
                        Browse Files
                      </button>
                      <p className="text-[10px] text-slate-500 leading-tight">
                        PNG, SVG or JPG. Max 2 MB. Recommended: 64x64px
                      </p>
                    </>
                  )}
                </div>

                {/* Right: Icon Library Grid (5 cols x 2 rows) */}
                <div className="md:col-span-7 flex flex-col justify-center space-y-3">
                  <span className="text-xs font-medium text-slate-400">
                    Or choose from icon library
                  </span>

                  <div className="grid grid-cols-5 gap-2.5">
                    {iconLibrary.map((item) => {
                      const IconComp = item.icon;
                      const isSelected = !formImageUrl && formIconType === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          onClick={() => {
                            setFormImageUrl(null);
                            setFormIconType(item.id);
                          }}
                          className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all cursor-pointer relative group ${
                            isSelected
                              ? 'bg-[#1D68F2] text-white shadow-lg shadow-blue-500/30'
                              : 'bg-[#070D18] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 hover:bg-slate-800/40'
                          }`}
                        >
                          <IconComp className="w-5 h-5 stroke-[2.2]" />

                          {/* Checkmark badge when selected */}
                          {isSelected && (
                            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#38BDF8] text-[#070D18] flex items-center justify-center shadow-md">
                              <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Features & Modules */}
            <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0E223D] border border-blue-900/50 flex items-center justify-center text-[#38BDF8]">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Features &amp; Modules</h3>
                    <p className="text-[11px] text-slate-400">
                      Select the features and modules to include in this plan.
                    </p>
                  </div>
                </div>

                {/* Select All Checkbox */}
                <label className="flex items-center space-x-2 cursor-pointer text-xs font-medium text-slate-300 hover:text-white transition-colors">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleToggleSelectAll}
                    className="w-3.5 h-3.5 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0 cursor-pointer"
                  />
                  <span>Select All</span>
                </label>
              </div>

              {/* 3x3 Features Cards Grid matching screenshot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {availableFeatures.map((feat) => {
                  const isChecked = selectedFeatureIds.includes(feat.id);
                  const Icon = feat.icon;

                  return (
                    <div
                      key={feat.id}
                      onClick={() => handleToggleFeature(feat.id)}
                      className={`p-3.5 rounded-xl border flex items-center space-x-3 transition-all cursor-pointer ${
                        isChecked
                          ? 'bg-[#0E2242] border-[#2563EB] shadow-md shadow-blue-950/40 text-white'
                          : 'bg-[#070D18] border-slate-800/80 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                      }`}
                    >
                      {/* Checkbox square */}
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? 'bg-[#2563EB] text-white'
                            : 'border border-slate-700 bg-slate-900'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>

                      {/* Icon */}
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isChecked ? 'text-blue-400' : 'text-slate-500'
                        }`}
                      />

                      {/* Title */}
                      <span className="text-xs font-semibold tracking-tight leading-snug line-clamp-2">
                        {feat.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Card 4: Pricing & Limits */}
            <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
              <div className="flex items-center space-x-2.5 border-b border-slate-800/80 pb-4">
                <div className="w-8 h-8 rounded-lg bg-[#0E223D] border border-blue-900/50 flex items-center justify-center text-[#38BDF8] font-bold text-sm">
                  ₹
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Pricing &amp; Limits</h3>
                  <p className="text-[11px] text-slate-400">
                    Set plan pricing, billing cycle and usage limits.
                  </p>
                </div>
              </div>

              {/* Controls Row: Billing cycle, monthly price, yearly price */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-end">
                {/* Billing Cycle */}
                <div className="sm:col-span-4 space-y-2">
                  <label className="text-xs font-semibold text-slate-300">Billing Cycle</label>
                  <div className="flex items-center space-x-4 pt-1">
                    <label className="flex items-center space-x-2 cursor-pointer text-xs font-medium text-slate-300 hover:text-white">
                      <input
                        type="radio"
                        name="billingCycle"
                        checked={billingCycle === 'monthly'}
                        onChange={() => setBillingCycle('monthly')}
                        className="w-3.5 h-3.5 text-blue-600 bg-slate-900 border-slate-700 focus:ring-0 cursor-pointer"
                      />
                      <span>Monthly</span>
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer text-xs font-medium text-slate-300 hover:text-white">
                      <input
                        type="radio"
                        name="billingCycle"
                        checked={billingCycle === 'yearly'}
                        onChange={() => setBillingCycle('yearly')}
                        className="w-3.5 h-3.5 text-blue-600 bg-slate-900 border-slate-700 focus:ring-0 cursor-pointer"
                      />
                      <span className="flex items-center space-x-1.5">
                        <span>Yearly</span>
                        <span className="bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 text-[9px] font-bold px-1.5 py-0.2 rounded-full">
                          Save 17%
                        </span>
                      </span>
                    </label>
                  </div>
                </div>

                {/* Price (per user) */}
                <div className="sm:col-span-4 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Price (per user) <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-xs text-slate-400 font-bold">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={monthlyPrice}
                      onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                      className="w-full bg-[#070D18] border border-slate-800/90 rounded-xl pl-8 pr-4 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* Yearly Price (per user) */}
                <div className="sm:col-span-4 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Yearly Price (per user) <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-xs text-slate-400 font-bold">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={yearlyPrice}
                      onChange={(e) => setYearlyPrice(Number(e.target.value))}
                      className="w-full bg-[#070D18] border border-slate-800/90 rounded-xl pl-8 pr-4 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* GST Rate (Fixed Catalog) */}
                <div className="sm:col-span-4 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    GST Rate <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={selectedGstRateId}
                    onChange={(e) => setSelectedGstRateId(Number(e.target.value))}
                    className="w-full bg-[#070D18] border border-slate-800/90 rounded-xl px-3 py-2.5 text-xs text-white focus:border-blue-500 focus:outline-none transition-colors"
                  >
                    {gstRates.map((rate) => (
                      <option key={rate.id} value={rate.id} className="bg-[#0A101D] text-white">
                        {rate.title} ({rate.value}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bottom Save button inside Pricing & Limits card matching screenshot */}
              <div className="flex justify-end pt-3 border-t border-slate-800/60">
                <button
                  type="button"
                  disabled={isSavingPlan}
                  onClick={handleSavePlanQuick}
                  className="px-6 py-2 bg-[#1D68F2] hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-all shadow-md shadow-blue-600/30 cursor-pointer"
                >
                  {isSavingPlan ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>

          {/* ================= RIGHT COLUMN ================= */}
          <div className="lg:col-span-4 space-y-6">
            {/* Card 1: Plan Preview */}
            <div className="space-y-2">
              <div>
                <h3 className="text-sm font-bold text-white">Plan Preview</h3>
                <p className="text-[11px] text-slate-400 leading-snug">
                  This is how your plan will appear on the pricing page.
                </p>
              </div>

              {/* Exact Card Preview matching screenshot */}
              <div className="bg-[#0A101D] border border-slate-800/90 rounded-3xl p-6 shadow-2xl space-y-4">
                <div className="flex items-start space-x-3.5">
                  {/* Logo using custom image or selected icon */}
                  <div className="shrink-0">
                    {renderPlanLogo(formIconType, 'w-12 h-12 rounded-2xl', formImageUrl || undefined)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center space-x-2">
                      <h4 className="text-lg font-bold text-white truncate">
                        {formName || 'Connect'}
                      </h4>
                      {formTag && (
                        <span className="bg-[#2D1457] border border-purple-500/40 text-[#D8B4FE] text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0">
                          {formTag}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {formDescription || 'Outbound & inbound calling with a powerful dialer.'}
                    </p>
                  </div>
                </div>

                {/* Price Display */}
                <div className="pt-2 pb-1 space-y-1">
                  <div className="flex items-baseline space-x-1">
                    <span className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
                      ₹{monthlyPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">/user/month</span>
                  </div>

                  <div className="flex items-center space-x-2 text-xs">
                    <span className="text-slate-300 font-semibold text-[11px]">
                      ₹{yearlyPrice.toLocaleString('en-IN')}{' '}
                      <span className="text-slate-500 font-normal">/user/year</span>
                    </span>
                    <span className="text-[9px] font-bold text-emerald-400 bg-emerald-950/70 border border-emerald-500/30 px-1.5 py-0.2 rounded-full">
                      Save 17%
                    </span>
                  </div>
                </div>

                {/* Checklist of selected features with solid green circular tickmarks */}
                <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                  {visiblePreviewFeatures.map((featLabel, idx) => (
                    <div key={idx} className="flex items-center space-x-2.5 text-xs text-slate-300">
                      <div className="w-4 h-4 rounded-full bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#059669]/40">
                        <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                      </div>
                      <span className="truncate">{featLabel}</span>
                    </div>
                  ))}

                  {hiddenPreviewCount > 0 && (
                    <div className="text-xs font-semibold text-blue-400 pt-1">
                      + {hiddenPreviewCount} more features
                    </div>
                  )}

                  {visiblePreviewFeatures.length === 0 && (
                    <div className="text-xs italic text-slate-500 pt-1">
                      No features selected yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Card 2: Plan Status */}
            <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">
              <div className="flex items-center space-x-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-bold text-white">Plan Status</h3>
              </div>

              {/* Status Radio List */}
              <div className="space-y-2.5">
                {/* 1. Published */}
                <div
                  onClick={() => setPlanStatus('Published')}
                  className={`p-3.5 rounded-xl border flex items-start space-x-3 transition-all cursor-pointer ${
                    planStatus === 'Published'
                      ? 'bg-[#0E2042] border-[#2563EB] shadow-md shadow-blue-950/30'
                      : 'bg-[#070D18] border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      planStatus === 'Published'
                        ? 'border-[#2563EB] bg-[#2563EB]'
                        : 'border-slate-600 bg-slate-900'
                    }`}
                  >
                    {planStatus === 'Published' && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Published</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Visible on website &amp; for purchase
                    </div>
                  </div>
                </div>

                {/* 2. Draft */}
                <div
                  onClick={() => setPlanStatus('Draft')}
                  className={`p-3.5 rounded-xl border flex items-start space-x-3 transition-all cursor-pointer ${
                    planStatus === 'Draft'
                      ? 'bg-[#0E2042] border-[#2563EB] shadow-md shadow-blue-950/30'
                      : 'bg-[#070D18] border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      planStatus === 'Draft'
                        ? 'border-[#2563EB] bg-[#2563EB]'
                        : 'border-slate-600 bg-slate-900'
                    }`}
                  >
                    {planStatus === 'Draft' && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-200">Draft</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Save as draft and continue later
                    </div>
                  </div>
                </div>

                {/* 3. Archived */}
                <div
                  onClick={() => setPlanStatus('Archived')}
                  className={`p-3.5 rounded-xl border flex items-start space-x-3 transition-all cursor-pointer ${
                    planStatus === 'Archived'
                      ? 'bg-[#0E2042] border-[#2563EB] shadow-md shadow-blue-950/30'
                      : 'bg-[#070D18] border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      planStatus === 'Archived'
                        ? 'border-[#2563EB] bg-[#2563EB]'
                        : 'border-slate-600 bg-slate-900'
                    }`}
                  >
                    {planStatus === 'Archived' && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-200">Archived</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Hide from active listing
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Action Buttons Row */}
            <div className="flex items-center space-x-3 pt-2">
              {editingPlanId && (
                <button
                  type="button"
                  onClick={() => {
                    const currentPlan = plans.find((p) => p.id === editingPlanId);
                    if (currentPlan) {
                      setPlanToDelete(currentPlan);
                    }
                  }}
                  className="px-3.5 py-2.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/50 text-rose-300 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 shrink-0"
                  title="Delete this plan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsCreatingPlan(false)}
                className="flex-1 py-2.5 bg-[#0B1322] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer text-center"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isSavingPlan}
                onClick={handlePublishPlan}
                className="flex-[2] py-2.5 bg-[#1D68F2] hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <span>{isSavingPlan ? 'Saving Plan...' : 'Next: Review & Publish'}</span>
                {!isSavingPlan && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Delete Confirmation Modal for Create/Edit View */}
        {renderDeleteModal()}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: PLAN MANAGEMENT DASHBOARD (Main list, KPIs, Cards, Versions table)
  // =========================================================================
  const activePlansCount = plans.filter((p) => p.status === 'Published').length;
  const draftPlansCount = plans.filter((p) => p.status === 'Draft').length;
  const archivedPlansCount = plans.filter((p) => p.status === 'Archived').length;

  const filteredPlans = plans.filter((p) => {
    if (activeFilterTab === 'drafts') return p.status === 'Draft';
    if (activeFilterTab === 'archived') return p.status === 'Archived';
    return p.status === 'Published';
  });

  return (
    <div className="space-y-6 relative">
      {/* Toast Notification */}
      {planSavedToast && (
        <div className="fixed top-6 right-6 z-50 flex items-center space-x-2.5 bg-[#0F2342] border border-blue-500/50 text-white px-4 py-3 rounded-xl shadow-2xl animate-slideDown">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{planSavedToast}</span>
        </div>
      )}

      {/* 1. Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-sans">
            Plan Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-normal">
            Create, edit and manage subscription plans, pricing, features and availability for LeadLens.
          </p>
        </div>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleOpenCreatePage}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-[#1D68F2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Plan</span>
          </button>
        </div>
      </div>

      {/* 2. Top 4 Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Active Plans */}
        <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-4.5 flex items-center space-x-4 shadow-xl">
          <div className="w-11 h-11 rounded-xl bg-[#0D2340] border border-blue-900/50 flex items-center justify-center text-[#38BDF8] shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              {activePlansCount}
            </div>
            <div className="text-xs font-medium text-slate-400">Active Plans</div>
          </div>
        </div>

        {/* Metric 2: Draft Plans */}
        <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-4.5 flex items-center space-x-4 shadow-xl">
          <div className="w-11 h-11 rounded-xl bg-[#0B2533] border border-cyan-900/50 flex items-center justify-center text-[#06B6D4] shrink-0">
            <FileEdit className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              {draftPlansCount}
            </div>
            <div className="text-xs font-medium text-slate-400">Draft Plans</div>
          </div>
        </div>

        {/* Metric 3: Archived Plan */}
        <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-4.5 flex items-center space-x-4 shadow-xl">
          <div className="w-11 h-11 rounded-xl bg-[#0B2533] border border-cyan-900/50 flex items-center justify-center text-[#06B6D4] shrink-0">
            <Archive className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              {archivedPlansCount}
            </div>
            <div className="text-xs font-medium text-slate-400">
              {archivedPlansCount === 1 ? 'Archived Plan' : 'Archived Plans'}
            </div>
          </div>
        </div>

        {/* Metric 4: Total Subscriptions */}
        <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl p-4.5 flex items-center space-x-4 shadow-xl">
          <div className="w-11 h-11 rounded-xl bg-[#0D2340] border border-blue-900/50 flex items-center justify-center text-[#38BDF8] shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-2xl sm:text-3xl font-black text-white font-sans tracking-tight">
              142
            </div>
            <div className="text-xs font-medium text-slate-400">Total Subscriptions</div>
          </div>
        </div>
      </div>

      {/* 3. Filter Tabs (All Plans, Drafts, Archived) */}
      <div className="flex items-center space-x-6 border-b border-slate-800/80 pt-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveFilterTab('all')}
          className={`pb-3 transition-colors cursor-pointer ${
            activeFilterTab === 'all'
              ? 'text-white border-b-2 border-blue-500 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          All Plans ({activePlansCount})
        </button>

        <button
          type="button"
          onClick={() => setActiveFilterTab('drafts')}
          className={`pb-3 transition-colors cursor-pointer ${
            activeFilterTab === 'drafts'
              ? 'text-white border-b-2 border-blue-500 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Drafts ({draftPlansCount})
        </button>

        <button
          type="button"
          onClick={() => setActiveFilterTab('archived')}
          className={`pb-3 transition-colors cursor-pointer ${
            activeFilterTab === 'archived'
              ? 'text-white border-b-2 border-blue-500 font-bold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Archived ({archivedPlansCount})
        </button>
      </div>

      {/* 4. Plan Cards Grid */}
      {isLoadingPlans && (
        <div className="flex items-center space-x-2 text-xs text-blue-400 font-semibold py-1">
          <div className="w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <span>Syncing plans with LeadLens backend...</span>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-1">
        {filteredPlans.map((plan) => {
          const isInsight = plan.name === 'Insight';

          return (
            <div
              key={plan.id}
              className={`bg-[#0A101D] rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-2xl relative transition-all duration-200 ${
                isInsight
                  ? 'border-2 border-blue-500 shadow-blue-500/10'
                  : 'border border-slate-800/80 hover:border-slate-700/90'
              }`}
            >
              <div className="space-y-5">
                {/* Header Icon, Title & Badges */}
                <div>
                  <div className="flex items-start justify-between">
                    {/* Plan Logo Matching Exact Screenshot (#2563EB, #059669, #9333EA) or Custom Image */}
                    {renderPlanLogo(plan.iconType, 'w-11 h-11 rounded-2xl', plan.imageUrl)}

                    {/* Dynamic status badge */}
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        plan.status === 'Published'
                          ? 'text-emerald-400 bg-emerald-950/60 border border-emerald-500/30'
                          : plan.status === 'Draft'
                          ? 'text-amber-400 bg-amber-950/60 border border-amber-500/30'
                          : 'text-slate-400 bg-slate-900/80 border border-slate-700/60'
                      }`}
                    >
                      {plan.status}
                    </span>
                  </div>

                  {/* Title & Most Popular badge */}
                  <div className="flex items-center space-x-2 mt-4">
                    <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {plan.name}
                    </h2>
                    {plan.isPopular && (
                      <span className="bg-[#2D1457] border border-purple-500/40 text-[#D8B4FE] text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center space-x-1 shadow-sm">
                        <Star className="w-2.5 h-2.5 fill-[#D8B4FE]" />
                        <span>Most Popular</span>
                      </span>
                    )}
                  </div>

                  {/* Subtitle Description */}
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed min-h-[34px]">
                    {plan.description}
                  </p>
                </div>

                {/* Price Display */}
                <div className="pt-2 pb-1 space-y-1">
                  <div className="flex items-baseline space-x-1">
                    <span className="text-3xl sm:text-4xl font-black text-white font-sans tracking-tight">
                      ₹{plan.monthlyPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">/user/month</span>
                  </div>

                  <div className="flex items-center space-x-2 text-xs pt-0.5">
                    <span className="text-slate-300 font-semibold">
                      ₹{plan.yearlyPrice.toLocaleString('en-IN')}{' '}
                      <span className="text-slate-500 font-normal">/user/year</span>
                    </span>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/70 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      Save {plan.savingsPercentage}%
                    </span>
                  </div>
                </div>

                {/* Feature checklist */}
                <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                  {plan.features.map((feat, fIdx) => (
                    <div key={fIdx} className="flex items-center space-x-2.5 text-xs text-slate-300">
                      <div className="w-4 h-4 rounded-full bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#059669]/40">
                        <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                      </div>
                      <span className="leading-snug">{feat}</span>
                    </div>
                  ))}

                  {/* + N more features link */}
                  {plan.moreFeaturesCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpandedFeaturesPlan(plan)}
                      className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors pt-1 cursor-pointer inline-block"
                    >
                      + {plan.moreFeaturesCount} more features
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="flex items-center space-x-2 pt-6 mt-6 border-t border-slate-800/80">
                {/* Usage & Limits Button */}
                <button
                  type="button"
                  onClick={() => setUsageModalPlan(plan)}
                  className="flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-2 bg-[#0E1626] hover:bg-slate-800/80 border border-slate-800 text-slate-200 text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-sm"
                  title="View plan usage metrics and limits"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Usage &amp; Limits</span>
                </button>

                {/* Edit Plan Button */}
                <button
                  type="button"
                  onClick={() => handleOpenEditPage(plan)}
                  className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-[#1D68F2] hover:bg-blue-600 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-blue-600/30 cursor-pointer"
                  title="Edit Plan"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Plan</span>
                </button>

                {/* More 3-dots Menu Button & Dropdown */}
                <div
                  className="relative"
                  ref={openDropdownPlanId === plan.id ? dropdownRef : undefined}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdownPlanId((prev) => (prev === plan.id ? null : plan.id));
                    }}
                    className={`p-2 rounded-xl transition-all cursor-pointer shadow-sm ${
                      openDropdownPlanId === plan.id
                        ? 'bg-blue-600/30 border border-blue-500 text-white'
                        : 'bg-[#0E1626] hover:bg-slate-800/80 border border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                    title="Change visibility & more options"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>

                  {/* Dropdown Menu */}
                  {openDropdownPlanId === plan.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 bottom-full mb-2 w-64 bg-[#0B1322] border border-slate-800 rounded-2xl shadow-2xl p-2 z-50 animate-scaleUp text-left"
                    >
                      <div className="px-3 py-1.5 flex items-center justify-between border-b border-slate-800/80 mb-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Change Visibility
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            plan.status === 'Published'
                              ? 'text-emerald-400 bg-emerald-950/60 border border-emerald-500/30'
                              : plan.status === 'Draft'
                              ? 'text-amber-400 bg-amber-950/60 border border-amber-500/30'
                              : 'text-slate-400 bg-slate-900 border border-slate-700/50'
                          }`}
                        >
                          {plan.status}
                        </span>
                      </div>

                      {/* Visibility Options */}
                      <div className="space-y-1">
                        {/* 1. Published */}
                        <button
                          type="button"
                          onClick={() => handleChangePlanVisibility(plan.id, 'Published')}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                            plan.status === 'Published'
                              ? 'bg-[#0E2042] text-white font-semibold border border-blue-500/40 shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold text-white">Published</div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                Active &amp; visible on website
                              </div>
                            </div>
                          </div>
                          {plan.status === 'Published' && (
                            <Check className="w-4 h-4 text-blue-400 stroke-[3] shrink-0" />
                          )}
                        </button>

                        {/* 2. Draft */}
                        <button
                          type="button"
                          onClick={() => handleChangePlanVisibility(plan.id, 'Draft')}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                            plan.status === 'Draft'
                              ? 'bg-[#0E2042] text-white font-semibold border border-blue-500/40 shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold text-white">Draft</div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                Hidden from active website
                              </div>
                            </div>
                          </div>
                          {plan.status === 'Draft' && (
                            <Check className="w-4 h-4 text-blue-400 stroke-[3] shrink-0" />
                          )}
                        </button>

                        {/* 3. Archived */}
                        <button
                          type="button"
                          onClick={() => handleChangePlanVisibility(plan.id, 'Archived')}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                            plan.status === 'Archived'
                              ? 'bg-[#0E2042] text-white font-semibold border border-blue-500/40 shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />
                            <div className="text-left">
                              <div className="text-xs font-semibold text-white">Archived</div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                Hidden from active listing
                              </div>
                            </div>
                          </div>
                          {plan.status === 'Archived' && (
                            <Check className="w-4 h-4 text-blue-400 stroke-[3] shrink-0" />
                          )}
                        </button>
                      </div>

                      {/* Divider & Secondary Actions */}
                      <div className="my-1.5 border-t border-slate-800/80" />

                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdownPlanId(null);
                            handleOpenEditPage(plan);
                          }}
                          className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:bg-slate-800/60 hover:text-white transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                          <span>Edit Plan Details</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleMostPopular(plan.id)}
                          className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:bg-slate-800/60 hover:text-white transition-colors cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 text-purple-400" />
                          <span>
                            {plan.isPopular ? 'Remove "Most Popular"' : 'Mark as "Most Popular"'}
                          </span>
                        </button>

                        <div className="my-1 border-t border-slate-800/80" />

                        {/* Delete Plan */}
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdownPlanId(null);
                            setPlanToDelete(plan);
                          }}
                          className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                          <span>Delete Plan</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Empty state when active filter has no plans */}
        {filteredPlans.length === 0 && (
          <div className="bg-[#0A101D] border border-slate-800/80 rounded-3xl p-12 text-center space-y-3 col-span-full">
            <div className="w-12 h-12 rounded-2xl bg-[#0E1B31] border border-blue-900/50 text-[#38BDF8] flex items-center justify-center mx-auto">
              {activeFilterTab === 'drafts' ? (
                <FileEdit className="w-6 h-6" />
              ) : (
                <Archive className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-base font-bold text-white">
              No {activeFilterTab === 'drafts' ? 'draft' : 'archived'} plans
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {activeFilterTab === 'drafts'
                ? 'You can change any plan’s visibility to Draft using the three-dots menu on its card.'
                : 'You can archive any plan using the three-dots menu on its card.'}
            </p>
          </div>
        )}
      </div>

      {/* 5. Bottom Table: "Plan Versions" / "Change History" */}
      <div className="pt-6">
        <div className="flex items-center space-x-6 border-b border-slate-800/80 pb-3 text-xs font-semibold mb-4">
          <button
            type="button"
            onClick={() => setActiveTableTab('versions')}
            className={`pb-1 transition-colors cursor-pointer ${
              activeTableTab === 'versions'
                ? 'text-white border-b-2 border-blue-500 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Plan Versions
          </button>

          <button
            type="button"
            onClick={() => setActiveTableTab('history')}
            className={`pb-1 transition-colors cursor-pointer ${
              activeTableTab === 'history'
                ? 'text-white border-b-2 border-blue-500 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Change History
          </button>
        </div>

        {/* Table Container */}
        <div className="bg-[#0A101D] border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3.5 px-5">Plan</th>
                  <th className="py-3.5 px-5">Version</th>
                  <th className="py-3.5 px-5">Updated On</th>
                  <th className="py-3.5 px-5">Changes</th>
                  <th className="py-3.5 px-5">Effective From</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {PLAN_VERSIONS.map((pv) => (
                  <tr key={pv.id} className="hover:bg-slate-900/50 transition-colors">
                    {/* Plan Name with Colored Indicator */}
                    <td className="py-4 px-5 font-bold text-white whitespace-nowrap">
                      <div className="flex items-center space-x-2.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            pv.plan === 'Connect'
                              ? 'bg-[#2563EB] shadow-[0_0_6px_rgba(37,99,235,0.7)]'
                              : pv.plan === 'Insight'
                              ? 'bg-[#059669] shadow-[0_0_6px_rgba(5,150,105,0.7)]'
                              : 'bg-[#9333EA] shadow-[0_0_6px_rgba(147,51,234,0.7)]'
                          }`}
                        />
                        <span>{pv.plan}</span>
                      </div>
                    </td>

                    {/* Version */}
                    <td className="py-4 px-5 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                      {pv.version}
                    </td>

                    {/* Updated On */}
                    <td className="py-4 px-5 text-slate-400 whitespace-nowrap">
                      {pv.updatedOn}
                    </td>

                    {/* Changes Description */}
                    <td className="py-4 px-5 text-slate-300 max-w-xs truncate">
                      {pv.changes}
                    </td>

                    {/* Effective From */}
                    <td className="py-4 px-5 text-slate-400 whitespace-nowrap">
                      {pv.effectiveFrom}
                    </td>

                    {/* Status */}
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                        {pv.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end space-x-3">
                        <button
                          type="button"
                          onClick={() => setSelectedVersion(pv)}
                          className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => alert(`Version details for ${pv.plan} ${pv.version}`)}
                          className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL: Usage & Limits Modal */}
      {usageModalPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#0A101D] border border-slate-800 rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div className="flex items-center space-x-2.5">
                {renderPlanLogo(usageModalPlan.iconType, 'w-8 h-8 rounded-xl', usageModalPlan.imageUrl)}
                <h3 className="text-base font-bold text-white">
                  {usageModalPlan.name} • Usage &amp; Limits
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUsageModalPlan(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl flex items-center justify-between">
                <span className="text-slate-400">Concurrent Agent Lines</span>
                <span className="font-bold text-white">Up to 50 Agents</span>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl flex items-center justify-between">
                <span className="text-slate-400">Monthly Call Minutes</span>
                <span className="font-bold text-emerald-400">Unlimited Domestic</span>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl flex items-center justify-between">
                <span className="text-slate-400">Call Recording Storage</span>
                <span className="font-bold text-white">90 Days Cloud Retention</span>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-2xl flex items-center justify-between">
                <span className="text-slate-400">AI Transcript Quota</span>
                <span className="font-bold text-sky-400">5,000 Minutes / Month</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setUsageModalPlan(null)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Expanded Features Modal */}
      {expandedFeaturesPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#0A101D] border border-slate-800 rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div className="flex items-center space-x-2.5">
                {renderPlanLogo(expandedFeaturesPlan.iconType, 'w-8 h-8 rounded-xl', expandedFeaturesPlan.imageUrl)}
                <h3 className="text-base font-bold text-white">
                  {expandedFeaturesPlan.name} • Complete Features
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpandedFeaturesPlan(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
              {(expandedFeaturesPlan.allFeaturesList || expandedFeaturesPlan.features).map(
                (f, i) => (
                  <div
                    key={i}
                    className="p-2.5 bg-slate-950 border border-slate-800/80 rounded-xl flex items-center space-x-2.5 text-xs text-slate-200"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{f}</span>
                  </div>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpandedFeaturesPlan(null)}
              className="w-full py-2.5 bg-[#1D68F2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/30 cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Plan Version Details Modal */}
      {selectedVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#0A101D] border border-slate-800 rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <h3 className="text-base font-bold text-white">
                Version Release: {selectedVersion.plan} ({selectedVersion.version})
              </h3>
              <button
                type="button"
                onClick={() => setSelectedVersion(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl">
                <span className="text-slate-400 block mb-1">Release Changes</span>
                <span className="font-bold text-slate-200">{selectedVersion.changes}</span>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl flex justify-between">
                <span className="text-slate-400">Effective Date</span>
                <span className="font-bold text-white">{selectedVersion.effectiveFrom}</span>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl flex justify-between">
                <span className="text-slate-400">Published Timestamp</span>
                <span className="font-bold text-slate-300">{selectedVersion.updatedOn}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedVersion(null)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Delete Plan Confirmation */}
      {renderDeleteModal()}
    </div>
  );
};
