"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import { ThemedDateRangePicker } from "@/components/Common/ThemedDateRangePicker";
import {
  ChevronRight,
  ChevronDown,
  Calendar,
  Search,
  Download,
  Info,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Filter,
  X,
  Plus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Coffee,
  Utensils,
  Users,
  WifiOff,
  User,
  MoreHorizontal,
  PhoneCall,
  Briefcase,
  Zap,
  ShieldAlert,
  FileText,
  Check,
  CheckCircle,
  HelpCircle,
  Layers,
  Settings2
} from "lucide-react";
import { useSession } from "@/lib/session";
import {
  getAutodialerConfig,
  updateAutodialerConfig,
  getPauseHistory,
  getAdminCampaigns,
  getAdminPauseReasons,
  createPauseReason,
  updatePauseReason,
  deletePauseReason,
  reorderPauseReasons,
} from "@/lib/api";
import {
  AutodialerConfigResponse,
  PauseHistoryItem,
  PauseHistoryResponse,
  PauseReasonItem,
  PauseReasonCreatePayload,
  PauseReasonUpdatePayload,
} from "@/types/api";

const COLOR_PRESETS = [
  { label: "Blue", hex: "#3B82F6" },
  { label: "Amber", hex: "#F59E0B" },
  { label: "Emerald", hex: "#10B981" },
  { label: "Purple", hex: "#8B5CF6" },
  { label: "Rose", hex: "#EF4444" },
  { label: "Pink", hex: "#EC4899" },
  { label: "Cyan", hex: "#06B6D4" },
  { label: "Gray", hex: "#6B7280" },
];

const ICON_OPTIONS = [
  { key: "coffee", label: "Coffee", icon: Coffee },
  { key: "utensils", label: "Lunch / Food", icon: Utensils },
  { key: "users", label: "Meeting / Team", icon: Users },
  { key: "wifi-off", label: "Network Issue", icon: WifiOff },
  { key: "user", label: "Personal", icon: User },
  { key: "zap", label: "Urgent", icon: Zap },
  { key: "briefcase", label: "Work Task", icon: Briefcase },
  { key: "phone", label: "Follow-up", icon: PhoneCall },
  { key: "file-text", label: "Paperwork", icon: FileText },
  { key: "shield", label: "Compliance", icon: ShieldAlert },
  { key: "more-horizontal", label: "Other", icon: MoreHorizontal },
];

function renderReasonIcon(iconName?: string | null, className: string = "w-4 h-4") {
  const match = ICON_OPTIONS.find((i) => i.key === (iconName || "coffee"));
  const Component = match ? match.icon : Coffee;
  return <Component className={className} />;
}

