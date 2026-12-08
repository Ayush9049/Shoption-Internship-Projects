"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Timer,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Download,
  Upload,
  Sliders,
  FolderOpen,
  ArrowRight,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpDown,
  FileSpreadsheet,
  FileText,
  Check,
  X,
  Phone,
  Building,
  UserCheck,
  UserMinus,
  Sparkles,
  HelpCircle,
  ShieldCheck,
  RefreshCw,
  CloudUpload,
  LayoutList,
  Kanban,
  PhoneCall,
  PhoneOff,
  MessageSquare,
  Tag as TagIcon,
  Eye,
  EyeOff,
  Layers,
  Copy,
  Database,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";
import { useSession } from "@/lib/session";
import {
  LeadItem,
  LeadManagementStats,
  DetectColumnsResponse,
  ConfirmUploadResponse,
  AdminCampaignLeadItem,
  AdminCampaignLeadsSummary,
  AdminLeadKanbanResponse,
  AdminLeadKanbanColumn,
  CampaignFieldResponse,
  LeadStageItem,
  LeadTagItem,
  LeadStageSummaryResponse,
} from "@/types/api";
import {
  detectLeadColumns,
  confirmLeadUpload,
  getAdminCampaignLeads,
  getCampaignFields,
  GetAdminCampaignLeadsParams,
  getLeadStages,
  getLeadTags,
  getLeadStageSummary,
  getAdminCampaigns,
  getCampaignAgents,
  isTestOrStaticCampaign,
} from "@/lib/api";
import { FrappeLeadImportModal } from "@/components/Campaigns/FrappeLeadImportModal";
import { LeadDetailDrawer } from "@/components/Campaigns/LeadDetailDrawer";
import { ReassignStageLeadsCard } from "@/components/Campaigns/ReassignStageLeadsCard";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";

export interface CampaignOption {
  id: number;
  name: string;
  status?: string;
  total_leads_count?: number;
}