function TimeAndPauseManagementContent() {
  const { addToast } = useSession();

  // Active top-level Tab
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab");
  const [activeTab, setActiveTab] = useState<"history" | "reasons">(
    tabParam === "reasons" ? "reasons" : "history"
  );

  useEffect(() => {
    if (tabParam === "reasons") {
      setActiveTab("reasons");
    } else if (tabParam === "history") {
      setActiveTab("history");
    }
  }, [tabParam]);

  // ==========================================
  // TAB 1: PAUSE HISTORY & TIME CONFIG STATE
  // ==========================================

  // Top Filters State
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedWarrior, setSelectedWarrior] = useState<string>("All Warriors");
  const [isWarriorDropdownOpen, setIsWarriorDropdownOpen] = useState<boolean>(false);
  const [selectedCampaign, setSelectedCampaign] = useState<string>("All Campaigns");
  const [isCampaignDropdownOpen, setIsCampaignDropdownOpen] = useState<boolean>(false);
  const [liveCampaigns, setLiveCampaigns] = useState<string[]>([]);
  const [topSearch, setTopSearch] = useState<string>("");

  // Table Filters State (Right Card)
  const [selectedReason, setSelectedReason] = useState<string>("All Reasons");
  const [isReasonDropdownOpen, setIsReasonDropdownOpen] = useState<boolean>(false);
  const [tableSearch, setTableSearch] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 5;

  // Autodialer Config API State (Left Card)
  const [config, setConfig] = useState<AutodialerConfigResponse | null>(null);
  const [timeValue, setTimeValue] = useState<string>("30");
  const [timeUnit, setTimeUnit] = useState<"Seconds" | "Minutes">("Seconds");
  const [isUnitDropdownOpen, setIsUnitDropdownOpen] = useState<boolean>(false);
  const [isConfigLoading, setIsConfigLoading] = useState<boolean>(true);
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [configError, setConfigError] = useState<string | null>(null);

  // Pause History API State (Right Card)
  const [pauseData, setPauseData] = useState<PauseHistoryResponse | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Refs for click outside
  const warriorRef = useRef<HTMLDivElement>(null);
  const campaignRef = useRef<HTMLDivElement>(null);
  const reasonRef = useRef<HTMLDivElement>(null);
  const unitRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // ==========================================
  // TAB 2: DYNAMIC PAUSE REASONS STATE
  // ==========================================
  const [pauseReasons, setPauseReasons] = useState<PauseReasonItem[]>([]);
  const [isReasonsLoading, setIsReasonsLoading] = useState<boolean>(true);
  const [reasonsError, setReasonsError] = useState<string | null>(null);

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingReason, setEditingReason] = useState<PauseReasonItem | null>(null);
  const [formName, setFormName] = useState<string>("");
  const [formSlug, setFormSlug] = useState<string>("");
  const [formDescription, setFormDescription] = useState<string>("");
  const [formColorHex, setFormColorHex] = useState<string>("#F59E0B");
  const [formIcon, setFormIcon] = useState<string>("coffee");
  const [formRequiresNotes, setFormRequiresNotes] = useState<boolean>(false);
  const [formMaxDuration, setFormMaxDuration] = useState<string>("");
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [isSavingReason, setIsSavingReason] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [deletingReason, setDeletingReason] = useState<PauseReasonItem | null>(null);
  const [isDeletingReason, setIsDeletingReason] = useState<boolean>(false);

  // Quick Search for Reasons list
  const [reasonsSearch, setReasonsSearch] = useState<string>("");

  // ==========================================
  // DATA FETCHING: PAUSE REASONS
  // ==========================================
  const fetchPauseReasons = useCallback(async () => {
    setIsReasonsLoading(true);
    setReasonsError(null);
    try {
      const res = await getAdminPauseReasons(true);
      setPauseReasons(res.items || []);
    } catch (err: any) {
      console.error("Failed to load pause reasons:", err);
      setReasonsError(err?.message || "Failed to load pause reasons.");
    } finally {
      setIsReasonsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPauseReasons();
  }, [fetchPauseReasons]);

  // Keyboard shortcut Ctrl+K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Fetch Autodialer Config
  const fetchConfig = useCallback(async () => {
    setIsConfigLoading(true);
    setConfigError(null);
    try {
      const data = await getAutodialerConfig();
      setConfig(data);
      const totalSec = data.call_gap_seconds ?? 30;
      if (totalSec >= 60 && totalSec % 60 === 0) {
        setTimeValue(String(totalSec / 60));
        setTimeUnit("Minutes");
      } else {
        setTimeValue(String(totalSec));
        setTimeUnit("Seconds");
      }
    } catch (err: any) {
      console.error("Failed to fetch autodialer config:", err);
      setConfigError(err.message || "Failed to load dialing time configuration.");
    } finally {
      setIsConfigLoading(false);
    }
  }, []);

  // Fetch Live Campaigns for Dropdown Filter
  useEffect(() => {
    let isMounted = true;
    async function loadCampaigns() {
      try {
        const res = await getAdminCampaigns({ page: 1, page_size: 50, status: "all" });
        if (isMounted && res?.items) {
          const names = res.items.map((c: any) => c.name);
          setLiveCampaigns(names);
        }
      } catch (err) {
        console.warn("Failed to load live campaigns for filter:", err);
      }
    }
    loadCampaigns();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch Pause History
  const fetchHistory = useCallback(async () => {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const params: any = {
        page: currentPage,
        page_size: pageSize,
      };
      if (selectedWarrior !== "All Warriors") params.warrior_name = selectedWarrior;
      if (selectedCampaign !== "All Campaigns") params.campaign_name = selectedCampaign;
      if (selectedReason !== "All Reasons") params.reason = selectedReason;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const combinedSearch = (tableSearch || topSearch).trim();
      if (combinedSearch) params.search = combinedSearch;

      const data = await getPauseHistory(params);
      setPauseData(data);
    } catch (err: any) {
      console.error("Failed to fetch pause history:", err);
      setHistoryError(err.message || "Failed to load pause history.");
    } finally {
      setIsHistoryLoading(false);
    }
  }, [currentPage, pageSize, selectedWarrior, selectedCampaign, selectedReason, tableSearch, topSearch, startDate, endDate]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Handle Save Dialing Time Settings
  const handleSaveDialingTime = async () => {
    const val = parseInt(timeValue, 10);
    if (isNaN(val) || val < 0) {
      setConfigError("Please enter a valid positive number.");
      return;
    }
    const seconds = timeUnit === "Minutes" ? val * 60 : val;
    if (seconds > 3600) {
      setConfigError("Maximum allowed gap is 60 minutes (3600 seconds).");
      return;
    }

    setIsSavingConfig(true);
    setConfigError(null);
    setSaveSuccess(false);

    try {
      const updated = await updateAutodialerConfig({
        call_gap_seconds: seconds,
      });
      setConfig(updated);
      setSaveSuccess(true);
      addToast(`Maximum dialing gap set to ${val} ${timeUnit.toLowerCase()}.`, "success");
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save config:", err);
      setConfigError(err.message || "Failed to save settings. Please try again.");
      addToast(err.message || "Could not save autodialer configuration.", "error");
    } finally {
      setIsSavingConfig(false);
    }
  };

  // CSV Export for Pause History
  const handleExportCSV = () => {
    if (!pauseData || !pauseData.items || pauseData.items.length === 0) {
      addToast("No pause history records available to export.", "info");
      return;
    }

    const headers = [
      "ID",
      "Warrior Name",
      "Designation",
      "Campaign",
      "Reason",
      "Pause Time",
      "Duration",
      "Notes",
    ];

    const rows = pauseData.items.map((item) => [
      item.id,
      `"${item.warrior_name}"`,
      `"-"`,
      `"${item.campaign_name || "-"}"`,
      `"${item.pause_reason}"`,
      `"${item.paused_at}"`,
      `"${item.duration_formatted || `${item.duration_minutes}m`}"`,
      `"-"`,
    ]);

    const csvContent = [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `pause_history_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addToast(`Exported ${pauseData.items.length} pause history records.`, "success");
  };

  // Dynamic Reason options for the History tab dropdown
  const dynamicReasonOptions = useMemo(() => {
    const list = ["All Reasons"];
    pauseReasons.forEach((r) => {
      if (!list.includes(r.name)) list.push(r.name);
    });
    return list;
  }, [pauseReasons]);

  // Click outside listener for dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (warriorRef.current && !warriorRef.current.contains(target)) setIsWarriorDropdownOpen(false);
      if (campaignRef.current && !campaignRef.current.contains(target)) setIsCampaignDropdownOpen(false);
      if (reasonRef.current && !reasonRef.current.contains(target)) setIsReasonDropdownOpen(false);
      if (unitRef.current && !unitRef.current.contains(target)) setIsUnitDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const warriorOptions = [
    "All Warriors",
    "John Doe",
    "Sarah Jenkins",
    "Michael Brown",
    "Emily Davis",
    "David Wilson",
    "Alex Turner",
  ];

  const campaignOptions = useMemo(() => {
    return ["All Campaigns", ...liveCampaigns];
  }, [liveCampaigns]);

  const totalPages = Math.max(1, Math.ceil((pauseData?.total_count || 42) / pageSize));

  // ==========================================
  // TAB 2 HANDLERS: PAUSE REASONS CRUD & REORDER
  // ==========================================

  const handleOpenCreateModal = () => {
    setEditingReason(null);
    setFormName("");
    setFormSlug("");
    setFormDescription("");
    setFormColorHex("#F59E0B");
    setFormIcon("coffee");
    setFormRequiresNotes(false);
    setFormMaxDuration("");
    setFormIsActive(true);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (reason: PauseReasonItem) => {
    setEditingReason(reason);
    setFormName(reason.name);
    setFormSlug(reason.slug);
    setFormDescription(reason.description || "");
    setFormColorHex(reason.color_hex || "#F59E0B");
    setFormIcon(reason.icon || "coffee");
    setFormRequiresNotes(reason.requires_notes);
    setFormMaxDuration(reason.max_duration_minutes ? String(reason.max_duration_minutes) : "");
    setFormIsActive(reason.is_active);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setModalError("Pause reason name is required.");
      return;
    }

    setIsSavingReason(true);
    setModalError(null);

    const maxDur = formMaxDuration ? parseInt(formMaxDuration, 10) : undefined;
    if (formMaxDuration && (isNaN(maxDur!) || maxDur! <= 0)) {
      setModalError("Max duration must be a valid positive number in minutes.");
      setIsSavingReason(false);
      return;
    }

    try {
      if (editingReason) {
        const payload: PauseReasonUpdatePayload = {
          name: formName.trim(),
          description: formDescription.trim() || undefined,
          color_hex: formColorHex,
          icon: formIcon,
          requires_notes: formRequiresNotes,
          max_duration_minutes: maxDur,
          is_active: formIsActive,
        };
        await updatePauseReason(editingReason.id, payload);
        addToast(`"${formName.trim()}" has been updated successfully.`, "success");
      } else {
        const payload: PauseReasonCreatePayload = {
          name: formName.trim(),
          slug: formSlug.trim() || undefined,
          description: formDescription.trim() || undefined,
          color_hex: formColorHex,
          icon: formIcon,
          requires_notes: formRequiresNotes,
          max_duration_minutes: maxDur,
          is_active: formIsActive,
        };
        await createPauseReason(payload);
        addToast(`New pause reason "${formName.trim()}" is now available.`, "success");
      }
      setIsModalOpen(false);
      fetchPauseReasons();
    } catch (err: any) {
      console.error("Save pause reason error:", err);
      setModalError(err.message || "Failed to save pause reason.");
    } finally {
      setIsSavingReason(false);
    }
  };

  const handleToggleActive = async (reason: PauseReasonItem) => {
    try {
      const nextActive = !reason.is_active;
      await updatePauseReason(reason.id, { is_active: nextActive });
      setPauseReasons((prev) =>
        prev.map((r) => (r.id === reason.id ? { ...r, is_active: nextActive } : r))
      );
      addToast(`"${reason.name}" is now ${nextActive ? "visible" : "hidden"} in the Mobile App.`, "success");
    } catch (err: any) {
      console.error("Toggle active error:", err);
      addToast(err.message || "Could not update pause reason status.", "error");
    }
  };

  const handleMoveOrder = async (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= pauseReasons.length) return;

    const newArr = [...pauseReasons];
    const [moved] = newArr.splice(index, 1);
    newArr.splice(targetIdx, 0, moved);

    setPauseReasons(newArr);

    try {
      const orderedIds = newArr.map((r) => r.id);
      await reorderPauseReasons(orderedIds);
      addToast("Mobile app display order updated.", "success");
    } catch (err: any) {
      console.error("Reorder error:", err);
      fetchPauseReasons(); // revert on failure
      addToast(err.message || "Could not save reordered list.", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReason) return;
    setIsDeletingReason(true);
    try {
      await deletePauseReason(deletingReason.id);
      addToast(`"${deletingReason.name}" has been removed.`, "success");
      setIsDeleteModalOpen(false);
      setDeletingReason(null);
      fetchPauseReasons();
    } catch (err: any) {
      console.error("Delete pause reason error:", err);
      addToast(err.message || "Could not delete pause reason.", "error");
    } finally {
      setIsDeletingReason(false);
    }
  };

  // Filtered reasons for table search
  const filteredReasons = useMemo(() => {
    if (!reasonsSearch.trim()) return pauseReasons;
    const q = reasonsSearch.toLowerCase().trim();
    return pauseReasons.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q))
    );
  }, [pauseReasons, reasonsSearch]);

  const activeReasonsCount = useMemo(
    () => pauseReasons.filter((r) => r.is_active).length,
    [pauseReasons]
  );
  const notesRequiredCount = useMemo(
    () => pauseReasons.filter((r) => r.requires_notes).length,
    [pauseReasons]
  );

  return (
    <AppShell
      breadcrumbs={
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-slate-400">Settings</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
          <span className="text-white font-medium">Break Schedule</span>
        </div>
      }
    >
      <div className="space-y-6">

        {false && (
          <div className="space-y-6">
            {/* Top Control Bar: Global Filters */}
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {/* Themed Date Range Picker */}
              <ThemedDateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                  setCurrentPage(1);
                }}
                placeholder="Filter by date range..."
                align="left"
                compact={true}
              />

              {/* Warriors Dropdown */}
              <div className="relative" ref={warriorRef}>
                <button
                  type="button"
                  onClick={() => setIsWarriorDropdownOpen(!isWarriorDropdownOpen)}
                  className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#081023] hover:bg-[#0B1528] border border-slate-800 text-slate-300 text-xs font-medium transition shadow-sm"
                >
                  <span>{selectedWarrior}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>
                {isWarriorDropdownOpen && (
                  <div className="absolute top-full mt-2 left-0 z-30 w-48 bg-[#081023] border border-slate-800 rounded-xl p-1.5 shadow-2xl animate-in fade-in zoom-in-95">
                    {warriorOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedWarrior(opt);
                          setIsWarriorDropdownOpen(false);
                          setCurrentPage(1);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition ${
                          selectedWarrior === opt
                            ? "bg-blue-600/20 text-blue-400 font-semibold"
                            : "text-slate-300 hover:bg-slate-800/60"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Campaigns Dropdown */}
              <div className="relative" ref={campaignRef}>
                <button
                  type="button"
                  onClick={() => setIsCampaignDropdownOpen(!isCampaignDropdownOpen)}
                  className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#081023] hover:bg-[#0B1528] border border-slate-800 text-slate-300 text-xs font-medium transition shadow-sm"
                >
                  <span>{selectedCampaign}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>
                {isCampaignDropdownOpen && (
                  <div className="absolute top-full mt-2 left-0 z-30 w-56 bg-[#081023] border border-slate-800 rounded-xl p-1.5 shadow-2xl animate-in fade-in zoom-in-95">
                    {campaignOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedCampaign(opt);
                          setIsCampaignDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition ${
                          selectedCampaign === opt
                            ? "bg-blue-600/20 text-blue-400 font-semibold"
                            : "text-slate-300 hover:bg-slate-800/60"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Search Input with Ctrl+K badge */}
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={topSearch}
                  onChange={(e) => {
                    setTopSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by warrior name"
                  className="w-48 sm:w-60 pl-8 pr-14 py-2 rounded-xl bg-[#081023] border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition shadow-sm"
                />
                <span className="absolute right-2 px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700/80 text-[10px] text-slate-400 font-mono pointer-events-none">
                  ctrl k
                </span>
              </div>
            </div>

            {/* Main Content Grid: Left Card (Dialing Time Settings) & Right Card (Pause History) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT CARD: Dialing Time Settings */}
              <div className="lg:col-span-4 bg-[#081023] border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
                <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    Dialing Time Settings
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Set the maximum gap between two consecutive calls in Auto Dialer.
                  </p>

                  {/* Form Input Group */}
                  <div className="mt-6 space-y-2">
                    <label className="text-xs font-semibold text-slate-300 block">
                      Maximum Time Between Calls
                    </label>

                    <div className="flex items-center bg-[#050C1A] border border-slate-700/80 rounded-xl overflow-hidden focus-within:border-blue-500 transition shadow-inner">
                      <input
                        type="number"
                        min="0"
                        max="3600"
                        value={timeValue}
                        onChange={(e) => {
                          setTimeValue(e.target.value);
                          setSaveSuccess(false);
                          setConfigError(null);
                        }}
                        disabled={isConfigLoading}
                        placeholder="30"
                        className="w-full bg-transparent px-4 py-3 text-sm text-white font-medium focus:outline-none"
                      />

                      {/* Units Dropdown */}
                      <div className="relative border-l border-slate-800 shrink-0" ref={unitRef}>
                        <button
                          type="button"
                          onClick={() => setIsUnitDropdownOpen(!isUnitDropdownOpen)}
                          className="px-3.5 py-3 text-xs text-slate-300 font-medium flex items-center space-x-1.5 bg-[#091326] hover:bg-[#0D1A33] transition"
                        >
                          <span>{timeUnit}</span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </button>
                        {isUnitDropdownOpen && (
                          <div className="absolute top-full right-0 mt-1 z-30 w-28 bg-[#081023] border border-slate-800 rounded-xl p-1 shadow-2xl animate-in fade-in zoom-in-95">
                            <button
                              type="button"
                              onClick={() => {
                                setTimeUnit("Seconds");
                                setIsUnitDropdownOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition ${
                                timeUnit === "Seconds"
                                  ? "bg-blue-600/20 text-blue-400 font-semibold"
                                  : "text-slate-300 hover:bg-slate-800/60"
                              }`}
                            >
                              Seconds
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTimeUnit("Minutes");
                                setIsUnitDropdownOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition ${
                                timeUnit === "Minutes"
                                  ? "bg-blue-600/20 text-blue-400 font-semibold"
                                  : "text-slate-300 hover:bg-slate-800/60"
                              }`}
                            >
                              Minutes
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {configError && (
                      <p className="text-[11px] text-red-400 mt-1.5 flex items-center space-x-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{configError}</span>
                      </p>
                    )}
                  </div>

                  {/* Explanatory Info Box */}
                  <div className="bg-[#091833]/90 border border-blue-500/20 rounded-xl p-4 flex items-start space-x-3 mt-4">
                    <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-blue-200/90 leading-relaxed font-normal">
                      After a call ends, the Auto Dialer will wait for the selected time before initiating the next call.
                    </p>
                  </div>
                </div>

                {/* Save Button */}
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={handleSaveDialingTime}
                    disabled={isSavingConfig || isConfigLoading}
                    className="w-full py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-[#2F80ED] hover:bg-[#2563EB] active:scale-[0.99] transition shadow-lg shadow-blue-500/20 flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingConfig ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving Changes...</span>
                      </>
                    ) : saveSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        <span>Changes Saved!</span>
                      </>
                    ) : (
                      <span>Save Changes</span>
                    )}
                  </button>
                </div>
              </div>

              {/* RIGHT CARD: Pause History Table */}
              <div className="lg:col-span-8 bg-[#081023] border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
                {/* Header Line */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      Pause History
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Live audit log of warrior pause intervals and reported reasons.
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Reason Filter Dropdown (Populated Dynamically) */}
                    <div className="relative" ref={reasonRef}>
                      <button
                        type="button"
                        onClick={() => setIsReasonDropdownOpen(!isReasonDropdownOpen)}
                        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#091326] border border-slate-800 text-slate-300 text-xs font-medium hover:bg-[#0D1A33] transition"
                      >
                        <Filter className="w-3.5 h-3.5 text-slate-400" />
                        <span>{selectedReason}</span>
                        <ChevronDown className="w-3 h-3 text-slate-500" />
                      </button>
                      {isReasonDropdownOpen && (
                        <div className="absolute top-full right-0 mt-2 z-30 w-48 bg-[#081023] border border-slate-800 rounded-xl p-1.5 shadow-2xl animate-in fade-in zoom-in-95 max-h-56 overflow-y-auto">
                          {dynamicReasonOptions.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setSelectedReason(opt);
                                setIsReasonDropdownOpen(false);
                                setCurrentPage(1);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition ${
                                selectedReason === opt
                                  ? "bg-blue-600/20 text-blue-400 font-semibold"
                                  : "text-slate-300 hover:bg-slate-800/60"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Export CSV Button */}
                    <button
                      type="button"
                      onClick={handleExportCSV}
                      className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#091326] border border-slate-800 text-slate-300 text-xs font-medium hover:bg-[#0D1A33] transition"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                {/* Table Content */}
                <div className="mt-5 overflow-x-auto">
                  {isHistoryLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 space-y-3">
                      <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                      <p className="text-xs text-slate-400">Loading pause events...</p>
                    </div>
                  ) : historyError ? (
                    <div className="p-8 text-center text-red-400 text-xs space-y-2">
                      <AlertCircle className="w-6 h-6 mx-auto text-red-400" />
                      <p>{historyError}</p>
                    </div>
                  ) : !pauseData?.items?.length ? (
                    <div className="p-12 text-center text-slate-400 text-xs space-y-2">
                      <Clock className="w-6 h-6 mx-auto text-slate-500" />
                      <p>No pause events recorded for the current filter criteria.</p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800/80 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          <th className="py-3 px-3">Warrior</th>
                          <th className="py-3 px-3">Reason</th>
                          <th className="py-3 px-3">Duration</th>
                          <th className="py-3 px-3">Timestamp</th>
                          <th className="py-3 px-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40 text-xs">
                        {pauseData?.items?.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-800/20 transition-colors">
                            <td className="py-3 px-3">
                              <div className="font-semibold text-white">{item.warrior_name}</div>
                              <div className="text-[11px] text-slate-400">
                                {item.campaign_name || "-"}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                {item.pause_reason}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-300">
                              {item.duration_formatted || `${item.duration_minutes}m`}
                            </td>
                            <td className="py-3 px-3 text-slate-400 whitespace-nowrap">
                              {item.paused_at}
                            </td>
                            <td className="py-3 px-3 text-slate-400 max-w-xs truncate" title="">
                              {"-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Pagination Footer */}
                {(pauseData?.total_count ?? 0) > pageSize && (
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-800/60 text-xs text-slate-400">
                    <span>
                      Page {currentPage} of {totalPages} ({pauseData?.total_count || 0} total events)
                    </span>
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage <= 1}
                        className="px-2.5 py-1 rounded bg-[#091326] border border-slate-800 hover:bg-[#0D1A33] disabled:opacity-40 transition"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage >= totalPages}
                        className="px-2.5 py-1 rounded bg-[#091326] border border-slate-800 hover:bg-[#0D1A33] disabled:opacity-40 transition"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-6">
            {/* Top Metric Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Total Reasons
                  </p>
                  <p className="text-2xl font-bold text-white mt-1">{pauseReasons.length}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Configured for organization</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <Layers className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Active in Mobile App
                  </p>
                  <p className="text-2xl font-bold text-emerald-400 mt-1">{activeReasonsCount}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Visible to call agents</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <CheckCircle className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Mandatory Notes
                  </p>
                  <p className="text-2xl font-bold text-amber-400 mt-1">{notesRequiredCount}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Requires warrior explanation</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-[#081023] border border-slate-800/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Sync Status
                  </p>
                  <p className="text-sm font-semibold text-emerald-400 mt-1 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Live Active
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Synchronized in real-time</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Main Reasons Management Console Card */}
            <div className="bg-[#081023] border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center space-x-2">
                    <span>Configured Pause Reasons & App Fields</span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] bg-blue-500/10 text-blue-300 border border-blue-500/20 font-normal">
                      Dynamic Schema
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Define the pause categories warriors select in the mobile app. Customize colors, icons, max time limits, and notes enforcement.
                  </p>
                </div>

                <div className="flex items-center space-x-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={reasonsSearch}
                      onChange={(e) => setReasonsSearch(e.target.value)}
                      placeholder="Search reasons or slugs..."
                      className="pl-8 pr-3 py-1.5 rounded-xl bg-[#050C1A] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 w-48 sm:w-56"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/20 active:scale-[0.99] transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Pause Reason</span>
                  </button>
                </div>
              </div>

              {/* Table / List */}
              <div className="mt-4 overflow-x-auto">
                {isReasonsLoading ? (
                  <div className="flex flex-col items-center justify-center py-16 space-y-3">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                    <p className="text-xs text-slate-400">Loading configured pause reasons...</p>
                  </div>
                ) : reasonsError ? (
                  <div className="p-8 text-center text-red-400 text-xs space-y-2">
                    <AlertCircle className="w-6 h-6 mx-auto text-red-400" />
                    <p>{reasonsError}</p>
                    <button
                      type="button"
                      onClick={fetchPauseReasons}
                      className="px-3 py-1 rounded-lg bg-red-500/20 text-red-300 text-xs hover:bg-red-500/30 transition"
                    >
                      Retry
                    </button>
                  </div>
                ) : filteredReasons.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 text-xs space-y-3">
                    <Coffee className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="text-slate-300 font-medium">No pause reasons found.</p>
                    <p className="text-slate-500 max-w-sm mx-auto">
                      Click "+ Add Pause Reason" to add your organization's custom pause fields.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-3 w-16 text-center">Order</th>
                        <th className="py-3 px-4">Reason Name & Slug</th>
                        <th className="py-3 px-3">Description</th>
                        <th className="py-3 px-3">Max Duration</th>
                        <th className="py-3 px-3">Notes Requirement</th>
                        <th className="py-3 px-3 text-center">App Status</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 text-xs">
                      {filteredReasons.map((reason, index) => (
                        <tr key={reason.id} className="hover:bg-slate-800/30 transition-colors group">
                          {/* Reorder Buttons & Badge */}
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center space-x-1">
                              <span className="font-mono text-[11px] text-slate-400 w-5">
                                #{reason.order_index || index + 1}
                              </span>
                              <div className="flex flex-col space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleMoveOrder(index, "up")}
                                  disabled={index === 0}
                                  title="Move Up"
                                  className="p-0.5 text-slate-500 hover:text-slate-200 disabled:opacity-20 transition"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveOrder(index, "down")}
                                  disabled={index === filteredReasons.length - 1}
                                  title="Move Down"
                                  className="p-0.5 text-slate-500 hover:text-slate-200 disabled:opacity-20 transition"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </td>

                          {/* Reason Name & Color Tag */}
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-2.5">
                              <div
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 shadow-sm"
                                style={{ backgroundColor: reason.color_hex || "#F59E0B" }}
                              >
                                {renderReasonIcon(reason.icon, "w-3.5 h-3.5")}
                              </div>
                              <div>
                                <div className="font-semibold text-white flex items-center space-x-1.5">
                                  <span>{reason.name}</span>
                                  {reason.is_system && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-400 border border-slate-700/60">
                                      Default
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-400">
                                  slug: {reason.slug}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Description */}
                          <td className="py-3 px-3 text-slate-300 max-w-xs truncate" title={reason.description || ""}>
                            {reason.description || <span className="text-slate-600 italic">No description</span>}
                          </td>

                          {/* Max Duration */}
                          <td className="py-3 px-3">
                            {reason.max_duration_minutes ? (
                              <span className="inline-flex items-center space-x-1 text-slate-300 font-mono text-[11px]">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{reason.max_duration_minutes} mins</span>
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px]">No limit</span>
                            )}
                          </td>

                          {/* Requires Notes */}
                          <td className="py-3 px-3">
                            {reason.requires_notes ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                <AlertCircle className="w-3 h-3" />
                                <span>Notes Required</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800/80 text-slate-400 border border-slate-700/60">
                                <span>Optional</span>
                              </span>
                            )}
                          </td>

                          {/* App Status Active Toggle */}
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(reason)}
                              className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                                reason.is_active
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                                  : "bg-slate-800 text-slate-500 border border-slate-700/60 hover:text-slate-300"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  reason.is_active ? "bg-emerald-400 animate-pulse" : "bg-slate-600"
                                }`}
                              />
                              <span>{reason.is_active ? "Active" : "Disabled"}</span>
                            </button>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(reason)}
                                title="Edit Reason"
                                className="p-1.5 rounded-lg bg-[#050C1A] border border-slate-800 text-slate-400 hover:text-white hover:border-blue-500/60 transition"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingReason(reason);
                                  setIsDeleteModalOpen(true);
                                }}
                                title="Delete Reason"
                                className="p-1.5 rounded-lg bg-[#050C1A] border border-slate-800 text-slate-400 hover:text-red-400 hover:border-red-500/60 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>

        {/* ======================================================== */}
        {/* MODAL: ADD / EDIT PAUSE REASON                            */}
        {/* ======================================================== */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
            <div className="bg-[#081023] border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-5 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {editingReason ? "Edit Pause Reason" : "Create Dynamic Pause Reason"}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Configure reason attributes delivered to the mobile dialer app.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body Form */}
              <form onSubmit={handleSaveReason} className="p-5 space-y-4">
                {modalError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                {/* Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Reason Display Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => {
                      setFormName(e.target.value);
                      if (!editingReason && !formSlug) {
                        setFormSlug(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/(^-|-$)/g, "")
                        );
                      }
                    }}
                    placeholder="e.g. Tea Break, Customer Sync, Training Session"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050C1A] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Slug (Only when creating or optional) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    System Identifier Slug
                  </label>
                  <input
                    type="text"
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value)}
                    placeholder="e.g. tea-break, training-session"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050C1A] border border-slate-800 text-xs text-slate-400 font-mono focus:outline-none focus:border-blue-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Unique slug key used in backend API audit payloads.
                  </p>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Brief explanation for agents or reporting"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050C1A] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Color Palette Picker */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Color Badge
                  </label>
                  <div className="flex items-center space-x-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setFormColorHex(preset.hex)}
                        title={preset.label}
                        className={`w-7 h-7 rounded-lg transition transform active:scale-90 flex items-center justify-center ${
                          formColorHex === preset.hex ? "ring-2 ring-white ring-offset-2 ring-offset-[#081023] scale-110" : ""
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      >
                        {formColorHex === preset.hex && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                    <input
                      type="text"
                      value={formColorHex}
                      onChange={(e) => setFormColorHex(e.target.value)}
                      placeholder="#F59E0B"
                      className="w-24 px-2 py-1 rounded-lg bg-[#050C1A] border border-slate-800 text-[11px] font-mono text-white text-center ml-2"
                    />
                  </div>
                </div>

                {/* Icon Picker */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Icon Symbol
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {ICON_OPTIONS.map((item) => {
                      const IconComp = item.icon;
                      const isSelected = formIcon === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setFormIcon(item.key)}
                          title={item.label}
                          className={`p-2 rounded-xl flex flex-col items-center justify-center space-y-1 transition ${
                            isSelected
                              ? "bg-blue-600 text-white shadow-md shadow-blue-500/20 border border-blue-400"
                              : "bg-[#050C1A] text-slate-400 border border-slate-800 hover:text-white hover:border-slate-700"
                          }`}
                        >
                          <IconComp className="w-4 h-4" />
                          <span className="text-[9px] truncate max-w-full">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Duration Limit & Notes Enforcement */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Max Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      value={formMaxDuration}
                      onChange={(e) => setFormMaxDuration(e.target.value)}
                      placeholder="e.g. 15, 30 (Optional)"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#050C1A] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">Leave empty for unlimited</p>
                  </div>

                  <div className="flex flex-col justify-center space-y-2 pt-2">
                    <label className="flex items-center space-x-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formRequiresNotes}
                        onChange={(e) => setFormRequiresNotes(e.target.checked)}
                        className="w-4 h-4 rounded bg-[#050C1A] border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-200">
                        Require Notes from Agent
                      </span>
                    </label>
                    <p className="text-[10px] text-slate-400 pl-6.5">
                      Forces the warrior to submit a note before the call session can be paused.
                    </p>

                    <label className="flex items-center space-x-2.5 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={formIsActive}
                        onChange={(e) => setFormIsActive(e.target.checked)}
                        className="w-4 h-4 rounded bg-[#050C1A] border-slate-700 text-emerald-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-200">
                        Active in Mobile App
                      </span>
                    </label>
                  </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingReason}
                    className="flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/20 active:scale-[0.99] transition disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingReason ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>{editingReason ? "Save Changes" : "Create Reason"}</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL: DELETE REASON CONFIRMATION                         */}
        {/* ======================================================== */}
        {isDeleteModalOpen && deletingReason && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
            <div className="bg-[#081023] border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in zoom-in-95 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Delete Pause Reason</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Are you sure you want to remove{" "}
                  <span className="text-white font-semibold">"{deletingReason.name}"</span>?
                  Warriors will no longer see this option when pausing call sessions in the mobile app.
                </p>
                {deletingReason.is_system && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>This is a system default reason. Deleting it will remove it permanently for your organization.</span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsDeleteModalOpen(false);
                    setDeletingReason(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeletingReason}
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow-lg shadow-red-500/20 transition disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingReason ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Confirm Delete</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function TimeAndPauseManagementPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#030712] p-8 text-slate-400 flex items-center justify-center">Loading Time & Pause Management...</div>}>
      <TimeAndPauseManagementContent />
    </Suspense>
  );
}