function LeadManagementContent() {
  const { addToast, session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Active Tab: "all" | "upload" | "assignment"
  const [activeTab, setActiveTab] = useState<"all" | "upload" | "assignment">("all");

  // Upload Stepper: 1: Upload File | 2: Validate Data | 3: Review & Import
  const [uploadStep, setUploadStep] = useState<1 | 2 | 3>(1);

  // Available campaigns for upload and filtering
  const [availableCampaigns, setAvailableCampaigns] = useState<CampaignOption[]>([]);

  // Synchronized Single Source of Truth for Upload Campaign ID (Task 1)
  const [uploadCampaignId, setUploadCampaignId] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const p = sp.get("campaign_id") || sp.get("campaignId") || sp.get("id");
      if (p && !isNaN(Number(p)) && Number(p) > 0) return Number(p);
    }
    const p = searchParams?.get("campaign_id") || searchParams?.get("campaignId") || searchParams?.get("id");
    if (p && !isNaN(Number(p)) && Number(p) > 0) return Number(p);
    return 1;
  });
  // Campaign Agents fetched from backend /api/v1/admin/campaigns/{id}/agents
  const [campaignAgents, setCampaignAgents] = useState<{ id: number; name: string; designation?: string; email?: string }[]>([]);
  const [isLoadingAgents, setIsLoadingAgents] = useState<boolean>(false);
  // Locked-in Campaign ID from Step 1 detect-columns
  const [stagedCampaignId, setStagedCampaignId] = useState<number | null>(null);

  // API State from GET /api/v1/admin/campaigns/{id}/leads
  const [adminLeads, setAdminLeads] = useState<AdminCampaignLeadItem[]>([]);
  const [leadSummary, setLeadSummary] = useState<AdminCampaignLeadsSummary>({
    total: 0,
    assigned: 0,
    retry_pending: 0,
    connected: 0,
    failed: 0,
  });
  const [kanbanColumns, setKanbanColumns] = useState<AdminLeadKanbanResponse["columns"] | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoadingLeads, setIsLoadingLeads] = useState<boolean>(false);
  const [layoutView, setLayoutView] = useState<"list" | "kanban">("list");

  // Filter States (Synced to URL search parameters)
  const [selectedStatus, setSelectedStatus] = useState<string>(
    () => searchParams.get("status") || "All Statuses"
  );
  const [selectedUserId, setSelectedUserId] = useState<number | null>(() => {
    const u = searchParams.get("user_id");
    return u ? Number(u) : null;
  });
  const [selectedStageId, setSelectedStageId] = useState<string | number | null>(() => {
    const s = searchParams.get("stage_id");
    if (!s) return null;
    return s === "unassigned" ? "unassigned" : Number(s);
  });
  const [selectedTagId, setSelectedTagId] = useState<number | null>(() => {
    const t = searchParams.get("tag_id");
    return t ? Number(t) : null;
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => searchParams.get("search") || "");
  const [startDate, setStartDate] = useState<string>(
    () => searchParams.get("start_date") || searchParams.get("from_date") || ""
  );
  const [endDate, setEndDate] = useState<string>(
    () => searchParams.get("end_date") || searchParams.get("to_date") || ""
  );
  const [dateRangeLabel, setDateRangeLabel] = useState<string>("Select Date");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(20);

  // Filter Dropdown Open States & Refs
  const [isStageFilterOpen, setIsStageFilterOpen] = useState<boolean>(false);
  const [isTagFilterOpen, setIsTagFilterOpen] = useState<boolean>(false);
  const [isReassignCardOpen, setIsReassignCardOpen] = useState<boolean>(false);
  const stageFilterRef = useRef<HTMLDivElement>(null);
  const tagFilterRef = useRef<HTMLDivElement>(null);

  // CRM Config & Summary States
  const [leadStages, setLeadStages] = useState<LeadStageItem[]>([]);
  const [leadTags, setLeadTags] = useState<LeadTagItem[]>([]);
  const [stageSummary, setStageSummary] = useState<LeadStageSummaryResponse | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState<boolean>(false);

  // URL Sync Helper using window.history.replaceState to prevent Next.js RSC re-fetch loop
  const updateUrlParams = (newParams: Record<string, string | number | null | undefined>) => {
    if (typeof window === "undefined") return;
    const current = new URLSearchParams(window.location.search);
    let changed = false;
    Object.entries(newParams).forEach(([k, v]) => {
      const existing = current.get(k);
      if (v === null || v === undefined || v === "" || v === "All Statuses" || v === "all") {
        if (existing !== null) {
          current.delete(k);
          changed = true;
        }
      } else {
        const strVal = String(v);
        if (existing !== strVal) {
          current.set(k, strVal);
          changed = true;
        }
      }
    });
    if (!changed) return;
    const qs = current.toString();
    const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", newUrl);
  };

  // Load Stage Summary
  const loadStageSummary = useCallback(async (
    campaignId: number = uploadCampaignId,
    userId?: number | null,
    start?: string | null,
    end?: string | null
  ) => {
    if (!campaignId || campaignId <= 0) return;
    setIsLoadingSummary(true);
    try {
      const effectiveStart = start !== undefined ? start : startDate;
      const effectiveEnd = end !== undefined ? end : endDate;
      const summary = await getLeadStageSummary(
        campaignId,
        userId !== undefined ? (userId ?? undefined) : (selectedUserId ?? undefined),
        effectiveStart || undefined,
        effectiveEnd || undefined
      );
      setStageSummary(summary);
    } catch (err) {
      console.warn("Failed to load stage summary", err);
    } finally {
      setIsLoadingSummary(false);
    }
  }, [uploadCampaignId, selectedUserId, startDate, endDate]);

  // Load Campaign Agents from GET /api/v1/admin/campaigns/{id}/agents
  const loadCampaignAgents = useCallback(async (campaignId: number = uploadCampaignId) => {
    if (!campaignId || campaignId <= 0) {
      setCampaignAgents([]);
      return;
    }
    setIsLoadingAgents(true);
    try {
      const res = await getCampaignAgents(campaignId);
      if (Array.isArray(res)) {
        const mapped = res
          .map((a: any) => ({
            id: Number(a.user_id || a.id),
            name: String(a.full_name || a.name || `Agent #${a.user_id || a.id}`),
            designation: a.designation || undefined,
            email: a.email || undefined,
          }))
          .filter((a: any) => a.id > 0);
        setCampaignAgents(mapped);
      } else {
        setCampaignAgents([]);
      }
    } catch (e) {
      console.warn("Failed to load campaign agents:", e);
      setCampaignAgents([]);
    } finally {
      setIsLoadingAgents(false);
    }
  }, [uploadCampaignId]);

  // Initial Load of Stages & Tags
  useEffect(() => {
    let mounted = true;
    async function loadCrmMeta() {
      try {
        const [stagesRes, tagsRes] = await Promise.all([
          getLeadStages(true),
          getLeadTags({ include_archived: false }),
        ]);
        if (mounted) {
          const rawStages: LeadStageItem[] = Array.isArray(stagesRes)
            ? stagesRes
            : (stagesRes.items || (stagesRes as any).data || []);
          const rawTags: LeadTagItem[] = Array.isArray(tagsRes)
            ? tagsRes
            : (tagsRes.items || (tagsRes as any).data || []);
          const sorted = rawStages.slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
          setLeadStages(sorted);
          setLeadTags(rawTags);
          setAdminLeads((prev) =>
            prev.map((lead) => {
              const sid = lead.stage?.id ?? lead.stage_id;
              if (lead.stage || !sid) return lead;
              const found = sorted.find((s) => s.id === sid);
              return found
                ? {
                  ...lead,
                  stage: {
                    id: found.id,
                    name: found.name,
                    color: found.color,
                    behavior: found.behavior || "none",
                  },
                }
                : lead;
            })
          );
        }
      } catch (err) {
        console.warn("Failed to load stage or tag options", err);
      }
    }
    loadCrmMeta();
    return () => {
      mounted = false;
    };
  }, []);

  // Sync Stage Summary and Campaign Agents on campaign, user, or date filter change
  useEffect(() => {
    if (uploadCampaignId > 0) {
      loadStageSummary(uploadCampaignId, selectedUserId, startDate, endDate);
      loadCampaignAgents(uploadCampaignId);
    }
  }, [uploadCampaignId, selectedUserId, startDate, endDate, loadStageSummary, loadCampaignAgents]);

  // Detail Modal inspection
  const [selectedLeadDetail, setSelectedLeadDetail] = useState<AdminCampaignLeadItem | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<"details" | "activity">("details");

  // Dynamic Campaign Custom Columns Schema & Visibility
  const [customFieldsSchema, setCustomFieldsSchema] = useState<CampaignFieldResponse[]>([]);
  const [visibleCustomColumns, setVisibleCustomColumns] = useState<Record<string, boolean>>({});
  const [isColumnPickerOpen, setIsColumnPickerOpen] = useState<boolean>(false);

  // Auto-enable all custom columns by default when schema is loaded
  useEffect(() => {
    if (customFieldsSchema.length > 0) {
      setVisibleCustomColumns((prev) => {
        const next = { ...prev };
        customFieldsSchema.forEach((f) => {
          if (next[f.field_key] === undefined) {
            next[f.field_key] = true;
          }
        });
        return next;
      });
    }
  }, [customFieldsSchema]);

  // Load leads from backend endpoint: GET /api/v1/admin/campaigns/{id}/leads
  const loadLeads = async (
    campaignId: number = uploadCampaignId,
    override?: {
      view?: "list" | "kanban";
      status?: string;
      user_id?: number | null;
      stage_id?: string | number | null;
      tag_id?: number | null;
      search?: string;
      page?: number;
      page_size?: number;
      start_date?: string | null;
      end_date?: string | null;
    }
  ) => {
    if (!campaignId || campaignId <= 0) {
      setAdminLeads([]);
      setTotalCount(0);
      setKanbanColumns(null);
      setIsLoadingLeads(false);
      return;
    }
    setIsLoadingLeads(true);
    const viewToUse = override?.view !== undefined ? override.view : layoutView;
    const rawStatus = override?.status !== undefined ? override.status : selectedStatus;
    const statusToUse = rawStatus === "All Statuses" ? undefined : rawStatus;
    const userToUse = override?.user_id !== undefined ? override.user_id : selectedUserId;
    const stageToUse = override?.stage_id !== undefined ? override.stage_id : selectedStageId;
    const tagToUse = override?.tag_id !== undefined ? override.tag_id : selectedTagId;
    const searchToUse = override?.search !== undefined ? override.search : searchQuery;
    const pageToUse = override?.page !== undefined ? override.page : currentPage;
    const sizeToUse = override?.page_size !== undefined ? override.page_size : rowsPerPage;
    const startToUse = override?.start_date !== undefined ? override.start_date : startDate;
    const endToUse = override?.end_date !== undefined ? override.end_date : endDate;

    // Sync to URL
    updateUrlParams({
      stage_id: stageToUse,
      tag_id: tagToUse,
      status: statusToUse,
      user_id: userToUse,
      start_date: startToUse || undefined,
      end_date: endToUse || undefined,
      search: searchToUse && searchToUse.trim().length >= 3 ? searchToUse.trim() : undefined,
    });

    try {
      console.log(`[Admin Leads API] Requesting /api/v1/admin/campaigns/${campaignId}/leads`, {
        view: viewToUse,
        status: statusToUse,
        user_id: userToUse,
        page: pageToUse,
        page_size: sizeToUse,
        start_date: startToUse,
        end_date: endToUse,
      });

      const res = await getAdminCampaignLeads(campaignId, {
        view: viewToUse,
        status: statusToUse,
        user_id: userToUse ?? undefined,
        stage_id: stageToUse ?? undefined,
        tag_id: tagToUse ?? undefined,
        search: searchToUse && searchToUse.trim().length >= 3 ? searchToUse.trim() : undefined,
        page: pageToUse,
        page_size: sizeToUse,
        start_date: startToUse || undefined,
        end_date: endToUse || undefined,
      });

      console.log(`[Admin Leads API] Received response for Campaign #${campaignId}:`, res);

      if (res) {
        if (res.items && Array.isArray(res.items)) {
          const hydrated = res.items.map((l) => {
            const sid = l.stage?.id ?? l.stage_id;
            const stageObj = l.stage || (sid ? leadStages.find((s) => s.id === sid) : null);
            return {
              ...l,
              stage_id: sid ?? null,
              stage: stageObj
                ? {
                  id: stageObj.id,
                  name: stageObj.name,
                  color: stageObj.color,
                  behavior: (stageObj as any).behavior || "none",
                }
                : null,
            };
          });
          setAdminLeads(hydrated);
        } else {
          setAdminLeads([]);
        }

        if (res.custom_fields_schema && Array.isArray(res.custom_fields_schema)) {
          setCustomFieldsSchema(res.custom_fields_schema);
        } else {
          try {
            const schema = await getCampaignFields(campaignId);
            if (Array.isArray(schema)) {
              setCustomFieldsSchema(schema);
            }
          } catch {
            // ignore
          }
        }

        if (res.summary) {
          const s: Record<string, any> = res.summary;
          const sumAll = Object.values(s).reduce((acc: number, val) => {
            const num = Number(val);
            return !isNaN(num) && num > 0 ? acc + num : acc;
          }, 0);
          const computedTotal =
            res.total_count !== undefined && res.total_count > 0
              ? res.total_count
              : sumAll > 0
              ? sumAll
              : res.items
              ? res.items.length
              : 0;
          const computedAssigned = (Number(s.assigned) || 0) + (Number(s.dialing) || 0);
          const computedConnected =
            (Number(s.connected) || 0) + (Number(s.disposed) || 0) + (Number(s.call_done) || 0);
          const computedRetry = (Number(s.retry_pending) || 0) + (Number(s.not_answered) || 0);
          const computedFailed = Number(s.failed) || 0;

          setLeadSummary({
            total: computedTotal,
            assigned: computedAssigned,
            retry_pending: computedRetry,
            connected: computedConnected,
            failed: computedFailed,
          });
        }

        if (res.total_count !== undefined) {
          setTotalCount(res.total_count);
        } else if (res.items) {
          setTotalCount(res.items.length);
        }

        if (res.columns) {
          setKanbanColumns(res.columns as any);
        } else {
          setKanbanColumns(null);
        }
      }
    } catch (err: any) {
      console.error("[Admin Leads API] Error fetching leads:", err);
      setAdminLeads([]);
      setTotalCount(0);
      setKanbanColumns(null);
    } finally {
      setIsLoadingLeads(false);
    }
  };

  // Fetch campaigns from backend API & localStorage
  const fetchAvailableCampaigns = useCallback(async (preferredId?: number) => {
    // 1. Read locally cached custom campaigns first, filtering and cleaning test/static entries
    let localCustoms: CampaignOption[] = [];
    try {
      const stored = localStorage.getItem("leadlens_custom_campaigns");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(
            (c: any) => c?.name && !isTestOrStaticCampaign(String(c.name))
          );
          if (cleaned.length !== parsed.length) {
            localStorage.setItem("leadlens_custom_campaigns", JSON.stringify(cleaned));
          }
          localCustoms = cleaned.map((c: any, idx: number) => ({
            id: Number(c.id) || idx + 1,
            name: c.name || `Campaign #${c.id || idx + 1}`,
            status: c.status,
            total_leads_count: c.total_leads_count,
          }));
        }
      }
    } catch (e) {
      console.warn("Could not read leadlens_custom_campaigns", e);
    }

    // 2. Fetch from centralized campaigns API
    let backendList: CampaignOption[] = [];
    try {
      const res = await getAdminCampaigns({ page_size: 100 });
      if (res && res.items && Array.isArray(res.items)) {
        backendList = res.items
          .filter((item) => item.status !== "deleted" && !isTestOrStaticCampaign(item.name))
          .map((item) => ({
            id: item.id,
            name: item.name,
            status: item.status,
            total_leads_count: item.total_leads_count,
          }));
      }
    } catch (e) {
      console.warn("getAdminCampaigns failed in leads page:", e);
    }

    // 3. Merge items: backendList supplemented and prepended by localCustoms (no default static items)
    const map = new Map<number, CampaignOption>();
    backendList.forEach((c) => map.set(c.id, c));
    localCustoms.forEach((c) => {
      if (!map.has(c.id)) {
        map.set(c.id, c);
      }
    });

    if (preferredId && preferredId > 0 && !map.has(preferredId)) {
      map.set(preferredId, {
        id: preferredId,
        name: `Campaign #${preferredId}`,
      });
    }

    const merged = Array.from(map.values());
    setAvailableCampaigns(merged);
    return merged;
  }, []);

  // Load campaigns from backend and storage & read query params on mount (runs only once on initial mount)
  const hasInitializedRef = useRef<boolean>(false);
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    let initialCampaignId: number | null = null;
    const paramId =
      searchParams?.get("campaign_id") ||
      searchParams?.get("campaignId") ||
      searchParams?.get("id");
    if (paramId && !isNaN(Number(paramId)) && Number(paramId) > 0) {
      initialCampaignId = Number(paramId);
    }

    const campaignToLoad = initialCampaignId || uploadCampaignId;

    // Immediately trigger lead, stage summary, and agent loading if campaign ID is known
    if (campaignToLoad > 0) {
      loadLeads(campaignToLoad, { page: 1 });
      loadStageSummary(campaignToLoad, selectedUserId);
      loadCampaignAgents(campaignToLoad);
    }

    fetchAvailableCampaigns(initialCampaignId || undefined).then((campaigns) => {
      let chosenId = initialCampaignId;
      if (!chosenId) {
        chosenId = campaigns.length > 0 ? campaigns[0].id : 0;
      }
      if (chosenId && chosenId > 0) {
        if (chosenId !== campaignToLoad) {
          setUploadCampaignId(chosenId);
          loadLeads(chosenId, { page: 1 });
          loadStageSummary(chosenId, selectedUserId);
          loadCampaignAgents(chosenId);
        }
      } else if (!campaignToLoad || campaignToLoad <= 0) {
        setUploadCampaignId(0);
        setAdminLeads([]);
        setTotalCount(0);
        setIsLoadingLeads(false);
      }
    });
  }, [searchParams, uploadCampaignId, fetchAvailableCampaigns, loadCampaignAgents, loadStageSummary]);

  // Listen for newly created campaigns from create-campaign modal/page
  useEffect(() => {
    const handleSync = () => {
      fetchAvailableCampaigns();
    };
    window.addEventListener("campaign_created", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("campaign_created", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [fetchAvailableCampaigns]);

  // Task 2: Reset Stale State on Campaign Change or File Reset
  const resetStaleUploadState = () => {
    console.log("[Lead Upload] Resetting stale upload token, preview data, and column mapping.");
    setDetectResult(null);
    setStagedCampaignId(null);
    setSelectedFile(null);
    setHasUploadedFile(false);
    setColumnMapping({ phone: "", name: "", city: "", notes: "" });
    setConfirmResult(null);
    setUploadStep(1);
  };

  const handleCampaignChange = (newCampaignId: number) => {
    console.log(`[Lead Upload] Target campaign switched to ID=${newCampaignId}. Clearing stale upload state and fetching leads.`);
    setUploadCampaignId(newCampaignId);
    resetStaleUploadState();
    setCurrentPage(1);
    loadLeads(newCampaignId, { page: 1 });
    loadStageSummary(newCampaignId, selectedUserId, startDate, endDate);
    loadCampaignAgents(newCampaignId);
  };

  // Dropdown open/close states
  const [isCampaignOpen, setIsCampaignOpen] = useState(false);
  const [campaignSearchText, setCampaignSearchText] = useState("");
  const [isAgentOpen, setIsAgentOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isDateOpen, setIsDateOpen] = useState(false);
  const [isMoreFiltersOpen, setIsMoreFiltersOpen] = useState(false);
  const [isRowsPerPageOpen, setIsRowsPerPageOpen] = useState(false);

  // Table selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Upload Leads State matching uploaded screenshot
  const [hasUploadedFile, setHasUploadedFile] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedFileInfo, setUploadedFileInfo] = useState({
    fileName: "leads_oct_2026.xlsx",
    fileSize: "1.2 MB",
    totalRows: "8,960",
    uploadedOn: "09 Oct 2026, 11:20 AM",
    uploadedBy: "Ankita Bhogade (Super Admin)",
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);

  // Step 1: Detect Columns & Column Mapping Modal State
  const [detectResult, setDetectResult] = useState<DetectColumnsResponse | null>(null);
  const [isMappingModalOpen, setIsMappingModalOpen] = useState<boolean>(false);
  const [columnMapping, setColumnMapping] = useState<{
    phone: string;
    name: string;
    city: string;
    notes: string;
  }>({
    phone: "",
    name: "",
    city: "",
    notes: "",
  });

  // Step 2: Confirm Upload & Result Modal State
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [confirmResult, setConfirmResult] = useState<ConfirmUploadResponse | null>(null);
  const [isResultModalOpen, setIsResultModalOpen] = useState<boolean>(false);

  // Assignment Tab State
  const [assignmentMode, setAssignmentMode] = useState<"round_robin" | "capacity" | "sticky">("round_robin");
  const [maxLeadsPerAgent, setMaxLeadsPerAgent] = useState<number>(50);
  const [autoAssignEnabled, setAutoAssignEnabled] = useState<boolean>(true);

  // Refs for outside click dismissals & hidden inputs
  const campaignRef = useRef<HTMLDivElement>(null);
  const agentRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);
  const rowsPerPageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (campaignRef.current && !campaignRef.current.contains(e.target as Node)) {
        setIsCampaignOpen(false);
      }
      if (agentRef.current && !agentRef.current.contains(e.target as Node)) {
        setIsAgentOpen(false);
      }
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setIsStatusOpen(false);
      }
      if (dateRef.current && !dateRef.current.contains(e.target as Node)) {
        setIsDateOpen(false);
      }
      if (rowsPerPageRef.current && !rowsPerPageRef.current.contains(e.target as Node)) {
        setIsRowsPerPageOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Status Filter Options matching technical specification
  const statusFilterOptions = [
    { label: "All Statuses", value: "All Statuses" },
    { label: "Assigned", value: "assigned" },
    { label: "Retry Pending", value: "retry_pending" },
    { label: "Connected", value: "connected" },
    { label: "Call Done", value: "call_done" },
    { label: "Disposed", value: "disposed" },
    { label: "Failed", value: "failed" },
  ];

  const datePresets = [
    "Select Date",
    "Today",
    "Yesterday",
    "Last 7 Days",
    "Last 30 Days",
    "This Month",
    "Custom Range",
  ];

  // Distinct agent options from loaded campaign agents + any additional from leads
  const agentOptions = useMemo(() => {
    const map = new Map<number, string>();
    // 1. Add all agents explicitly assigned to this campaign
    campaignAgents.forEach((a) => {
      if (a.id && a.name) {
        map.set(a.id, a.name);
      }
    });
    // 2. Supplement with any agents present in the current leads list
    adminLeads.forEach((lead) => {
      if (lead.assigned_user_id && lead.assigned_user_name) {
        if (!map.has(lead.assigned_user_id)) {
          map.set(lead.assigned_user_id, lead.assigned_user_name);
        }
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [campaignAgents, adminLeads]);

  const fallbackAgentsForReassign = useMemo(() => {
    return agentOptions.map((a) => ({
      id: a.id,
      name: a.name,
    }));
  }, [agentOptions]);

  // Selected Stage Item helper
  const selectedStageItem = useMemo(() => {
    if (selectedStageId === null || selectedStageId === "unassigned") return null;
    const fromSummary = stageSummary?.items?.find((s) => s.stage_id === Number(selectedStageId));
    if (fromSummary) return fromSummary;
    const fromStages = leadStages.find((s) => s.id === Number(selectedStageId));
    if (fromStages) {
      return {
        stage_id: fromStages.id,
        name: fromStages.name,
        color: fromStages.color || "#3B82F6",
        count: 0,
      };
    }
    return null;
  }, [selectedStageId, stageSummary, leadStages]);

  // Derived Kanban columns
  const derivedKanban = useMemo(() => {
    if (kanbanColumns) return kanbanColumns;
    return {
      assigned: {
        count: adminLeads.filter((l) => l.status === "assigned" || l.status === "dialing").length,
        leads: adminLeads.filter((l) => l.status === "assigned" || l.status === "dialing"),
      },
      retry_pending: {
        count: adminLeads.filter((l) => l.status === "retry_pending").length,
        leads: adminLeads.filter((l) => l.status === "retry_pending"),
      },
      call_done: {
        count: adminLeads.filter((l) => l.status === "call_done" || l.status === "connected" || l.status === "disposed").length,
        leads: adminLeads.filter((l) => l.status === "call_done" || l.status === "connected" || l.status === "disposed"),
      },
      failed: {
        count: adminLeads.filter((l) => l.status === "failed").length,
        leads: adminLeads.filter((l) => l.status === "failed"),
      },
    };
  }, [kanbanColumns, adminLeads]);

  // Filtered Leads based on stage, tag, and client search input
  const filteredLeads = useMemo(() => {
    let result = adminLeads;

    // Filter by Stage
    if (selectedStageId !== null && selectedStageId !== undefined && selectedStageId !== "") {
      if (selectedStageId === "unassigned") {
        result = result.filter((l) => !l.stage);
      } else {
        result = result.filter((l) => l.stage?.id === Number(selectedStageId));
      }
    }

    // Filter by Tag
    if (selectedTagId !== null && selectedTagId !== undefined) {
      result = result.filter((l) => l.tags?.some((t) => Number(t.id) === Number(selectedTagId)));
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((lead) => {
        const fullName = `${lead.first_name || ""} ${lead.last_name || ""}`.toLowerCase();
        const phone = (lead.phone || "").toLowerCase();
        const city = (lead.city || "").toLowerCase();
        const notes = (lead.notes || "").toLowerCase();
        const agent = (lead.assigned_user_name || "").toLowerCase();
        const stageName = (lead.stage?.name || "").toLowerCase();
        const tagNames = (lead.tags || []).map((t) => t.name.toLowerCase()).join(" ");
        const disposition = (lead.disposition || "").toLowerCase();
        const outcome = (lead.last_call_outcome || "").toLowerCase();
        const status = (lead.status || "").toLowerCase();
        return (
          fullName.includes(q) ||
          phone.includes(q) ||
          city.includes(q) ||
          notes.includes(q) ||
          agent.includes(q) ||
          stageName.includes(q) ||
          tagNames.includes(q) ||
          disposition.includes(q) ||
          outcome.includes(q) ||
          status.includes(q) ||
          (lead.custom_data
            ? Object.values(lead.custom_data).some(
              (val) => val !== null && val !== undefined && String(val).toLowerCase().includes(q)
            )
            : false)
        );
      });
    }

    return result;
  }, [adminLeads, selectedStageId, selectedTagId, searchQuery]);

  // Helper to resolve lead field values across custom_data and standard core properties
  const getLeadFieldValue = (lead: AdminCampaignLeadItem, fieldKey: string): any => {
    if (!lead) return "";

    // 1. Direct custom_data match
    if (
      lead.custom_data &&
      lead.custom_data[fieldKey] !== undefined &&
      lead.custom_data[fieldKey] !== null &&
      lead.custom_data[fieldKey] !== ""
    ) {
      return lead.custom_data[fieldKey];
    }

    // 2. Normalized slug match in custom_data (e.g. "first_name", "ad_source")
    const normalizedKey = (fieldKey || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
    if (
      lead.custom_data &&
      lead.custom_data[normalizedKey] !== undefined &&
      lead.custom_data[normalizedKey] !== null &&
      lead.custom_data[normalizedKey] !== ""
    ) {
      return lead.custom_data[normalizedKey];
    }

    // 3. Case-insensitive key match in custom_data
    if (lead.custom_data) {
      const matchedKey = Object.keys(lead.custom_data).find(
        (k) => k.toLowerCase().replace(/[\s-]+/g, "_") === normalizedKey
      );
      if (
        matchedKey &&
        lead.custom_data[matchedKey] !== undefined &&
        lead.custom_data[matchedKey] !== null &&
        lead.custom_data[matchedKey] !== ""
      ) {
        return lead.custom_data[matchedKey];
      }
    }

    // 4. Standard Core Lead Model attributes fallback
    switch (normalizedKey) {
      case "first_name":
      case "firstname":
        return lead.first_name || "";
      case "last_name":
      case "lastname":
      case "surname":
        return lead.last_name || "";
      case "name":
      case "lead_name":
      case "full_name":
        return (`${lead.first_name || ""} ${lead.last_name || ""}`).trim() || lead.phone || "";
      case "phone":
      case "phone_number":
      case "mobile":
      case "contact":
        return lead.phone || "";
      case "email":
      case "email_id":
      case "email_address":
        return lead.email || (lead as any).email_id || "";
      case "city":
      case "location":
      case "town":
        return lead.city || "";
      case "notes":
      case "note":
      case "remarks":
      case "comment":
      case "comments":
        return lead.notes || "";
      default:
        return (lead as any)[fieldKey] ?? (lead as any)[normalizedKey];
    }
  };

  // Active visible dynamic custom columns
  const activeVisibleFields = useMemo(() => {
    return customFieldsSchema.filter((f) => visibleCustomColumns[f.field_key] !== false);
  }, [customFieldsSchema, visibleCustomColumns]);

  // Status Badge Renderer Helper
  const renderStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case "assigned":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/25">
            Assigned
          </span>
        );
      case "dialing":
        return (
          <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/25">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
            <span>Dialing...</span>
          </span>
        );
      case "retry_pending":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/25">
            Retry Pending
          </span>
        );
      case "connected":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
            Connected
          </span>
        );
      case "call_done":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/25">
            Call Done
          </span>
        );
      case "disposed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/25">
            Disposed
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/25">
            Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
            {status || "Unknown"}
          </span>
        );
    }
  };

  // Checkbox Selection
  const allSelected =
    filteredLeads.length > 0 && selectedIds.length === filteredLeads.length;

  const handleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredLeads.map((l) => l.id));
    }
  };

  const handleToggleRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Export Leads (CSV)
  const handleExport = () => {
    if (filteredLeads.length === 0) {
      if (addToast) {
        addToast("No leads available to export. Table is currently empty.", "warning");
      }
      return;
    }

    const headers = [
      "#",
      "Lead ID",
      "Name",
      "Phone",
      "City",
      "Campaign",
      "Status",
      "Assigned Agent",
      "Attempts",
      "Last Outcome",
      "Last Sub-Reason",
      "Disposition",
      "Disposition Notes",
      "Last Called At",
      "Notes",
    ];
    const rows = filteredLeads.map((lead, idx) => [
      idx + 1,
      lead.id,
      `"${(`${lead.first_name || ""} ${lead.last_name || ""}`).trim() || lead.phone}"`,
      `"${lead.phone}"`,
      `"${lead.city || ""}"`,
      `"${lead.campaign_name || `Campaign #${lead.campaign_id || uploadCampaignId}`}"`,
      `"${lead.status}"`,
      `"${lead.assigned_user_name || "Unassigned"}"`,
      lead.attempt_count ?? 0,
      `"${lead.last_call_outcome || ""}"`,
      `"${lead.last_call_sub_reason || ""}"`,
      `"${lead.disposition || ""}"`,
      `"${(lead.disposition_notes || "").replace(/"/g, '""')}"`,
      `"${lead.last_called_at || ""}"`,
      `"${(lead.notes || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `leadlens_campaign_${uploadCampaignId}_leads_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (addToast) {
      addToast(`Exported ${filteredLeads.length} leads successfully.`, "success");
    }
  };

  // Handle File Selection (Dropzone or file dialog)
  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    const rowsEstimate = Math.max(1, Math.round(file.size / 140)).toLocaleString();
    const now = new Date();
    const dateStr =
      now.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }) +
      ", " +
      now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

    const userName = session?.user?.full_name || "Ankita Bhogade";
    const userRole = session?.user?.designation?.title || "Super Admin";

    setUploadedFileInfo({
      fileName: file.name,
      fileSize: `${sizeMb} MB`,
      totalRows: rowsEstimate,
      uploadedOn: dateStr,
      uploadedBy: `${userName} (${userRole})`,
    });
    setHasUploadedFile(true);

    if (addToast) {
      addToast(`File "${file.name}" uploaded successfully. Click "Validate Data" to detect columns.`, "success");
    }
  };

  // Download Excel / CSV Template
  const handleDownloadTemplate = () => {
    const headers = [
      "Full Name",
      "Phone Number",
      "Company",
      "Campaign",
      "Lead Source",
      "Email",
      "Notes",
    ];

    const csvContent =
      "data:text/csv;charset=utf-8," + headers.join(",") + "\n";

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "leadlens_leads_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (addToast) {
      addToast("Excel template downloaded successfully.", "success");
    }
  };

  // Step 1: Hit POST /api/v1/admin/campaigns/{id}/leads/detect-columns & Open Mapping Popup
  const handleValidateData = async () => {
    let fileToScan = selectedFile;
    if (!fileToScan) {
      const sampleCsv =
        "Customer Name,Contact Number,Email Address,City,Budget,Remarks\n" +
        "Rajesh Sharma,9876543210,rajesh@example.com,Mumbai,1.5 Cr,Looking for 3BHK\n" +
        "Pooja Verma,9123456780,pooja@example.com,Pune,85 Lakh,Immediate buyer\n" +
        "Amit Patil,9988776655,amit@example.com,Thane,2 Cr,Follow up next week\n";
      fileToScan = new File([sampleCsv], uploadedFileInfo.fileName || "leads_oct_2026.csv", {
        type: "text/csv",
      });
      setSelectedFile(fileToScan);
    }

    setIsValidating(true);
    // Task 1: Use synchronized uploadCampaignId and log it
    const targetId = uploadCampaignId;
    console.log(`[Lead Upload Step 1] Initiating detect-columns:`, {
      campaignId: targetId,
      fileName: fileToScan.name,
      fileSize: fileToScan.size,
    });

    try {
      const res = await detectLeadColumns(targetId, fileToScan);
      console.log(`[Lead Upload Step 1] detect-columns response:`, {
        campaignId: targetId,
        upload_token: res.upload_token,
        total_rows_detected: res.total_rows_detected,
        columns_detected: res.columns_detected,
        suggested_mapping: res.suggested_mapping,
      });

      // Task 1: Lock in stagedCampaignId to guarantee exact match in Step 2
      setStagedCampaignId(targetId);
      setDetectResult(res);

      // Pre-select suggestions from backend
      const suggested = res.suggested_mapping || {};
      const detected = res.columns_detected || [];

      setColumnMapping({
        phone: suggested.phone || (detected.find((c) => /phone|mobile|contact|number|cell/i.test(c)) || ""),
        name: suggested.name || (detected.find((c) => /name|first_name|customer|client/i.test(c)) || ""),
        city: suggested.city || (detected.find((c) => /city|town|location/i.test(c)) || ""),
        notes: suggested.notes || (detected.find((c) => /note|remark|comment/i.test(c)) || ""),
      });

      setUploadedFileInfo((prev) => ({
        ...prev,
        totalRows: res.total_rows_detected.toLocaleString(),
      }));

      // Open Column Mapping & Corresponding XL Data Preview popup
      setIsMappingModalOpen(true);

      if (addToast) {
        addToast(`Detected ${res.columns_detected.length} columns and ${res.total_rows_detected} rows for Campaign #${targetId}.`, "success");
      }
    } catch (err: any) {
      console.error("[Lead Upload Step 1] Error in detect-columns:", err);
      const msg =
        err?.message ||
        "Failed to scan file headers. Only .csv, .xlsx, and .xls files are supported.";
      if (addToast) {
        addToast(msg, "error");
      }
    } finally {
      setIsValidating(false);
    }
  };

  // Proceed to Step 3: Review & Import
  const handleProceedToImport = () => {
    setUploadStep(3);
  };

  // Step 2: Hit POST /api/v1/admin/campaigns/{id}/leads/confirm-upload
  const handleConfirmUpload = async () => {
    if (!detectResult) {
      if (addToast) addToast("No scan data available. Please upload and validate a file first.", "error");
      return;
    }

    // Task 1: Use the exact synchronized campaign ID from Step 1
    const activeCampaignId = stagedCampaignId || uploadCampaignId;
    const detectedCols = detectResult.columns_detected || [];

    // Task 3: Ensure exact string match from detected file headers for phone and name
    const phoneCol =
      detectedCols.find((c) => c.toLowerCase() === columnMapping.phone.toLowerCase()) ||
      detectedCols.find((c) => /phone|mobile|contact|number|cell/i.test(c)) ||
      detectedCols[0];

    const nameCol =
      detectedCols.find((c) => c.toLowerCase() === columnMapping.name.toLowerCase()) ||
      detectedCols.find((c) => /name|first_name|customer|client/i.test(c)) ||
      (detectedCols.find((c) => c !== phoneCol) || phoneCol);

    if (!phoneCol) {
      if (addToast) addToast("Phone column is mandatory for confirm upload.", "error");
      return;
    }

    if (!nameCol) {
      if (addToast) addToast("Name column is mandatory for confirm upload.", "error");
      return;
    }

    const confirmedMapping: Record<string, string> = {
      phone: phoneCol,
      name: nameCol,
    };

    // Optional fields: email, city, notes strictly from detectedCols
    const emailCol =
      detectedCols.find((c) => c.toLowerCase() === (detectResult.suggested_mapping?.email || "").toLowerCase()) ||
      detectedCols.find((c) => /email|mail/i.test(c));
    if (emailCol) {
      confirmedMapping.email = emailCol;
    }

    const cityCol =
      detectedCols.find((c) => c.toLowerCase() === columnMapping.city.toLowerCase()) ||
      detectedCols.find((c) => /city|town|location/i.test(c));
    if (cityCol) {
      confirmedMapping.city = cityCol;
    }

    const notesCol =
      detectedCols.find((c) => c.toLowerCase() === columnMapping.notes.toLowerCase()) ||
      detectedCols.find((c) => /note|remark|comment/i.test(c));
    if (notesCol) {
      confirmedMapping.notes = notesCol;
    }

    setIsConfirming(true);
    setIsImporting(true);

    // Task 4: Log campaignId and uploadToken before sending
    console.log(`[Lead Upload Step 2] Calling confirm-upload:`, {
      campaignId: activeCampaignId,
      uploadToken: detectResult.upload_token,
      confirmed_mapping: confirmedMapping,
      skip_duplicates: true,
    });

    try {
      const res = await confirmLeadUpload(activeCampaignId, {
        upload_token: detectResult.upload_token,
        confirmed_mapping: confirmedMapping as any,
        skip_duplicates: true,
      });

      console.log(`[Lead Upload Step 2] confirm-upload 201 response:`, res);

      setConfirmResult(res);
      setIsMappingModalOpen(false);
      setIsResultModalOpen(true);
      setUploadStep(1);

      // Refresh lead table with newly imported leads
      await loadLeads(activeCampaignId);

      // Task 4: Detailed summary toast on 201
      let summaryMsg = `Successfully imported ${res.successfully_imported} leads into Campaign #${res.campaign_id}.`;
      if (res.skipped_duplicates > 0) {
        summaryMsg += ` (${res.skipped_duplicates} duplicate(s) skipped)`;
      }
      if (res.invalid_rows > 0) {
        summaryMsg += ` (${res.invalid_rows} invalid row(s))`;
        if (res.invalid_row_details && res.invalid_row_details.length > 0) {
          const detailSample = res.invalid_row_details
            .slice(0, 2)
            .map((d: any) => `Row ${d.row}: ${d.reason}`)
            .join(", ");
          summaryMsg += ` [e.g. ${detailSample}]`;
        }
      }

      if (addToast) {
        addToast(summaryMsg, res.successfully_imported > 0 ? "success" : "warning");
      }
    } catch (err: any) {
      console.error("[Lead Upload Step 2] Error during confirm-upload:", err);
      const msg = err?.message || "Failed to confirm lead upload.";
      if (addToast) {
        addToast(msg, "error");
      }
    } finally {
      setIsConfirming(false);
      setIsImporting(false);
    }
  };

  // Confirm Final Import from Step 3
  const handleFinalImport = () => {
    handleConfirmUpload();
  };

  return (
    <AppShell title="Lead Management" subtitle="" hideFooter={true} fullHeight={true}>
      <div className="flex-1 flex flex-col justify-between overflow-y-auto font-['Plus_Jakarta_Sans'] pb-8">
        <div className="space-y-5">
          {/* Hero Section */}
          <div className="flex items-start space-x-3.5 pt-1">
            <div className="w-12 h-12 rounded-xl bg-[#0B1530] border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 shadow-lg shadow-blue-500/10">
              {activeTab === "upload" ? (
                <CloudUpload className="w-6 h-6 stroke-[2]" />
              ) : activeTab === "assignment" ? (
                <Sliders className="w-6 h-6 stroke-[2]" />
              ) : (
                <Users className="w-6 h-6 stroke-[2]" />
              )}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {activeTab === "upload"
                  ? "Upload Leads"
                  : activeTab === "assignment"
                    ? "Lead Assignment"
                    : "Lead Management"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                {activeTab === "upload"
                  ? "Upload Excel file to import new leads into LeadLens."
                  : activeTab === "assignment"
                    ? "Configure automatic lead distribution algorithms and agent capacity rules."
                    : "Import, organize, assign, and manage leads from one workspace."}
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center space-x-2 pt-1 border-b border-slate-800/80 pb-2">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === "all"
                ? "bg-[#131B2E] text-white border border-slate-700/70 shadow-sm"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
                }`}
            >
              All Leads
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === "upload"
                ? "bg-[#131B2E] text-white border border-slate-700/70 shadow-sm"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
                }`}
            >
              Upload Leads
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("assignment")}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${activeTab === "assignment"
                ? "bg-[#131B2E] text-white border border-slate-700/70 shadow-sm"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
                }`}
            >
              Lead Assignment
            </button>
          </div>

          {/* Tab 1: All Leads (Connected to GET /api/v1/admin/campaigns/{id}/leads) */}
          {activeTab === "all" && (
            <div className="space-y-5">
              {/* 5 Dynamic Metric Cards Row from API summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {/* 1. Total Leads */}
                <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-3.5 hover:border-slate-700/80 transition-all shadow-sm">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400 shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {formatNumber(leadSummary.total)}
                    </div>
                    <div className="text-xs text-slate-400 font-medium mt-0.5">
                      Total Leads
                    </div>
                  </div>
                </div>

                {/* 2. Assigned */}
                <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-3.5 hover:border-slate-700/80 transition-all shadow-sm">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {formatNumber(leadSummary.assigned)}
                    </div>
                    <div className="text-xs text-slate-400 font-medium mt-0.5">
                      Assigned
                    </div>
                  </div>
                </div>

                {/* 3. Retry Pending */}
                <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-3.5 hover:border-slate-700/80 transition-all shadow-sm">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {formatNumber(leadSummary.retry_pending)}
                    </div>
                    <div className="text-xs text-slate-400 font-medium mt-0.5">
                      Retry Pending
                    </div>
                  </div>
                </div>

                {/* 4. Connected */}
                <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-3.5 hover:border-slate-700/80 transition-all shadow-sm">
                  <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shrink-0">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {formatNumber(leadSummary.connected)}
                    </div>
                    <div className="text-xs text-slate-400 font-medium mt-0.5">
                      Connected Calls
                    </div>
                  </div>
                </div>

                {/* 5. Failed / Exhausted */}
                <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-3.5 hover:border-slate-700/80 transition-all shadow-sm">
                  <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {formatNumber(leadSummary.failed)}
                    </div>
                    <div className="text-xs text-slate-400 font-medium mt-0.5">
                      Failed / Unreachable
                    </div>
                  </div>
                </div>
              </div>

              {/* Stage Summary Strip from GET /api/v1/admin/lead-stage-summary */}
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-300 flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                      <span>CRM Lead Stages Overview</span>
                    </span>
                    {selectedStageId && selectedStageItem && (
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        • Stage: <strong className="text-white font-medium">{selectedStageItem.name}</strong> ({selectedStageItem.count} leads)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Reassign Option Button: Available when any specific stage is selected */}
                    {selectedStageId !== null && selectedStageId !== "unassigned" && (
                      <button
                        type="button"
                        onClick={() => setIsReassignCardOpen((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer shadow-sm ${
                          isReassignCardOpen
                            ? "bg-blue-600 text-white shadow-blue-500/25 ring-2 ring-blue-400"
                            : "bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 border border-blue-500/40 hover:border-blue-400"
                        }`}
                        title="Reassign leads from this stage to other employee(s)"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>
                          {isReassignCardOpen
                            ? "Hide Reassign Card"
                            : `Reassign Leads in ${selectedStageItem?.name || "Stage"}`}
                        </span>
                        {selectedStageItem && (
                          <span
                            className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                              selectedStageItem.count > 0
                                ? "bg-blue-500/20 text-blue-200"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            {selectedStageItem.count}
                          </span>
                        )}
                      </button>
                    )}

                    {selectedStageId && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStageId(null);
                          setIsReassignCardOpen(false);
                          setCurrentPage(1);
                          loadLeads(uploadCampaignId, { stage_id: null, page: 1 });
                        }}
                        className="text-[11px] text-blue-400 hover:text-blue-300 font-medium transition cursor-pointer"
                      >
                        Clear stage filter &times;
                      </button>
                    )}
                  </div>
                </div>

                {/* Reassign Stage Leads Card (Displays when option is clicked) */}
                {isReassignCardOpen && selectedStageId !== null && selectedStageId !== "unassigned" && (
                  <div className="pt-1 pb-1">
                    <ReassignStageLeadsCard
                      campaignId={uploadCampaignId}
                      campaignName={
                        availableCampaigns.find((c) => c.id === uploadCampaignId)?.name ||
                        `Campaign #${uploadCampaignId}`
                      }
                      stageId={
                        typeof selectedStageId === "number" && !isNaN(selectedStageId) && selectedStageId > 0
                          ? selectedStageId
                          : typeof selectedStageId === "string" && !isNaN(Number(selectedStageId)) && Number(selectedStageId) > 0
                          ? Number(selectedStageId)
                          : null
                      }
                      stageName={selectedStageItem?.name || `Stage #${selectedStageId}`}
                      stageColor={selectedStageItem?.color || "#3B82F6"}
                      stageCount={selectedStageItem?.count || 0}
                      initialFromUserId={selectedUserId}
                      allStages={leadStages}
                      fallbackAgents={fallbackAgentsForReassign}
                      onSuccess={(res) => {
                        if (addToast) {
                          addToast(res.message, "success");
                        }
                        // Instantly refresh leads list, campaign agents, and CRM stage summaries
                        if (res.target_stage_id && res.target_stage_id !== selectedStageId) {
                          setSelectedStageId(res.target_stage_id);
                          loadLeads(uploadCampaignId, { stage_id: res.target_stage_id, page: 1 });
                        } else {
                          loadLeads(uploadCampaignId);
                        }
                        loadStageSummary(uploadCampaignId, selectedUserId);
                        loadCampaignAgents(uploadCampaignId);
                        fetchAvailableCampaigns(uploadCampaignId);
                      }}
                      onClose={() => setIsReassignCardOpen(false)}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
                  {/* "All Leads" chip */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStageId(null);
                      setCurrentPage(1);
                      loadLeads(uploadCampaignId, { stage_id: null, page: 1 });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition flex items-center space-x-2 border cursor-pointer ${selectedStageId === null
                      ? "bg-blue-600/20 text-blue-400 border-blue-500/50 shadow-sm"
                      : "bg-[#0B1324] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
                      }`}
                  >
                    <span>All Leads</span>
                    <span className="px-1.5 py-0.2 rounded-md bg-white/10 text-[11px] font-mono">
                      {stageSummary?.total ?? leadSummary.total ?? 0}
                    </span>
                  </button>

                  {/* Individual Stage Chips */}
                  {(stageSummary?.items || []).map((item) => {
                    const isSelected = selectedStageId === item.stage_id;
                    const stageColor = item.color || "#3B82F6";
                    return (
                      <button
                        key={item.stage_id ?? "no-stage"}
                        type="button"
                        onClick={() => {
                          const nextVal = isSelected ? null : item.stage_id ?? "unassigned";
                          setSelectedStageId(nextVal);
                          setCurrentPage(1);
                          loadLeads(uploadCampaignId, { stage_id: nextVal, page: 1 });
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 transition flex items-center space-x-2 border cursor-pointer ${isSelected
                          ? "ring-2 ring-blue-500 shadow-md font-semibold"
                          : "hover:border-slate-700"
                          }`}
                        style={{
                          backgroundColor: `${stageColor}15`,
                          borderColor: isSelected ? stageColor : `${stageColor}35`,
                          color: isSelected ? "#FFFFFF" : stageColor,
                        }}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: stageColor }}
                        />
                        <span>{item.name}</span>
                        <span
                          className="px-1.5 py-0.2 rounded-md text-[11px] font-mono font-bold"
                          style={{
                            backgroundColor: `${stageColor}25`,
                            color: isSelected ? "#FFFFFF" : stageColor,
                          }}
                        >
                          {item.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Controls Row 1 & Row 2 */}
              <div className="space-y-3.5">
                {/* Row 1: Campaign Selector, Agent Filter, Status Filter, Stage Filter, Tag Filter, More Filters */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 flex-1">
                    {/* CAMPAIGN Filter (API Path Param) */}
                    <div className="relative" ref={campaignRef}>
                      <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1.5">
                        CAMPAIGN
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isCampaignOpen) {
                            fetchAvailableCampaigns();
                          }
                          setIsCampaignOpen(!isCampaignOpen);
                        }}
                        className="w-full bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-center justify-between transition-colors shadow-sm cursor-pointer"
                      >
                        <span className="truncate">
                          {availableCampaigns.find((c) => c.id === uploadCampaignId)?.name ||
                            (availableCampaigns.length > 0 ? availableCampaigns[0].name : "No Campaigns Found")}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </button>

                      {isCampaignOpen && (
                        <div className="absolute left-0 mt-1.5 w-72 sm:w-80 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 overflow-hidden">
                          {availableCampaigns.length > 3 && (
                            <div className="p-2 border-b border-slate-800">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="text"
                                  placeholder="Search campaigns..."
                                  value={campaignSearchText}
                                  onChange={(e) => setCampaignSearchText(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-full bg-[#080E1E] border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                                />
                              </div>
                            </div>
                          )}

                          <div className="max-h-60 overflow-y-auto divide-y divide-slate-800/40">
                            {availableCampaigns.length === 0 ? (
                              <div className="px-3.5 py-4 text-center text-xs text-slate-500">
                                No campaigns found
                              </div>
                            ) : (
                              availableCampaigns
                                .filter((opt) =>
                                  !campaignSearchText.trim() ||
                                  opt.name.toLowerCase().includes(campaignSearchText.toLowerCase()) ||
                                  String(opt.id).includes(campaignSearchText.trim())
                                )
                                .map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => {
                                      handleCampaignChange(opt.id);
                                      setIsCampaignOpen(false);
                                      setCampaignSearchText("");
                                    }}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${uploadCampaignId === opt.id
                                      ? "text-blue-400 font-semibold bg-blue-500/10"
                                      : "text-slate-300"
                                      }`}
                                  >
                                    <div className="flex flex-col min-w-0 pr-2">
                                      <span className="truncate">{opt.name}</span>
                                      <span className="text-[10px] text-slate-500 font-mono">
                                        ID: {opt.id}{opt.status ? ` • ${opt.status}` : ""}
                                      </span>
                                    </div>
                                    {uploadCampaignId === opt.id && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                                  </button>
                                ))
                            )}
                          </div>

                          <div className="border-t border-slate-800 p-1.5 bg-[#080E1E]/60">
                            <Link
                              href="/auto-dialer/campaigns/create"
                              className="w-full px-3 py-2 text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg flex items-center justify-center space-x-1.5 transition-colors font-medium"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>+ Create New Campaign</span>
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* ASSIGNED AGENT Filter (API Query Param: user_id) */}
                    <div className="relative" ref={agentRef}>
                      <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1.5">
                        ASSIGNED AGENT
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsAgentOpen(!isAgentOpen)}
                        className="w-full bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-center justify-between transition-colors shadow-sm cursor-pointer"
                      >
                        <span className="truncate">
                          {selectedUserId
                            ? agentOptions.find((a) => a.id === selectedUserId)?.name || `Agent #${selectedUserId}`
                            : "All Agents"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </button>

                      {isAgentOpen && (
                        <div className="absolute left-0 mt-1.5 w-full bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserId(null);
                              setIsAgentOpen(false);
                              setCurrentPage(1);
                              loadLeads(uploadCampaignId, { user_id: null, page: 1 });
                              loadStageSummary(uploadCampaignId, null);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedUserId === null
                              ? "text-blue-400 font-semibold bg-blue-500/10"
                              : "text-slate-300"
                              }`}
                          >
                            <span>All Agents</span>
                            {selectedUserId === null && <Check className="w-3.5 h-3.5" />}
                          </button>
                          {agentOptions.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setSelectedUserId(opt.id);
                                setIsAgentOpen(false);
                                setCurrentPage(1);
                                loadLeads(uploadCampaignId, { user_id: opt.id, page: 1 });
                                loadStageSummary(uploadCampaignId, opt.id);
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedUserId === opt.id
                                ? "text-blue-400 font-semibold bg-blue-500/10"
                                : "text-slate-300"
                                }`}
                            >
                              <span>{opt.name}</span>
                              {selectedUserId === opt.id && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* STATUS Filter (API Query Param: status) */}
                    <div className="relative" ref={statusRef}>
                      <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1.5">
                        STATUS
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsStatusOpen(!isStatusOpen)}
                        className="w-full bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-center justify-between transition-colors shadow-sm cursor-pointer"
                      >
                        <span className="truncate">
                          {statusFilterOptions.find((opt) => opt.value === selectedStatus)?.label || selectedStatus}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </button>

                      {isStatusOpen && (
                        <div className="absolute left-0 mt-1.5 w-full bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1">
                          {statusFilterOptions.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setSelectedStatus(opt.value);
                                setIsStatusOpen(false);
                                setCurrentPage(1);
                                loadLeads(uploadCampaignId, { status: opt.value, page: 1 });
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedStatus === opt.value
                                ? "text-blue-400 font-semibold bg-blue-500/10"
                                : "text-slate-300"
                                }`}
                            >
                              <span>{opt.label}</span>
                              {selectedStatus === opt.value && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* STAGE Filter (API Query Param: stage_id) */}
                    <div className="relative" ref={stageFilterRef}>
                      <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1.5">
                        STAGE
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsStageFilterOpen(!isStageFilterOpen)}
                        className="w-full bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-center justify-between transition-colors shadow-sm cursor-pointer"
                      >
                        <span className="truncate">
                          {selectedStageId === "unassigned"
                            ? "No stage"
                            : selectedStageId
                              ? leadStages.find((s) => s.id === selectedStageId)?.name || `Stage #${selectedStageId}`
                              : "All Stages"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </button>

                      {isStageFilterOpen && (
                        <div className="absolute left-0 mt-1.5 w-full bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStageId(null);
                              setIsStageFilterOpen(false);
                              setCurrentPage(1);
                              loadLeads(uploadCampaignId, { stage_id: null, page: 1 });
                            }}
                            className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedStageId === null ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                              }`}
                          >
                            <span>All Stages</span>
                            {selectedStageId === null && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStageId("unassigned");
                              setIsStageFilterOpen(false);
                              setCurrentPage(1);
                              loadLeads(uploadCampaignId, { stage_id: "unassigned", page: 1 });
                            }}
                            className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedStageId === "unassigned" ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                              }`}
                          >
                            <span>No stage (Unassigned)</span>
                            {selectedStageId === "unassigned" && <Check className="w-3.5 h-3.5" />}
                          </button>
                          {leadStages.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSelectedStageId(s.id);
                                setIsStageFilterOpen(false);
                                setCurrentPage(1);
                                loadLeads(uploadCampaignId, { stage_id: s.id, page: 1 });
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedStageId === s.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                                }`}
                            >
                              <div className="flex items-center space-x-2 truncate">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color || "#3B82F6" }} />
                                <span className="truncate">{s.name}</span>
                              </div>
                              {selectedStageId === s.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* TAG Filter (API Query Param: tag_id) */}
                    <div className="relative" ref={tagFilterRef}>
                      <label className="block text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1.5">
                        TAG
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsTagFilterOpen(!isTagFilterOpen)}
                        className="w-full bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-center justify-between transition-colors shadow-sm cursor-pointer"
                      >
                        <span className="truncate">
                          {selectedTagId
                            ? leadTags.find((t) => t.id === selectedTagId)?.name || `Tag #${selectedTagId}`
                            : "All Tags"}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </button>

                      {isTagFilterOpen && (
                        <div className="absolute left-0 mt-1.5 w-full bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1 max-h-60 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTagId(null);
                              setIsTagFilterOpen(false);
                              setCurrentPage(1);
                              loadLeads(uploadCampaignId, { tag_id: null, page: 1 });
                            }}
                            className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedTagId === null ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                              }`}
                          >
                            <span>All Tags</span>
                            {selectedTagId === null && <Check className="w-3.5 h-3.5" />}
                          </button>
                          {leadTags.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setSelectedTagId(t.id);
                                setIsTagFilterOpen(false);
                                setCurrentPage(1);
                                loadLeads(uploadCampaignId, { tag_id: t.id, page: 1 });
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-800/70 transition-colors ${selectedTagId === t.id ? "text-blue-400 font-semibold bg-blue-500/10" : "text-slate-300"
                                }`}
                            >
                              <div className="flex items-center space-x-2 truncate">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.color || "#8B5CF6" }} />
                                <span className="truncate">{t.name}</span>
                              </div>
                              {selectedTagId === t.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* More Filters Button */}
                  <div className="shrink-0 pt-1 lg:pt-0">
                    <button
                      type="button"
                      onClick={() => setIsMoreFiltersOpen(!isMoreFiltersOpen)}
                      className="w-full sm:w-auto bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white flex items-center justify-center space-x-2 transition-colors shadow-sm cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5 text-slate-400" />
                      <span>Advanced Filters &rarr;</span>
                    </button>
                  </div>
                </div>

                {/* Row 2: Date Filter, Search Input, Refresh, View Toggle (List vs Kanban), and Action Buttons */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                    {/* Themed Custom Date Range Picker */}
                    <ThemedDateRangePicker
                      startDate={startDate}
                      endDate={endDate}
                      onChange={(start, end) => {
                        setStartDate(start);
                        setEndDate(end);
                        setCurrentPage(1);
                        loadLeads(uploadCampaignId, { start_date: start, end_date: end, page: 1 });
                        loadStageSummary(uploadCampaignId, selectedUserId, start, end);
                      }}
                      placeholder="Filter leads by date..."
                      align="left"
                    />

                    {/* Search Input */}
                    <div className="flex items-center space-x-2 flex-1 max-w-lg">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search leads by name, phone, city, notes, or agent..."
                          className="w-full bg-[#0B1324] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60 transition-colors shadow-inner"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Refresh Button */}
                      <button
                        type="button"
                        onClick={() => {
                          loadLeads(uploadCampaignId);
                          loadStageSummary(uploadCampaignId, selectedUserId, startDate, endDate);
                        }}
                        disabled={isLoadingLeads}
                        className="p-2.5 rounded-xl bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                        title="Refresh Leads Data"
                      >
                        <RefreshCw className={`w-4 h-4 ${isLoadingLeads ? "animate-spin text-blue-400" : ""}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 shrink-0">
                    {/* View Switcher: List Table vs Kanban */}
                    <div className="flex items-center bg-[#0B1324] border border-slate-800 rounded-xl p-1 shrink-0 shadow-inner">
                      <button
                        type="button"
                        onClick={() => {
                          setLayoutView("list");
                          loadLeads(uploadCampaignId, { view: "list" });
                        }}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${layoutView === "list"
                          ? "bg-[#1D68FE] text-white shadow-sm"
                          : "text-slate-400 hover:text-white hover:bg-slate-800/40"
                          }`}
                      >
                        <LayoutList className="w-3.5 h-3.5" />
                        <span>Table</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLayoutView("kanban");
                          loadLeads(uploadCampaignId, { view: "kanban" });
                        }}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${layoutView === "kanban"
                          ? "bg-[#1D68FE] text-white shadow-sm"
                          : "text-slate-400 hover:text-white hover:bg-slate-800/40"
                          }`}
                      >
                        <Kanban className="w-3.5 h-3.5" />
                        <span>Kanban</span>
                      </button>
                    </div>

                    {/* Columns Customizer Popover */}
                    {customFieldsSchema.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsColumnPickerOpen(!isColumnPickerOpen)}
                          className="bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:text-white flex items-center space-x-2 transition-colors shadow-sm cursor-pointer shrink-0"
                        >
                          <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Columns</span>
                          <span className="w-4 h-4 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[10px] flex items-center justify-center font-bold">
                            {activeVisibleFields.length}
                          </span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </button>

                        {isColumnPickerOpen && (
                          <div className="absolute right-0 mt-2 w-72 bg-[#081023] border border-slate-700/90 rounded-2xl p-3.5 shadow-2xl z-40 animate-in fade-in zoom-in-95 space-y-2.5">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                              <span className="text-xs font-bold text-white flex items-center space-x-1.5">
                                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                                <span>Toggle Custom Columns</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setIsColumnPickerOpen(false)}
                                className="text-slate-400 hover:text-white"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                              {customFieldsSchema.map((field) => (
                                <label
                                  key={field.field_key}
                                  className="flex items-center space-x-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-800/60 cursor-pointer text-xs border border-transparent hover:border-slate-800 transition"
                                >
                                  <input
                                    type="checkbox"
                                    checked={visibleCustomColumns[field.field_key] !== false}
                                    onChange={(e) =>
                                      setVisibleCustomColumns((prev) => ({
                                        ...prev,
                                        [field.field_key]: e.target.checked,
                                      }))
                                    }
                                    className="rounded border-slate-700 text-cyan-500 focus:ring-0 cursor-pointer"
                                  />
                                  <div className="flex-1 truncate">
                                    <span className="text-slate-200 block truncate font-medium">
                                      {field.label}
                                    </span>
                                    <span className="text-[10px] text-slate-500 font-mono block">
                                      {field.field_key}
                                    </span>
                                  </div>
                                  {!field.is_visible_to_agent && (
                                    <span title="Admin Only (Hidden from Telecaller)">
                                      <EyeOff className="w-3 h-3 text-amber-400 shrink-0" />
                                    </span>
                                  )}
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Export Button */}
                    <button
                      type="button"
                      onClick={handleExport}
                      className="bg-[#0B1324] hover:bg-[#0E1A33] border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-center space-x-2 transition-colors shadow-sm cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      <span>Export</span>
                    </button>

                    {/* Import Leads Button */}
                    <button
                      type="button"
                      onClick={() => setActiveTab("upload")}
                      className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-semibold rounded-xl px-4 py-2.5 text-xs flex items-center justify-center space-x-2 transition-all shadow-md shadow-blue-500/20 cursor-pointer shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Import Leads (.xlsx)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* View 1: List View (Default) */}
              {layoutView === "list" && (
                <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl flex flex-col">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0B1324]/70 border-b border-slate-800/90 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          <th className="py-3.5 px-4 w-10 text-center">
                            <input
                              type="checkbox"
                              checked={allSelected}
                              onChange={handleSelectAll}
                              disabled={filteredLeads.length === 0}
                              className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer disabled:opacity-40"
                            />
                          </th>
                          <th className="py-3.5 px-3 w-10 text-slate-400">#</th>
                          <th className="py-3.5 px-4">NAME</th>
                          <th className="py-3.5 px-4">PHONE</th>
                          <th className="py-3.5 px-4">STAGE</th>
                          <th className="py-3.5 px-4">TAGS</th>
                          <th className="py-3.5 px-4 text-center">REMARKS</th>
                          <th className="py-3.5 px-4">CITY</th>
                          {/* Dynamic Custom Column Headers */}
                          {activeVisibleFields.map((field) => (
                            <th key={field.field_key} className="py-3.5 px-4 whitespace-nowrap text-cyan-300">
                              <div className="flex items-center space-x-1.5">
                                <span>{field.label.toUpperCase()}</span>
                                {!field.is_visible_to_agent && (
                                  <span title="Confidential / Admin Only (Hidden from Telecaller)">
                                    <EyeOff className="w-3 h-3 text-amber-400" />
                                  </span>
                                )}
                              </div>
                            </th>
                          ))}
                          <th className="py-3.5 px-4">STATUS</th>
                          <th className="py-3.5 px-4">ASSIGNED AGENT</th>
                          <th className="py-3.5 px-4 text-center">ATTEMPTS</th>
                          <th className="py-3.5 px-4">DISPOSITION / OUTCOME</th>
                          <th className="py-3.5 px-4">LAST ACTIVITY</th>
                          <th className="py-3.5 px-4 text-center">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-xs">
                        {filteredLeads.length === 0 ? (
                          <tr>
                            <td colSpan={14 + activeVisibleFields.length} className="py-24 text-center">
                              <div className="flex flex-col items-center justify-center max-w-md mx-auto px-4">
                                <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4 shadow-inner">
                                  <FolderOpen className="w-7 h-7 stroke-[1.8]" />
                                </div>
                                <h3 className="text-base font-semibold text-white mb-1.5">
                                  No Leads Available
                                </h3>
                                <p className="text-xs text-slate-400 text-center leading-relaxed mb-4">
                                  There are currently no leads in {availableCampaigns.find((c) => c.id === uploadCampaignId)?.name || `Campaign #${uploadCampaignId}`} matching your filter criteria. You can import contacts using the &quot;Upload Leads&quot; tab or change your filters.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab("upload")}
                                  className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload Leads to this Campaign</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredLeads.map((lead, index) => {
                            const isSelected = selectedIds.includes(lead.id);
                            const leadName = `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || lead.phone;
                            return (
                              <tr
                                key={lead.id}
                                className={`hover:bg-slate-800/30 transition-colors ${isSelected ? "bg-blue-500/5" : ""
                                  }`}
                              >
                                <td className="py-3.5 px-4 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => handleToggleRow(lead.id)}
                                    className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                                  />
                                </td>
                                <td className="py-3.5 px-3 text-slate-400 font-mono text-[11px]">
                                  {(currentPage - 1) * rowsPerPage + index + 1}
                                </td>
                                <td className="py-3.5 px-4">
                                  <div
                                    onClick={() => {
                                      setSelectedLeadDetail(lead);
                                      setDrawerInitialTab("details");
                                    }}
                                    className="cursor-pointer group flex flex-col"
                                  >
                                    <div className="flex items-center space-x-1.5">
                                      <span className="font-semibold text-white group-hover:text-blue-400 transition-colors">
                                        {leadName}
                                      </span>
                                      {lead.dialer_blocked && (
                                        <span
                                          title="Blocked from auto-dialing"
                                          className="inline-flex items-center text-rose-400"
                                        >
                                          <PhoneOff className="w-3.5 h-3.5" />
                                        </span>
                                      )}
                                    </div>
                                    {lead.notes && (
                                      <span className="text-[10px] text-slate-500 truncate max-w-[200px]" title={lead.notes}>
                                        {lead.notes}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-slate-300 text-[11px] whitespace-nowrap">
                                  {lead.phone}
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {(() => {
                                    const sid = lead.stage?.id ?? lead.stage_id ?? (lead as any)?.stage_id;
                                    const effectiveStage = lead.stage || (sid ? leadStages.find((s) => s.id === sid) : null);
                                    return effectiveStage ? (
                                      <span
                                        className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                                        style={{
                                          backgroundColor: `${effectiveStage.color || "#3B82F6"}18`,
                                          borderColor: `${effectiveStage.color || "#3B82F6"}40`,
                                          color: effectiveStage.color || "#60A5FA",
                                        }}
                                      >
                                        <span
                                          className="w-2 h-2 rounded-full"
                                          style={{ backgroundColor: effectiveStage.color || "#3B82F6" }}
                                        />
                                        <span>{effectiveStage.name}</span>
                                      </span>
                                    ) : (
                                      <span className="text-slate-500 text-xs italic">No stage</span>
                                    );
                                  })()}
                                </td>
                                <td className="py-3.5 px-4">
                                  {lead.tags && lead.tags.length > 0 ? (
                                    <div className="flex flex-wrap items-center gap-1">
                                      {lead.tags.slice(0, 2).map((t) => (
                                        <span
                                          key={t.id}
                                          className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium border"
                                          style={{
                                            backgroundColor: `${t.color || "#8B5CF6"}15`,
                                            borderColor: `${t.color || "#8B5CF6"}30`,
                                            color: t.color || "#C4B5FD",
                                          }}
                                        >
                                          <span
                                            className="w-1.5 h-1.5 rounded-full"
                                            style={{ backgroundColor: t.color || "#8B5CF6" }}
                                          />
                                          <span>{t.name}</span>
                                        </span>
                                      ))}
                                      {lead.tags.length > 2 && (
                                        <span
                                          className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700"
                                          title={lead.tags.slice(2).map((t) => t.name).join(", ")}
                                        >
                                          +{lead.tags.length - 2}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-slate-600 text-xs">—</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedLeadDetail(lead);
                                      setDrawerInitialTab("activity");
                                    }}
                                    className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-all cursor-pointer group ${(lead.remarks_count ?? 0) > 0
                                      ? "bg-blue-500/10 hover:bg-blue-500/25 text-blue-300 border-blue-500/30 hover:border-blue-400/50 shadow-sm shadow-blue-500/10"
                                      : "bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-700/60"
                                      }`}
                                    title={
                                      lead.last_remark
                                        ? `Remark by ${lead.last_remark.author_name}: "${lead.last_remark.body}"\nClick to view full timeline & remarks`
                                        : "Click to add or view remarks"
                                    }
                                  >
                                    <MessageSquare
                                      className={`w-3 h-3 transition-colors ${(lead.remarks_count ?? 0) > 0
                                        ? "text-blue-400 group-hover:text-blue-300"
                                        : "text-slate-500 group-hover:text-slate-300"
                                        }`}
                                    />
                                    <span className="font-semibold">{lead.remarks_count ?? 0}</span>
                                  </button>
                                </td>
                                <td className="py-3.5 px-4 text-slate-300">
                                  {lead.city || "—"}
                                </td>
                                {/* Dynamic Custom Column Cells */}
                                {activeVisibleFields.map((field) => {
                                  const val = getLeadFieldValue(lead, field.field_key);
                                  return (
                                    <td key={field.field_key} className="py-3.5 px-4 whitespace-nowrap text-slate-300">
                                      {val !== undefined && val !== null && val !== "" ? (
                                        field.field_type === "boolean" ? (
                                          val ? (
                                            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold border border-emerald-500/20">
                                              Yes
                                            </span>
                                          ) : (
                                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-semibold">
                                              No
                                            </span>
                                          )
                                        ) : (
                                          <span className="font-mono text-[11px] text-slate-200">{String(val)}</span>
                                        )
                                      ) : (
                                        <span className="text-slate-600">—</span>
                                      )}
                                    </td>
                                  );
                                })}
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {renderStatusBadge(lead.status)}
                                </td>
                                <td className="py-3.5 px-4">
                                  {lead.assigned_user_name ? (
                                    <div className="flex items-center space-x-2">
                                      <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-[10px] shrink-0">
                                        {lead.assigned_user_name.charAt(0)}
                                      </div>
                                      <span className="text-slate-200 text-xs truncate max-w-[130px]">
                                        {lead.assigned_user_name}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-500 text-[11px] italic">Unassigned</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-center font-mono">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700/60">
                                    {lead.attempt_count ?? 0} {lead.attempt_count === 1 ? "dial" : "dials"}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4">
                                  {lead.disposition ? (
                                    <div className="flex flex-col space-y-0.5">
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-500/10 text-purple-300 border border-purple-500/25 w-fit">
                                        {lead.disposition}
                                      </span>
                                      {lead.disposition_notes && (
                                        <span className="text-[10px] text-slate-500 truncate max-w-[180px]" title={lead.disposition_notes}>
                                          {lead.disposition_notes}
                                        </span>
                                      )}
                                    </div>
                                  ) : lead.last_call_outcome ? (
                                    <div className="flex items-center space-x-1.5 text-xs">
                                      <span className="text-slate-300 capitalize">{lead.last_call_outcome}</span>
                                      {lead.last_call_sub_reason && (
                                        <span className="text-slate-500 text-[10px]">({lead.last_call_sub_reason})</span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-slate-500 text-xs">—</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                                  {lead.last_called_at ? (
                                    <div>
                                      <div>{new Date(lead.last_called_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</div>
                                      <div className="text-[10px] text-slate-500">
                                        {new Date(lead.last_called_at).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-slate-500">Never called</span>
                                  )}
                                  {lead.retry_after && (
                                    <div className="text-[10px] text-amber-400 font-mono mt-0.5">
                                      Retry: {new Date(lead.retry_after).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedLeadDetail(lead)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="View Full Lead Sheet"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Table Pagination Bar */}
                  <div className="border-t border-slate-800/80 bg-[#0B1324]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
                    <div>
                      {totalCount === 0 ? (
                        <span>Showing 0–0 of 0 leads</span>
                      ) : (
                        <span>
                          Showing {(currentPage - 1) * rowsPerPage + 1}–
                          {Math.min(currentPage * rowsPerPage, totalCount)} of{" "}
                          {totalCount} leads
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-4">
                      {/* Page Numbers */}
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          disabled={currentPage <= 1 || isLoadingLeads}
                          onClick={() => {
                            const prevP = Math.max(1, currentPage - 1);
                            setCurrentPage(prevP);
                            loadLeads(uploadCampaignId, { page: prevP });
                          }}
                          className="w-7 h-7 rounded-lg border border-slate-800 bg-[#0B1324] hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>

                        <span className="px-3 py-1 rounded-lg bg-[#1D68FE] text-white font-semibold text-xs shadow-sm">
                          {currentPage} / {Math.max(1, Math.ceil(totalCount / rowsPerPage))}
                        </span>

                        <button
                          type="button"
                          disabled={currentPage >= Math.ceil(totalCount / rowsPerPage) || isLoadingLeads}
                          onClick={() => {
                            const nextP = Math.min(Math.ceil(totalCount / rowsPerPage), currentPage + 1);
                            setCurrentPage(nextP);
                            loadLeads(uploadCampaignId, { page: nextP });
                          }}
                          className="w-7 h-7 rounded-lg border border-slate-800 bg-[#0B1324] hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Rows Per Page */}
                      <div className="relative" ref={rowsPerPageRef}>
                        <button
                          type="button"
                          onClick={() => setIsRowsPerPageOpen(!isRowsPerPageOpen)}
                          className="flex items-center space-x-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          <span>Rows per page</span>
                          <span className="font-semibold text-white px-2 py-0.5 rounded bg-[#0B1324] border border-slate-800">
                            {rowsPerPage}
                          </span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isRowsPerPageOpen && (
                          <div className="absolute right-0 bottom-full mb-1.5 w-24 bg-[#0B1324] border border-slate-700/80 rounded-xl shadow-2xl z-30 py-1">
                            {[10, 20, 50, 100].map((val) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() => {
                                  setRowsPerPage(val);
                                  setCurrentPage(1);
                                  setIsRowsPerPageOpen(false);
                                  loadLeads(uploadCampaignId, { page_size: val, page: 1 });
                                }}
                                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-800/70 transition-colors cursor-pointer ${rowsPerPage === val
                                  ? "text-blue-400 font-bold bg-blue-500/10"
                                  : "text-slate-300"
                                  }`}
                              >
                                {val}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* View 2: Kanban View (Grouped by Progression Stages from API) */}
              {layoutView === "kanban" && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {/* Column 1: Assigned & Queued */}
                  <div className="bg-[#080E1E] border border-blue-500/20 rounded-2xl flex flex-col h-[700px] overflow-hidden shadow-lg">
                    <div className="p-3.5 border-b border-slate-800/80 bg-[#0B1324]/80 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50" />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Assigned & Queued</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30">
                        {derivedKanban.assigned.count}
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-3">
                      {derivedKanban.assigned.leads.length === 0 ? (
                        <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-xs">
                          No leads in queue
                        </div>
                      ) : (
                        derivedKanban.assigned.leads.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => setSelectedLeadDetail(lead)}
                            className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 hover:border-blue-500/50 hover:bg-[#0E1A33] transition-all cursor-pointer shadow-sm space-y-2 group"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <h5 className="text-xs font-bold text-white group-hover:text-blue-400 transition-colors">
                                  {`${lead.first_name} ${lead.last_name || ""}`.trim() || lead.phone}
                                </h5>
                                <span className="text-[11px] font-mono text-slate-400 mt-0.5 block">{lead.phone}</span>
                              </div>
                              {renderStatusBadge(lead.status)}
                            </div>
                            {lead.city && (
                              <span className="text-[10px] text-slate-400 flex items-center space-x-1">
                                <Building className="w-3 h-3 text-slate-500" />
                                <span>{lead.city}</span>
                              </span>
                            )}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px] text-slate-400">
                              <span>{lead.assigned_user_name || "Unassigned"}</span>
                              <span className="font-mono">{lead.attempt_count ?? 0} dials</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Column 2: Retry Pending */}
                  <div className="bg-[#080E1E] border border-amber-500/20 rounded-2xl flex flex-col h-[700px] overflow-hidden shadow-lg">
                    <div className="p-3.5 border-b border-slate-800/80 bg-[#0B1324]/80 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50" />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Retry Pending</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        {derivedKanban.retry_pending.count}
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-3">
                      {derivedKanban.retry_pending.leads.length === 0 ? (
                        <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-xs">
                          No retry leads in cooldown
                        </div>
                      ) : (
                        derivedKanban.retry_pending.leads.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => setSelectedLeadDetail(lead)}
                            className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 hover:border-amber-500/50 hover:bg-[#0E1A33] transition-all cursor-pointer shadow-sm space-y-2 group"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <h5 className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors">
                                  {`${lead.first_name} ${lead.last_name || ""}`.trim() || lead.phone}
                                </h5>
                                <span className="text-[11px] font-mono text-slate-400 mt-0.5 block">{lead.phone}</span>
                              </div>
                              {renderStatusBadge(lead.status)}
                            </div>
                            {lead.last_call_sub_reason && (
                              <div className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded w-fit">
                                Reason: {lead.last_call_sub_reason}
                              </div>
                            )}
                            {lead.retry_after && (
                              <div className="text-[10px] text-amber-300 font-mono flex items-center space-x-1">
                                <Clock className="w-3 h-3 text-amber-400" />
                                <span>Cooldown: {new Date(lead.retry_after).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                            )}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px] text-slate-400">
                              <span>{lead.assigned_user_name || "Unassigned"}</span>
                              <span className="font-mono">{lead.attempt_count ?? 0} attempts</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Column 3: Call Concluded / Connected */}
                  <div className="bg-[#080E1E] border border-emerald-500/20 rounded-2xl flex flex-col h-[700px] overflow-hidden shadow-lg">
                    <div className="p-3.5 border-b border-slate-800/80 bg-[#0B1324]/80 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Call Concluded</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {derivedKanban.call_done.count}
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-3">
                      {derivedKanban.call_done.leads.length === 0 ? (
                        <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-xs">
                          No concluded calls
                        </div>
                      ) : (
                        derivedKanban.call_done.leads.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => setSelectedLeadDetail(lead)}
                            className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 hover:border-emerald-500/50 hover:bg-[#0E1A33] transition-all cursor-pointer shadow-sm space-y-2 group"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <h5 className="text-xs font-bold text-white group-hover:text-emerald-400 transition-colors">
                                  {`${lead.first_name} ${lead.last_name || ""}`.trim() || lead.phone}
                                </h5>
                                <span className="text-[11px] font-mono text-slate-400 mt-0.5 block">{lead.phone}</span>
                              </div>
                              {renderStatusBadge(lead.status)}
                            </div>
                            {lead.disposition && (
                              <span className="inline-block text-[10px] text-purple-300 bg-purple-500/15 border border-purple-500/25 px-2 py-0.5 rounded">
                                {lead.disposition}
                              </span>
                            )}
                            {lead.disposition_notes && (
                              <p className="text-[10px] text-slate-400 line-clamp-2">
                                &ldquo;{lead.disposition_notes}&rdquo;
                              </p>
                            )}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px] text-slate-400">
                              <span>{lead.assigned_user_name || "Unassigned"}</span>
                              <span>{lead.last_called_at ? new Date(lead.last_called_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "Concluded"}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Column 4: Failed / Exhausted */}
                  <div className="bg-[#080E1E] border border-rose-500/20 rounded-2xl flex flex-col h-[700px] overflow-hidden shadow-lg">
                    <div className="p-3.5 border-b border-slate-800/80 bg-[#0B1324]/80 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/50" />
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Failed / Exhausted</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                        {derivedKanban.failed.count}
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-3">
                      {derivedKanban.failed.leads.length === 0 ? (
                        <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-xs">
                          No failed leads
                        </div>
                      ) : (
                        derivedKanban.failed.leads.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => setSelectedLeadDetail(lead)}
                            className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800 hover:border-rose-500/50 hover:bg-[#0E1A33] transition-all cursor-pointer shadow-sm space-y-2 group"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <h5 className="text-xs font-bold text-white group-hover:text-rose-400 transition-colors">
                                  {`${lead.first_name} ${lead.last_name || ""}`.trim() || lead.phone}
                                </h5>
                                <span className="text-[11px] font-mono text-slate-400 mt-0.5 block">{lead.phone}</span>
                              </div>
                              {renderStatusBadge(lead.status)}
                            </div>
                            {lead.last_call_sub_reason && (
                              <span className="inline-block text-[10px] text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded">
                                Reason: {lead.last_call_sub_reason}
                              </span>
                            )}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px] text-slate-400">
                              <span>{lead.assigned_user_name || "Unassigned"}</span>
                              <span className="font-mono text-rose-400">{lead.attempt_count ?? 0} max retries</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Upload Leads (3-Step Frappe-Style Dynamic Import Wizard) */}
          {activeTab === "upload" && (
            <div className="max-w-5xl mx-auto space-y-6">
              {/* Campaign Destination Selector */}
              <div className="bg-[#081023] border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Select Target Campaign
                    </div>
                    <p className="text-xs text-slate-400">
                      Choose which campaign will receive the imported leads and dynamic schema.
                    </p>
                  </div>
                </div>

                <div className="relative min-w-[260px]">
                  <select
                    value={uploadCampaignId}
                    onChange={(e) => {
                      const newId = Number(e.target.value);
                      setUploadCampaignId(newId);
                      loadLeads(newId);
                    }}
                    className="w-full bg-[#050C1A] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-500/60 font-semibold cursor-pointer [color-scheme:dark]"
                  >
                    {availableCampaigns.length === 0 ? (
                      <option value="">No campaigns available</option>
                    ) : (
                      availableCampaigns.map((camp) => (
                        <option key={camp.id} value={camp.id}>
                          {camp.name} (#{camp.id})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Frappe-Style Dynamic Excel Wizard */}
              <FrappeLeadImportModal
                inlineMode={true}
                campaignId={uploadCampaignId}
                campaignName={availableCampaigns.find((c) => c.id === uploadCampaignId)?.name}
                onImportSuccess={() => {
                  loadLeads(uploadCampaignId);
                  if (addToast) addToast("Leads successfully imported!", "success");
                }}
              />
            </div>
          )}

          {/* Tab 3: Lead Assignment */}
          {activeTab === "assignment" && (
            <div className="space-y-6 max-w-4xl">
              <div className="bg-[#080E1E] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-white mb-1">
                    Lead Distribution & Assignment Rules
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Configure how incoming and imported leads are automatically routed to calling agents.
                  </p>
                </div>

                <div className="space-y-5">
                  {/* Assignment Strategy */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">
                      Distribution Algorithm
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => setAssignmentMode("round_robin")}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${assignmentMode === "round_robin"
                          ? "border-blue-500 bg-blue-500/10 shadow-sm"
                          : "border-slate-800 bg-[#0B1324] hover:border-slate-700"
                          }`}
                      >
                        <div className="font-semibold text-xs text-white mb-1">
                          Round-Robin
                        </div>
                        <div className="text-[11px] text-slate-400 leading-relaxed">
                          Evenly cycles leads one-by-one to every active agent on the campaign.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAssignmentMode("capacity")}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${assignmentMode === "capacity"
                          ? "border-blue-500 bg-blue-500/10 shadow-sm"
                          : "border-slate-800 bg-[#0B1324] hover:border-slate-700"
                          }`}
                      >
                        <div className="font-semibold text-xs text-white mb-1">
                          Agent Capacity
                        </div>
                        <div className="text-[11px] text-slate-400 leading-relaxed">
                          Routes new leads dynamically to agents with the fewest pending calls.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAssignmentMode("sticky")}
                        className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${assignmentMode === "sticky"
                          ? "border-blue-500 bg-blue-500/10 shadow-sm"
                          : "border-slate-800 bg-[#0B1324] hover:border-slate-700"
                          }`}
                      >
                        <div className="font-semibold text-xs text-white mb-1">
                          Sticky Agent
                        </div>
                        <div className="text-[11px] text-slate-400 leading-relaxed">
                          Keeps follow-ups assigned to the same agent who made the previous call.
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Max Leads per Agent */}
                  <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Daily Lead Limit per Agent
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Prevent agent overload by capping maximum assigned leads per day.
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        min="10"
                        max="500"
                        value={maxLeadsPerAgent}
                        onChange={(e) => setMaxLeadsPerAgent(Number(e.target.value))}
                        className="w-24 bg-[#080E1E] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white text-center font-mono"
                      />
                      <span className="text-xs text-slate-400">leads/day</span>
                    </div>
                  </div>

                  {/* Auto-Assignment Toggle */}
                  <div className="bg-[#0B1324] border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Automatic Immediate Assignment
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Automatically assign newly uploaded leads immediately upon import.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAutoAssignEnabled(!autoAssignEnabled)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${autoAssignEnabled ? "bg-blue-600" : "bg-slate-700"
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${autoAssignEnabled ? "translate-x-6" : "translate-x-1"
                          }`}
                      />
                    </button>
                  </div>

                  {/* Save Settings */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (addToast) {
                          addToast("Lead assignment rules saved successfully.", "success");
                        }
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs font-semibold transition-all shadow-md shadow-blue-500/20 cursor-pointer"
                    >
                      Save Assignment Rules
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Column Mapping & Corresponding XL Data Preview Modal */}
        {isMappingModalOpen && detectResult && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-800 bg-[#0B1324]/90 flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#107C41] to-[#00A859] flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white font-bold text-base shrink-0">
                    X
                  </div>
                  <div>
                    <div className="flex items-center space-x-2.5">
                      <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                        Map Spreadsheet Columns
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        {detectResult.total_rows_detected} Rows Detected
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      File: <strong className="text-slate-200">{uploadedFileInfo.fileName}</strong> &bull; Match Excel headers with LeadLens fields.
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <span className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Token: {detectResult.upload_token.slice(0, 14)}...</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMappingModalOpen(false);
                      resetStaleUploadState();
                    }}
                    className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Body: Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
                {/* Section 1: Default System Field -> Excel Column Mapping Detected */}
                <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                        <span>1. Default Column Mapping Detected</span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {detectResult.columns_detected.length} columns detected in spreadsheet. Automatically matched with LeadLens system fields.
                      </p>
                    </div>
                    <span className="text-[11px] text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg w-fit flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Default Mapping Active</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                    {/* Field: Phone (Required) */}
                    <div className="bg-[#080E1E] border border-emerald-500/30 rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center space-x-1.5 text-slate-200">
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Phone Number</span>
                        </span>
                        <span className="text-[10px] text-emerald-400 font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                          Required
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-[#0B1324] border border-slate-700/60 rounded-lg px-3 py-2">
                        <div className="flex items-center space-x-2 truncate">
                          <span className="text-slate-500 text-xs font-mono">&rarr;</span>
                          <span className="text-xs font-bold text-white truncate">
                            {columnMapping.phone || "Not Detected"}
                          </span>
                        </div>
                        {columnMapping.phone ? (
                          <span className="flex items-center space-x-1 text-[10px] text-emerald-400 font-medium shrink-0 ml-2">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Detected</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-rose-400 font-medium shrink-0 ml-2">
                            Missing
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Auto-dialer primary contact number
                      </p>
                    </div>

                    {/* Field: Name */}
                    <div className="bg-[#080E1E] border border-blue-500/20 rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center space-x-1.5 text-slate-200">
                          <Users className="w-3.5 h-3.5 text-blue-400" />
                          <span>Customer Name</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium px-1.5 py-0.5 rounded bg-slate-800">
                          Recommended
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-[#0B1324] border border-slate-700/60 rounded-lg px-3 py-2">
                        <div className="flex items-center space-x-2 truncate">
                          <span className="text-slate-500 text-xs font-mono">&rarr;</span>
                          <span className="text-xs font-bold text-white truncate">
                            {columnMapping.name || "Not Detected"}
                          </span>
                        </div>
                        {columnMapping.name ? (
                          <span className="flex items-center space-x-1 text-[10px] text-blue-400 font-medium shrink-0 ml-2">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Detected</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-medium shrink-0 ml-2">
                            Not in file
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Lead contact full name
                      </p>
                    </div>

                    {/* Field: City */}
                    <div className="bg-[#080E1E] border border-purple-500/20 rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center space-x-1.5 text-slate-200">
                          <Building className="w-3.5 h-3.5 text-purple-400" />
                          <span>City / Location</span>
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">
                          Optional
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-[#0B1324] border border-slate-700/60 rounded-lg px-3 py-2">
                        <div className="flex items-center space-x-2 truncate">
                          <span className="text-slate-500 text-xs font-mono">&rarr;</span>
                          <span className="text-xs font-bold text-white truncate">
                            {columnMapping.city || "Not Detected"}
                          </span>
                        </div>
                        {columnMapping.city ? (
                          <span className="flex items-center space-x-1 text-[10px] text-purple-400 font-medium shrink-0 ml-2">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Detected</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-medium shrink-0 ml-2">
                            Not in file
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Geographic territory grouping
                      </p>
                    </div>

                    {/* Field: Notes */}
                    <div className="bg-[#080E1E] border border-amber-500/20 rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center space-x-1.5 text-slate-200">
                          <FileText className="w-3.5 h-3.5 text-amber-400" />
                          <span>Notes / Remarks</span>
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">
                          Optional
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-[#0B1324] border border-slate-700/60 rounded-lg px-3 py-2">
                        <div className="flex items-center space-x-2 truncate">
                          <span className="text-slate-500 text-xs font-mono">&rarr;</span>
                          <span className="text-xs font-bold text-white truncate">
                            {columnMapping.notes || "Not Detected"}
                          </span>
                        </div>
                        {columnMapping.notes ? (
                          <span className="flex items-center space-x-1 text-[10px] text-amber-400 font-medium shrink-0 ml-2">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Detected</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-medium shrink-0 ml-2">
                            Not in file
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Agent caller notes / prompt
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 2: Corresponding XL Data Preview Table */}
                <div className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                        <span>2. Corresponding Spreadsheet Data Preview</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300">
                          First {detectResult.preview_rows.length} Rows from Excel
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Each column header shows which field it maps to. Check sample rows below to verify alignment.
                      </p>
                    </div>
                  </div>

                  <div className="border border-slate-800 rounded-xl overflow-x-auto bg-[#080E1E]">
                    <table className="w-full text-left border-collapse text-xs min-w-[650px]">
                      <thead>
                        <tr className="bg-[#0B1324] border-b border-slate-800">
                          <th className="py-3 px-3.5 w-10 text-slate-500 font-mono text-[11px]">#</th>
                          {detectResult.columns_detected.map((col) => {
                            const isPhone = columnMapping.phone === col;
                            const isName = columnMapping.name === col;
                            const isCity = columnMapping.city === col;
                            const isNotes = columnMapping.notes === col;
                            return (
                              <th key={col} className="py-3 px-4 text-left font-semibold text-slate-200">
                                <div className="flex flex-col space-y-1">
                                  <span className="text-xs text-white font-bold">{col}</span>
                                  {isPhone && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 w-fit">
                                      &rarr; phone
                                    </span>
                                  )}
                                  {isName && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30 w-fit">
                                      &rarr; name
                                    </span>
                                  )}
                                  {isCity && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-500/15 text-purple-400 border border-purple-500/30 w-fit">
                                      &rarr; city
                                    </span>
                                  )}
                                  {isNotes && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30 w-fit">
                                      &rarr; notes
                                    </span>
                                  )}
                                  {!isPhone && !isName && !isCity && !isNotes && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-500 w-fit">
                                      Unmapped
                                    </span>
                                  )}
                                </div>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {detectResult.preview_rows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-3 px-3.5 text-slate-500 font-mono text-[11px]">{idx + 1}</td>
                            {detectResult.columns_detected.map((col) => (
                              <td key={col} className="py-3 px-4 text-slate-300 font-mono text-xs">
                                {row[col] !== undefined && row[col] !== null ? String(row[col]) : "—"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 sm:p-5 border-t border-slate-800 bg-[#0B1324]/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                <div className="text-xs text-slate-400">
                  Ready to import <strong className="text-emerald-400 font-semibold">{detectResult.total_rows_detected}</strong> leads using token <code className="text-slate-300 font-mono bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">{detectResult.upload_token.slice(0, 16)}...</code>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMappingModalOpen(false);
                      resetStaleUploadState();
                    }}
                    disabled={isConfirming}
                    className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmUpload}
                    disabled={isConfirming}
                    className="px-5 py-2.5 rounded-xl bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs font-semibold flex items-center space-x-2 transition-all shadow-lg shadow-blue-500/25 cursor-pointer disabled:opacity-50"
                  >
                    {isConfirming ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Confirming Import...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Confirm</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2 Import Result Modal */}
        {isResultModalOpen && confirmResult && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-[#080E1E] border border-slate-800 rounded-3xl w-full max-w-2xl flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-800 bg-[#0B1324]/90 flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white shrink-0">
                    <CheckCircle2 className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      Lead Import Complete
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      File: <strong className="text-slate-200">{confirmResult.file_name}</strong> &bull; Campaign #{confirmResult.campaign_id}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsResultModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[75vh]">
                {/* 4 Metric Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#0B1324] border border-emerald-500/30 rounded-xl p-3.5">
                    <div className="text-[11px] font-semibold text-emerald-400">Imported</div>
                    <div className="text-xl font-bold text-white mt-1">
                      {confirmResult.successfully_imported.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Active for dialing</div>
                  </div>

                  <div className="bg-[#0B1324] border border-amber-500/30 rounded-xl p-3.5">
                    <div className="text-[11px] font-semibold text-amber-400">Duplicates</div>
                    <div className="text-xl font-bold text-white mt-1">
                      {confirmResult.skipped_duplicates.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Skipped existing</div>
                  </div>

                  <div className="bg-[#0B1324] border border-rose-500/30 rounded-xl p-3.5">
                    <div className="text-[11px] font-semibold text-rose-400">Invalid Rows</div>
                    <div className="text-xl font-bold text-white mt-1">
                      {confirmResult.invalid_rows.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Format errors</div>
                  </div>

                  <div className="bg-[#0B1324] border border-blue-500/30 rounded-xl p-3.5">
                    <div className="text-[11px] font-semibold text-blue-400">Total in File</div>
                    <div className="text-xl font-bold text-white mt-1">
                      {confirmResult.total_rows_in_file.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Processed rows</div>
                  </div>
                </div>

                {/* Distribution Summary */}
                <div className="bg-[#0B1324] border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                    <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                      <Users className="w-3.5 h-3.5 text-blue-400" />
                      <span>Agent Pool Distribution</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
                        {confirmResult.distribution_summary.distribution_method.toUpperCase()}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                        {confirmResult.distribution_summary.agent_pool_size} Active Agents
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {confirmResult.distribution_summary.agents.map((agent) => (
                      <div
                        key={agent.user_id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[#080E1E] border border-slate-800/80 text-xs"
                      >
                        <div className="flex items-center space-x-2.5">
                          <div className="w-7 h-7 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400 font-bold flex items-center justify-center text-xs">
                            {agent.name.charAt(0)}
                          </div>
                          <div>
                            <span className="font-semibold text-white">{agent.name}</span>
                            <span className="text-[10px] text-slate-500 ml-2">ID #{agent.user_id}</span>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded text-[11px] border border-emerald-500/20">
                          {agent.leads_assigned} leads
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Invalid Rows Breakdown (if any) */}
                {confirmResult.invalid_row_details && confirmResult.invalid_row_details.length > 0 && (
                  <div className="bg-[#0B1324] border border-rose-500/20 rounded-2xl p-4 space-y-2.5">
                    <div className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center space-x-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Invalid Rows Detail ({confirmResult.invalid_row_details.length})</span>
                    </div>
                    <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#080E1E]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 bg-[#0B1324] text-[11px] text-slate-400">
                            <th className="py-2 px-3">Row</th>
                            <th className="py-2 px-3">Phone</th>
                            <th className="py-2 px-3">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                          {confirmResult.invalid_row_details.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-800/30">
                              <td className="py-1.5 px-3 text-slate-400">#{item.row}</td>
                              <td className="py-1.5 px-3 text-slate-300">{item.phone || "—"}</td>
                              <td className="py-1.5 px-3 text-rose-400">{item.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 sm:p-5 border-t border-slate-800 bg-[#0B1324]/90 flex items-center justify-end space-x-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsResultModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsResultModalOpen(false);
                    setActiveTab("all");
                  }}
                  className="px-5 py-2 rounded-xl bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs font-semibold transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center space-x-1.5"
                >
                  <span>Go to Leads</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* More Filters Slide-Over / Modal */}
        {isMoreFiltersOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-md bg-[#080E1E] border-l border-slate-800 h-full p-6 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200">
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                  <div className="flex items-center space-x-2">
                    <Sliders className="w-4 h-4 text-blue-400" />
                    <h3 className="text-base font-bold text-white">Advanced Lead Filters</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMoreFiltersOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-2">
                      Calling Disposition
                    </label>
                    <select className="w-full bg-[#0B1324] border border-slate-800 rounded-xl px-3 py-2 text-slate-200">
                      <option>All Dispositions</option>
                      <option>Answered</option>
                      <option>Busy</option>
                      <option>Voicemail / Machine</option>
                      <option>Unreachable</option>
                      <option>Wrong Number</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-2">
                      Assigned Agent
                    </label>
                    <select className="w-full bg-[#0B1324] border border-slate-800 rounded-xl px-3 py-2 text-slate-200">
                      <option>All Agents</option>
                      <option>Rohit Sharma</option>
                      <option>Sneha Kulkarni</option>
                      <option>Aditya Deshmukh</option>
                      <option>Unassigned Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 uppercase tracking-wider mb-2">
                      Min Call Attempts
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      className="w-full bg-[#0B1324] border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3 pt-6 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsMoreFiltersOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs font-semibold text-center transition-all cursor-pointer"
                >
                  Apply Filters
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus("All Statuses");
                    setSelectedUserId(null);
                    setStartDate("");
                    setEndDate("");
                    setDateRangeLabel("Select Date");
                    setSearchQuery("");
                    setIsMoreFiltersOpen(false);
                    loadLeads(uploadCampaignId, { status: "All Statuses", user_id: null, start_date: "", end_date: "", page: 1 });
                    loadStageSummary(uploadCampaignId, null, "", "");
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lead Detail Inspection Drawer */}
        <LeadDetailDrawer
          lead={selectedLeadDetail}
          isOpen={Boolean(selectedLeadDetail)}
          initialTab={drawerInitialTab}
          customFieldsSchema={customFieldsSchema}
          onClose={() => setSelectedLeadDetail(null)}
          onLeadUpdated={(updated) => {
            setAdminLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
            loadStageSummary(uploadCampaignId, selectedUserId);
          }}
        />
      </div>
    </AppShell>
  );
}

export default function LeadManagementPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#050B18] text-slate-400 font-mono text-sm">
          Loading Leads Management...
        </div>
      }
    >
      <LeadManagementContent />
    </Suspense>
  );
}
