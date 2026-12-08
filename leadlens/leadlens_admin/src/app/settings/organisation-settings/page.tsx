"use client";

import React, { useState, useEffect, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell/AppShell";
import {
  Phone,
  Sliders,
  Info,
  GitFork,
  Lightbulb,
  ChevronRight,
  Check,
  ChevronUp,
  ChevronDown,
  Loader2,
  Users,
  User,
  Globe,
  Search,
  RotateCcw,
  MoreVertical,
  RefreshCw,
} from "lucide-react";
import { useSession } from "@/lib/session";
import {
  getMasterSettingDefinitions,
  getGlobalMasterSettings,
  updateGlobalMasterSettings,
  getGroupMasterSettings,
  updateGroupMasterSettings,
  resetMasterSettingsOverrides,
  getDesignationsList,
  getUserEffectiveMasterSettings,
  updateUserMasterSettings,
  applyBulkUserSettings,
  getEligibleUsersForMasterSettings,
  MOCK_SETTING_DEFINITIONS,
} from "@/lib/api";
import { SettingDefinitionResponse, GroupSettingsResponse } from "@/types/api";

type TabMode = "all" | "group" | "individual";

interface GroupSettingRow {
  id: number;
  designation: string;
  usersCount: number;
  autoAdvance: boolean;
  autoDialing: boolean;
  maxCallGap: number;
  maxRetries: number;
  sessionDuration: number;
  status: "Inherited" | "Custom";
  customKeys?: string[];
  inheritedValues?: Record<string, any>;
  isDirty?: boolean;
}

interface IndividualUserSettings {
  autoAdvance: boolean;
  autoAdvanceSource: "User" | "Group" | "Global";
  autoAdvanceInherits: "On" | "Off";
  autoDialing: boolean;
  autoDialingSource: "User" | "Group" | "Global";
  autoDialingInherits: "On" | "Off";
  maxCallGap: number;
  maxCallGapSource: "User" | "Group" | "Global";
  maxCallGapInherits: string;
  maxRetries: number;
  maxRetriesSource: "User" | "Group" | "Global";
  maxRetriesInherits: string;
  maxAttempts?: number;
  maxAttemptsSource?: "User" | "Group" | "Global";
  maxAttemptsInherits?: string;
  sessionDuration: number;
  sessionDurationSource: "User" | "Group" | "Global";
  sessionDurationInherits: string;
}

interface IndividualUser {
  id: number;
  name: string;
  designation: string;
  designationId: number;
  status: "Active" | "Inactive";
  configStatus: "Custom" | "Inherited";
  initials: string;
  avatarBg: string;
  planName?: string;
  hasAutoDialer?: boolean;
  settings: IndividualUserSettings;
}

const AVATAR_COLORS = [
  "bg-blue-600/30 text-blue-300 border border-blue-500/40",
  "bg-purple-600/30 text-purple-300 border border-purple-500/40",
  "bg-amber-600/30 text-amber-300 border border-amber-500/40",
  "bg-emerald-600/30 text-emerald-300 border border-emerald-500/40",
  "bg-pink-600/30 text-pink-300 border border-pink-500/40",
  "bg-cyan-600/30 text-cyan-300 border border-cyan-500/40",
  "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40",
  "bg-teal-600/30 text-teal-300 border border-teal-500/40",
];

function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const INITIAL_INDIVIDUAL_USERS: IndividualUser[] = [
  {
    id: 14,
    name: "Ayush Gawali",
    designation: "Sales Executive",
    designationId: 2,
    status: "Active",
    configStatus: "Custom",
    initials: "AG",
    avatarBg: "bg-blue-600/30 text-blue-300 border border-blue-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "Global",
      autoAdvanceInherits: "On",
      autoDialing: false,
      autoDialingSource: "User",
      autoDialingInherits: "On",
      maxCallGap: 15,
      maxCallGapSource: "Group",
      maxCallGapInherits: "45 sec",
      maxRetries: 5,
      maxRetriesSource: "Global",
      maxRetriesInherits: "3 times",
      maxAttempts: 5,
      maxAttemptsSource: "Global",
      maxAttemptsInherits: "5 times",
      sessionDuration: 120,
      sessionDurationSource: "Global",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 101,
    name: "Rahul Sharma",
    designation: "Sales Representative",
    designationId: 4,
    status: "Active",
    configStatus: "Custom",
    initials: "RS",
    avatarBg: "bg-blue-600/30 text-blue-300 border border-blue-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "Group",
      autoAdvanceInherits: "On",
      autoDialing: true,
      autoDialingSource: "User",
      autoDialingInherits: "Off",
      maxCallGap: 45,
      maxCallGapSource: "User",
      maxCallGapInherits: "30 sec",
      maxRetries: 3,
      maxRetriesSource: "Group",
      maxRetriesInherits: "5 times",
      maxAttempts: 5,
      maxAttemptsSource: "Group",
      maxAttemptsInherits: "5 times",
      sessionDuration: 120,
      sessionDurationSource: "Group",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 102,
    name: "Bob Employee",
    designation: "Sales Representative",
    designationId: 4,
    status: "Active",
    configStatus: "Custom",
    initials: "BE",
    avatarBg: "bg-purple-600/30 text-purple-300 border border-purple-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "Group",
      autoAdvanceInherits: "On",
      autoDialing: true,
      autoDialingSource: "User",
      autoDialingInherits: "Off",
      maxCallGap: 40,
      maxCallGapSource: "User",
      maxCallGapInherits: "30 sec",
      maxRetries: 4,
      maxRetriesSource: "User",
      maxRetriesInherits: "5 times",
      maxAttempts: 6,
      maxAttemptsSource: "User",
      maxAttemptsInherits: "5 times",
      sessionDuration: 180,
      sessionDurationSource: "User",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 103,
    name: "Sneha Kulkarni",
    designation: "Team Lead",
    designationId: 2,
    status: "Active",
    configStatus: "Inherited",
    initials: "SK",
    avatarBg: "bg-amber-600/30 text-amber-300 border border-amber-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "Group",
      autoAdvanceInherits: "On",
      autoDialing: false,
      autoDialingSource: "Group",
      autoDialingInherits: "Off",
      maxCallGap: 30,
      maxCallGapSource: "Group",
      maxCallGapInherits: "30 sec",
      maxRetries: 5,
      maxRetriesSource: "Group",
      maxRetriesInherits: "5 times",
      maxAttempts: 5,
      maxAttemptsSource: "Group",
      maxAttemptsInherits: "5 times",
      sessionDuration: 120,
      sessionDurationSource: "Group",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 104,
    name: "Vikram Jagtap",
    designation: "Sales Executive",
    designationId: 5,
    status: "Active",
    configStatus: "Custom",
    initials: "VJ",
    avatarBg: "bg-emerald-600/30 text-emerald-300 border border-emerald-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "User",
      autoAdvanceInherits: "Off",
      autoDialing: true,
      autoDialingSource: "User",
      autoDialingInherits: "Off",
      maxCallGap: 25,
      maxCallGapSource: "User",
      maxCallGapInherits: "30 sec",
      maxRetries: 3,
      maxRetriesSource: "Group",
      maxRetriesInherits: "5 times",
      maxAttempts: 4,
      maxAttemptsSource: "User",
      maxAttemptsInherits: "5 times",
      sessionDuration: 90,
      sessionDurationSource: "User",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 105,
    name: "Neha More",
    designation: "Telecaller",
    designationId: 1,
    status: "Active",
    configStatus: "Inherited",
    initials: "NM",
    avatarBg: "bg-pink-600/30 text-pink-300 border border-pink-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "Group",
      autoAdvanceInherits: "On",
      autoDialing: false,
      autoDialingSource: "Group",
      autoDialingInherits: "Off",
      maxCallGap: 30,
      maxCallGapSource: "Group",
      maxCallGapInherits: "30 sec",
      maxRetries: 3,
      maxRetriesSource: "Group",
      maxRetriesInherits: "3 times",
      maxAttempts: 5,
      maxAttemptsSource: "Group",
      maxAttemptsInherits: "5 times",
      sessionDuration: 120,
      sessionDurationSource: "Group",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 106,
    name: "Amit Patil",
    designation: "BD Executive",
    designationId: 6,
    status: "Active",
    configStatus: "Inherited",
    initials: "AP",
    avatarBg: "bg-cyan-600/30 text-cyan-300 border border-cyan-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "Group",
      autoAdvanceInherits: "On",
      autoDialing: false,
      autoDialingSource: "Group",
      autoDialingInherits: "Off",
      maxCallGap: 30,
      maxCallGapSource: "Group",
      maxCallGapInherits: "30 sec",
      maxRetries: 5,
      maxRetriesSource: "Group",
      maxRetriesInherits: "5 times",
      maxAttempts: 5,
      maxAttemptsSource: "Group",
      maxAttemptsInherits: "5 times",
      sessionDuration: 120,
      sessionDurationSource: "Group",
      sessionDurationInherits: "120 minutes",
    },
  },
  {
    id: 107,
    name: "Pooja Shetty",
    designation: "Intern",
    designationId: 7,
    status: "Active",
    configStatus: "Inherited",
    initials: "PS",
    avatarBg: "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40",
    settings: {
      autoAdvance: false,
      autoAdvanceSource: "Group",
      autoAdvanceInherits: "Off",
      autoDialing: false,
      autoDialingSource: "Group",
      autoDialingInherits: "Off",
      maxCallGap: 40,
      maxCallGapSource: "Group",
      maxCallGapInherits: "40 sec",
      maxRetries: 2,
      maxRetriesSource: "Group",
      maxRetriesInherits: "2 times",
      maxAttempts: 3,
      maxAttemptsSource: "Group",
      maxAttemptsInherits: "3 times",
      sessionDuration: 60,
      sessionDurationSource: "Group",
      sessionDurationInherits: "60 minutes",
    },
  },
  {
    id: 108,
    name: "Deepak Shinde",
    designation: "Sales Representative",
    designationId: 4,
    status: "Active",
    configStatus: "Custom",
    initials: "DS",
    avatarBg: "bg-teal-600/30 text-teal-300 border border-teal-500/40",
    settings: {
      autoAdvance: true,
      autoAdvanceSource: "User",
      autoAdvanceInherits: "Off",
      autoDialing: true,
      autoDialingSource: "User",
      autoDialingInherits: "Off",
      maxCallGap: 50,
      maxCallGapSource: "User",
      maxCallGapInherits: "30 sec",
      maxRetries: 4,
      maxRetriesSource: "User",
      maxRetriesInherits: "5 times",
      maxAttempts: 6,
      maxAttemptsSource: "User",
      maxAttemptsInherits: "5 times",
      sessionDuration: 150,
      sessionDurationSource: "User",
      sessionDurationInherits: "120 minutes",
    },
  },
];

const INITIAL_GROUP_SETTINGS: GroupSettingRow[] = [
  {
    id: 1,
    designation: "Super Admin",
    usersCount: 1,
    autoAdvance: true,
    autoDialing: true,
    maxCallGap: 30,
    maxRetries: 3,
    sessionDuration: 120,
    status: "Inherited",
  },
  {
    id: 2,
    designation: "Admin",
    usersCount: 5,
    autoAdvance: true,
    autoDialing: true,
    maxCallGap: 25,
    maxRetries: 3,
    sessionDuration: 120,
    status: "Inherited",
  },
  {
    id: 3,
    designation: "Team Lead",
    usersCount: 8,
    autoAdvance: true,
    autoDialing: true,
    maxCallGap: 30,
    maxRetries: 3,
    sessionDuration: 120,
    status: "Inherited",
  },
  {
    id: 4,
    designation: "Sales Executive",
    usersCount: 24,
    autoAdvance: true,
    autoDialing: true,
    maxCallGap: 40,
    maxRetries: 4,
    sessionDuration: 90,
    status: "Custom",
  },
  {
    id: 5,
    designation: "Telecaller",
    usersCount: 32,
    autoAdvance: true,
    autoDialing: true,
    maxCallGap: 30,
    maxRetries: 3,
    sessionDuration: 90,
    status: "Custom",
  },
  {
    id: 6,
    designation: "BD Executive",
    usersCount: 12,
    autoAdvance: false,
    autoDialing: true,
    maxCallGap: 35,
    maxRetries: 4,
    sessionDuration: 120,
    status: "Custom",
  },
  {
    id: 7,
    designation: "Intern",
    usersCount: 6,
    autoAdvance: false,
    autoDialing: false,
    maxCallGap: 50,
    maxRetries: 2,
    sessionDuration: 60,
    status: "Custom",
  },
];

function getSettingTitle(key: string, label: string): string {
  const titles: Record<string, string> = {
    autodialing: "Auto Dialing",
    auto_advance: "Auto Advance Leads",
    max_call_gap_seconds: "Max Call Gap (in seconds)",
    max_retries: "Max Retries",
    session_duration_minutes: "Session Duration (minutes)",
  };
  return titles[key] || label;
}

function getSettingSubtitle(key: string, defDescription: string | null): string {
  const subtitles: Record<string, string> = {
    autodialing: "Automatically dial the next number without manual initiation.",
    auto_advance: "Automatically move to the next lead after a call ends.",
    max_call_gap_seconds: "Set the time gap between consecutive calls.",
    max_retries: "Set the number of times a failed call will be retried (e.g., no answer, busy).",
    session_duration_minutes: "Maximum duration an agent dialing session may remain active before required refresh campaign.",
  };
  return subtitles[key] || defDescription || "Configure value for this setting.";
}

function getSettingCallout(key: string, defDescription: string | null): string {
  const callouts: Record<string, string> = {
    autodialing: "When enabled, the system will automatically dial the next number as per the call flow and rules.",
    auto_advance: "When enabled, the dialer will automatically load the next lead after the call is completed or disposition is saved.",
    max_call_gap_seconds: "Defines the waiting time between one call and the next.",
    max_retries: "The system will retry the call for certain outcomes based on this limit.",
    session_duration_minutes: "After this duration, the agent will be required to refresh the campaign to continue dialing.",
  };
  return defDescription || callouts[key] || "System parameter value applied during live calling campaigns.";
}

function getSettingUnit(key: string): string {
  if (key.includes("gap") || key.includes("second")) return "sec";
  if (key.includes("duration") || key.includes("minute")) return "min";
  if (key.includes("retries") || key.includes("count")) return "times";
  return "";
}

function getSettingStep(key: string): number {
  if (key.includes("gap") || key.includes("second")) return 5;
  if (key.includes("duration") || key.includes("minute")) return 15;
  return 1;
}

function OrganisationSettingsContent() {
  const { addToast } = useSession();
  const searchParams = useSearchParams();

  // Tab State (Defaults to 'group' if '?tab=group' query param is passed, else 'group')
  const initialTab = searchParams.get("tab") === "all" ? "all" : searchParams.get("tab") === "individual" ? "individual" : "group";
  const [activeTab, setActiveTab] = useState<TabMode>(initialTab);

  // Dynamic Settings State for "All Settings" from API
  const [definitions, setDefinitions] = useState<SettingDefinitionResponse[]>(MOCK_SETTING_DEFINITIONS);
  const [settingsValues, setSettingsValues] = useState<Record<string, any>>({
    autodialing: true,
    auto_advance: true,
    max_call_gap_seconds: 30,
    max_retries: 3,
    session_duration_minutes: 120,
  });

  // Track which keys are actively being persisted via PUT API
  const [savingKeys, setSavingKeys] = useState<Set<string>>(new Set());
  const [recentlySavedKeys, setRecentlySavedKeys] = useState<Set<string>>(new Set());

  // Ref to track last confirmed server values for rollback and diff checking
  const savedValuesRef = useRef<Record<string, any>>({
    autodialing: true,
    auto_advance: true,
    max_call_gap_seconds: 30,
    max_retries: 3,
    session_duration_minutes: 120,
  });

  // Debounce timers for All Settings stepper inputs
  const debounceTimers = useRef<Record<string, NodeJS.Timeout>>({});

  // Loading & Saving State for "All Settings"
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSavingAll, setIsSavingAll] = useState<boolean>(false);

  // Dynamic Group Settings State (Populated via GET /api/v1/admin/master-settings/groups/{designation_id})
  const [groupSettings, setGroupSettings] = useState<GroupSettingRow[]>(INITIAL_GROUP_SETTINGS);
  const [searchDesignation, setSearchDesignation] = useState<string>("");
  const [openActionMenuId, setOpenActionMenuId] = useState<number | null>(null);
  const [isLoadingGroupSettings, setIsLoadingGroupSettings] = useState<boolean>(false);
  const [isSavingGroup, setIsSavingGroup] = useState<boolean>(false);
  const [savingRowIds, setSavingRowIds] = useState<Set<number>>(new Set());

  // Individual Settings State
  const [individualUsers, setIndividualUsers] = useState<IndividualUser[]>(INITIAL_INDIVIDUAL_USERS);
  const [selectedUserId, setSelectedUserId] = useState<number>(14);
  const [userSearchQuery, setUserSearchQuery] = useState<string>("");
  const [selectedDesignationFilter, setSelectedDesignationFilter] = useState<string>("All Designations");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("All Status");
  const [isSavingIndividual, setIsSavingIndividual] = useState<boolean>(false);
  const [isResettingIndividual, setIsResettingIndividual] = useState<boolean>(false);
  const [isLoadingEffectiveSettings, setIsLoadingEffectiveSettings] = useState<boolean>(false);
  const [isLoadingEligibleUsers, setIsLoadingEligibleUsers] = useState<boolean>(false);
  const [checkedUserIds, setCheckedUserIds] = useState<number[]>([]);

  // Close 3-dots action menu on click outside
  useEffect(() => {
    const handleClickOutside = () => setOpenActionMenuId(null);
    if (openActionMenuId !== null) {
      window.addEventListener("click", handleClickOutside);
      return () => window.removeEventListener("click", handleClickOutside);
    }
  }, [openActionMenuId]);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      Object.values(debounceTimers.current).forEach(clearTimeout);
      Object.values(individualDebounceTimers.current).forEach(clearTimeout);
    };
  }, []);

  // Fetch Definitions & Global Settings on Mount
  useEffect(() => {
    let isMounted = true;

    async function loadCatalog() {
      setIsLoading(true);
      try {
        const [defs, globalData] = await Promise.all([
          getMasterSettingDefinitions(),
          getGlobalMasterSettings(),
        ]);

        if (!isMounted) return;

        if (defs && defs.length > 0) {
          setDefinitions(defs);
        }

        if (globalData?.settings) {
          setSettingsValues((prev) => ({
            ...prev,
            ...globalData.settings,
          }));
          savedValuesRef.current = {
            ...savedValuesRef.current,
            ...globalData.settings,
          };
        }
      } catch (err) {
        console.error("Failed to load settings catalog:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadCatalog();

    return () => {
      isMounted = false;
    };
  }, []);

  /**
   * Fetch Dynamic Group Settings via GET /api/v1/admin/master-settings/groups/{designation_id}
   */
  const loadDynamicGroupSettings = useCallback(async () => {
    setIsLoadingGroupSettings(true);
    try {
      // 1. Fetch designations list from the tenant hierarchy
      const designationsFromApi = await getDesignationsList();

      let targetDesignations: { id: number; designation: string; usersCount: number }[] = [];

      if (Array.isArray(designationsFromApi) && designationsFromApi.length > 0) {
        targetDesignations = designationsFromApi.map((d: any, index: number) => ({
          id: Number(d.id || d.designation_id || index + 1),
          designation: d.title || d.name || `Designation ${d.id}`,
          usersCount: d.user_count ?? d.users_count ?? d.employee_count ?? 1,
        }));
      } else {
        targetDesignations = INITIAL_GROUP_SETTINGS.map((row) => ({
          id: row.id,
          designation: row.designation,
          usersCount: row.usersCount,
        }));
      }

      // 2. Fetch GET /api/v1/admin/master-settings/groups/{designation_id} for each designation
      const groupResults = await Promise.allSettled(
        targetDesignations.map(async (d) => {
          try {
            const data: GroupSettingsResponse = await getGroupMasterSettings(d.id);
            return { d, data };
          } catch {
            return { d, data: null };
          }
        })
      );

      // 3. Transform API responses into GroupSettingRow format
      const dynamicRows: GroupSettingRow[] = groupResults.map((result, idx) => {
        const d = targetDesignations[idx];

        if (result.status === "fulfilled" && result.value.data) {
          const res = result.value.data;
          const customOverrides = res.settings || {};
          const inherited = res.inherited_from_global || {};
          const hasOverrides = Object.keys(customOverrides).length > 0;

          return {
            id: res.designation_id || d.id,
            designation: res.designation_title || d.designation,
            usersCount: d.usersCount,
            autoAdvance:
              customOverrides.auto_advance !== undefined
                ? Boolean(customOverrides.auto_advance)
                : Boolean(inherited.auto_advance ?? true),
            autoDialing:
              customOverrides.autodialing !== undefined
                ? Boolean(customOverrides.autodialing)
                : Boolean(inherited.autodialing ?? true),
            maxCallGap: Number(
              customOverrides.max_call_gap_seconds ??
                inherited.max_call_gap_seconds ??
                30
            ),
            maxRetries: Number(
              customOverrides.max_retries ?? inherited.max_retries ?? 3
            ),
            sessionDuration: Number(
              customOverrides.session_duration_minutes ??
                inherited.session_duration_minutes ??
                120
            ),
            status: hasOverrides ? "Custom" : "Inherited",
            customKeys: Object.keys(customOverrides),
            inheritedValues: inherited,
            isDirty: false,
          };
        } else {
          // Fallback to initial values if 404 / not configured yet
          const initialMatch = INITIAL_GROUP_SETTINGS.find((r) => r.id === d.id);
          return (
            initialMatch || {
              id: d.id,
              designation: d.designation,
              usersCount: d.usersCount,
              autoAdvance: true,
              autoDialing: true,
              maxCallGap: 30,
              maxRetries: 3,
              sessionDuration: 120,
              status: "Inherited" as const,
              customKeys: [],
              inheritedValues: {},
              isDirty: false,
            }
          );
        }
      });

      setGroupSettings(dynamicRows);
    } catch (error) {
      console.error("Failed to load group master settings:", error);
    } finally {
      setIsLoadingGroupSettings(false);
    }
  }, []);

  // Trigger dynamic loading on mount or when switching to 'group' tab
  useEffect(() => {
    loadDynamicGroupSettings();
  }, [loadDynamicGroupSettings]);

  /**
   * Persists a single setting key via PUT /api/v1/admin/master-settings/global
   */
  const persistSetting = useCallback(
    async (key: string, value: any, previousValue: any, labelText?: string) => {
      if (savedValuesRef.current[key] === value) {
        return;
      }

      setSavingKeys((prev) => new Set(prev).add(key));

      try {
        const response = await updateGlobalMasterSettings({ [key]: value });

        const updatedResolvedValue =
          response && typeof response === "object" && response[key] !== undefined
            ? response[key]
            : value;

        savedValuesRef.current[key] = updatedResolvedValue;

        setSettingsValues((prev) => ({
          ...prev,
          [key]: updatedResolvedValue,
        }));

        setRecentlySavedKeys((prev) => new Set(prev).add(key));
        setTimeout(() => {
          setRecentlySavedKeys((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
        }, 1800);
      } catch (err: any) {
        setSettingsValues((prev) => ({
          ...prev,
          [key]: previousValue,
        }));

        const errorMsg =
          err?.message ||
          err?.detail ||
          (err?.code === "FORBIDDEN"
            ? "Access denied. Super Admin role required."
            : err?.code === "VALIDATION_ERROR"
            ? `Validation error for '${key}'.`
            : `Failed to update ${labelText || key}.`);

        if (addToast) {
          addToast(errorMsg, "error");
        }
      } finally {
        setSavingKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [addToast]
  );

  const debouncedPersistSetting = useCallback(
    (key: string, value: any, previousValue: any, labelText?: string, delay: number = 450) => {
      if (debounceTimers.current[key]) {
        clearTimeout(debounceTimers.current[key]);
      }

      debounceTimers.current[key] = setTimeout(() => {
        delete debounceTimers.current[key];
        persistSetting(key, value, previousValue, labelText);
      }, delay);
    },
    [persistSetting]
  );

  const handleToggleClick = (def: SettingDefinitionResponse) => {
    if (savingKeys.has(def.key)) return;
    const currentVal = Boolean(settingsValues[def.key] ?? def.default_value);
    const nextVal = !currentVal;
    const prevVal = currentVal;

    setSettingsValues((prev) => ({ ...prev, [def.key]: nextVal }));
    persistSetting(def.key, nextVal, prevVal, def.label);
  };

  const handleStepperChange = (
    def: SettingDefinitionResponse,
    direction: "up" | "down",
    step: number,
    min: number,
    max: number
  ) => {
    const currentVal = Number(settingsValues[def.key] ?? def.default_value);
    const nextVal =
      direction === "up"
        ? Math.min(max, currentVal + step)
        : Math.max(min, currentVal - step);

    if (nextVal === currentVal) return;

    const prevVal = savedValuesRef.current[def.key] ?? currentVal;
    setSettingsValues((prev) => ({ ...prev, [def.key]: nextVal }));
    debouncedPersistSetting(def.key, nextVal, prevVal, def.label, 450);
  };

  const handleNumberInputChange = (key: string, rawVal: string) => {
    setSettingsValues((prev) => ({ ...prev, [key]: rawVal }));
  };

  const handleNumberInputCommit = (
    def: SettingDefinitionResponse,
    min: number,
    max: number
  ) => {
    const rawVal = settingsValues[def.key];
    let numVal = Number(rawVal);

    if (isNaN(numVal) || rawVal === "" || rawVal === null || rawVal === undefined) {
      numVal = Number(savedValuesRef.current[def.key] ?? def.default_value);
    }

    if (numVal > max) {
      if (addToast) {
        addToast(`Setting '${def.key}' value must be <= ${max}.`, "warning");
      }
      numVal = max;
    } else if (numVal < min) {
      if (addToast) {
        addToast(`Setting '${def.key}' value must be >= ${min}.`, "warning");
      }
      numVal = min;
    }

    setSettingsValues((prev) => ({ ...prev, [def.key]: numVal }));

    const prevVal = savedValuesRef.current[def.key] ?? def.default_value;
    if (numVal !== prevVal) {
      persistSetting(def.key, numVal, prevVal, def.label);
    }
  };

  const handleSaveAll = async () => {
    setIsSavingAll(true);
    try {
      const response = await updateGlobalMasterSettings(settingsValues);
      if (response && typeof response === "object") {
        savedValuesRef.current = { ...savedValuesRef.current, ...response };
        setSettingsValues((prev) => ({ ...prev, ...response }));
      } else {
        savedValuesRef.current = { ...settingsValues };
      }
      if (addToast) {
        addToast("Organisation settings saved successfully!", "success");
      }
    } catch (err: any) {
      const errorMsg =
        err?.message ||
        err?.detail ||
        (err?.code === "FORBIDDEN"
          ? "Access denied. Super Admin role required."
          : "Failed to save organisation settings.");
      if (addToast) {
        addToast(errorMsg, "error");
      }
    } finally {
      setIsSavingAll(false);
    }
  };

  // ==========================================
  // GROUP SETTINGS INTERACTIVE & PUT API HANDLERS
  // ==========================================

  const updateGroupRow = (
    id: number,
    updater: (prev: GroupSettingRow) => GroupSettingRow,
    changedSettingKey?: string
  ) => {
    setGroupSettings((prev) =>
      prev.map((row) => {
        if (row.id === id) {
          const updated = updater(row);
          const nextCustomKeys = new Set(row.customKeys || []);
          if (changedSettingKey) {
            nextCustomKeys.add(changedSettingKey);
          }
          return {
            ...updated,
            status: "Custom",
            customKeys: Array.from(nextCustomKeys),
            isDirty: true,
          };
        }
        return row;
      })
    );
  };

  const handleGroupToggle = (id: number, field: "autoAdvance" | "autoDialing") => {
    const settingKey = field === "autoAdvance" ? "auto_advance" : "autodialing";
    updateGroupRow(
      id,
      (row) => ({
        ...row,
        [field]: !row[field],
      }),
      settingKey
    );
  };

  const handleGroupStepper = (
    id: number,
    field: "maxCallGap" | "maxRetries" | "sessionDuration",
    direction: "up" | "down",
    step: number,
    min: number,
    max: number
  ) => {
    const fieldToSettingKey: Record<string, string> = {
      maxCallGap: "max_call_gap_seconds",
      maxRetries: "max_retries",
      sessionDuration: "session_duration_minutes",
    };
    updateGroupRow(
      id,
      (row) => {
        const current = row[field];
        const next =
          direction === "up" ? Math.min(max, current + step) : Math.max(min, current - step);
        return { ...row, [field]: next };
      },
      fieldToSettingKey[field]
    );
  };

  const handleGroupNumberInput = (
    id: number,
    field: "maxCallGap" | "maxRetries" | "sessionDuration",
    val: number,
    min: number,
    max: number
  ) => {
    const clamped = Math.max(min, Math.min(max, isNaN(val) ? min : val));
    const fieldToSettingKey: Record<string, string> = {
      maxCallGap: "max_call_gap_seconds",
      maxRetries: "max_retries",
      sessionDuration: "session_duration_minutes",
    };
    updateGroupRow(id, (row) => ({ ...row, [field]: clamped }), fieldToSettingKey[field]);
  };

  /**
   * Builds the custom overrides dictionary for PUT /api/v1/admin/master-settings/groups/{designation_id}
   */
  const buildGroupPayload = (row: GroupSettingRow): Record<string, any> => {
    if (row.status === "Inherited") {
      return {};
    }

    const payload: Record<string, any> = {};
    const customKeys = new Set(row.customKeys || []);
    const allowedKeys = new Set(
      definitions && definitions.length > 0
        ? definitions.map((d) => d.key)
        : ["autodialing", "auto_advance", "max_call_gap_seconds", "max_retries", "session_duration_minutes"]
    );

    if (
      allowedKeys.has("autodialing") &&
      (customKeys.has("autodialing") || row.autoDialing !== row.inheritedValues?.autodialing)
    ) {
      payload.autodialing = row.autoDialing;
    }
    if (
      allowedKeys.has("auto_advance") &&
      (customKeys.has("auto_advance") || row.autoAdvance !== row.inheritedValues?.auto_advance)
    ) {
      payload.auto_advance = row.autoAdvance;
    }
    if (
      allowedKeys.has("max_call_gap_seconds") &&
      (customKeys.has("max_call_gap_seconds") || row.maxCallGap !== row.inheritedValues?.max_call_gap_seconds)
    ) {
      payload.max_call_gap_seconds = row.maxCallGap;
    }
    if (
      allowedKeys.has("max_retries") &&
      (customKeys.has("max_retries") || row.maxRetries !== row.inheritedValues?.max_retries)
    ) {
      payload.max_retries = row.maxRetries;
    }
    if (
      allowedKeys.has("session_duration_minutes") &&
      (customKeys.has("session_duration_minutes") || row.sessionDuration !== row.inheritedValues?.session_duration_minutes)
    ) {
      payload.session_duration_minutes = row.sessionDuration;
    }

    // If marked custom but fields haven't deviated from inherited, send full set of valid keys
    if (Object.keys(payload).length === 0) {
      if (allowedKeys.has("autodialing")) payload.autodialing = row.autoDialing;
      if (allowedKeys.has("auto_advance")) payload.auto_advance = row.autoAdvance;
      if (allowedKeys.has("max_call_gap_seconds")) payload.max_call_gap_seconds = row.maxCallGap;
      if (allowedKeys.has("max_retries")) payload.max_retries = row.maxRetries;
      if (allowedKeys.has("session_duration_minutes")) payload.session_duration_minutes = row.sessionDuration;
    }

    return payload;
  };

  /**
   * Persists a single designation's settings via PUT /api/v1/admin/master-settings/groups/{designation_id}
   */
  const handleSaveSingleDesignation = async (id: number) => {
    const row = groupSettings.find((r) => r.id === id);
    if (!row) return;

    setSavingRowIds((prev) => new Set(prev).add(id));
    try {
      const payload = buildGroupPayload(row);
      const res: GroupSettingsResponse = await updateGroupMasterSettings(row.id, payload);

      const customOverrides = res.settings || {};
      const inherited = res.inherited_from_global || {};
      const hasOverrides = Object.keys(customOverrides).length > 0;

      setGroupSettings((prev) =>
        prev.map((r) => {
          if (r.id === id) {
            return {
              ...r,
              designation: res.designation_title || r.designation,
              autoAdvance:
                customOverrides.auto_advance !== undefined
                  ? Boolean(customOverrides.auto_advance)
                  : Boolean(inherited.auto_advance ?? true),
              autoDialing:
                customOverrides.autodialing !== undefined
                  ? Boolean(customOverrides.autodialing)
                  : Boolean(inherited.autodialing ?? true),
              maxCallGap: Number(
                customOverrides.max_call_gap_seconds ??
                  inherited.max_call_gap_seconds ??
                  30
              ),
              maxRetries: Number(
                customOverrides.max_retries ?? inherited.max_retries ?? 3
              ),
              sessionDuration: Number(
                customOverrides.session_duration_minutes ??
                  inherited.session_duration_minutes ??
                  120
              ),
              status: hasOverrides ? "Custom" : "Inherited",
              customKeys: Object.keys(customOverrides),
              inheritedValues: inherited,
              isDirty: false,
            };
          }
          return r;
        })
      );

      if (addToast) {
        addToast(`Settings for ${res.designation_title || row.designation} updated successfully!`, "success");
      }
    } catch (err: any) {
      const errorMsg =
        err?.message ||
        err?.detail ||
        (err?.code === "VALIDATION_ERROR"
          ? "Validation error: setting value exceeds boundary."
          : err?.code === "BAD_REQUEST"
          ? "Bad request: unknown setting key."
          : err?.code === "FORBIDDEN"
          ? "Access denied. Admin role required."
          : `Failed to update settings for ${row.designation}.`);
      if (addToast) {
        addToast(errorMsg, "error");
      }
    } finally {
      setSavingRowIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  /**
   * Reverts a designation back to Inherited by calling DELETE /api/v1/admin/master-settings/overrides
   */
  const handleResetRowToInherited = async (id: number, keys?: string[]) => {
    setSavingRowIds((prev) => new Set(prev).add(id));
    try {
      // 1. Physically remove custom overrides via DELETE /overrides
      const deleteRes = await resetMasterSettingsOverrides({
        scope_type: "group",
        scope_id: id,
        keys: keys && keys.length > 0 ? keys : null,
      });

      // 2. Fetch fresh resolved settings from GET /groups/{id}
      const freshData: GroupSettingsResponse = await getGroupMasterSettings(id);
      const inherited = freshData?.inherited_from_global || {};
      const customOverrides = freshData?.settings || {};
      const hasOverrides = Object.keys(customOverrides).length > 0;

      setGroupSettings((prev) =>
        prev.map((row) => {
          if (row.id === id) {
            return {
              ...row,
              autoAdvance:
                customOverrides.auto_advance !== undefined
                  ? Boolean(customOverrides.auto_advance)
                  : Boolean(inherited.auto_advance ?? true),
              autoDialing:
                customOverrides.autodialing !== undefined
                  ? Boolean(customOverrides.autodialing)
                  : Boolean(inherited.autodialing ?? true),
              maxCallGap: Number(
                customOverrides.max_call_gap_seconds ??
                  inherited.max_call_gap_seconds ??
                  30
              ),
              maxRetries: Number(
                customOverrides.max_retries ?? inherited.max_retries ?? 3
              ),
              sessionDuration: Number(
                customOverrides.session_duration_minutes ??
                  inherited.session_duration_minutes ??
                  120
              ),
              status: hasOverrides ? "Custom" : "Inherited",
              customKeys: Object.keys(customOverrides),
              inheritedValues: inherited,
              isDirty: false,
            };
          }
          return row;
        })
      );

      if (addToast) {
        addToast(
          deleteRes?.message || "Custom overrides reverted to inherited defaults.",
          "info"
        );
      }
    } catch (err: any) {
      const errorMsg =
        err?.message ||
        err?.detail ||
        (err?.code === "FORBIDDEN"
          ? "Access denied. Admin role required."
          : "Failed to revert designation overrides.");
      if (addToast) {
        addToast(errorMsg, "error");
      }
    } finally {
      setSavingRowIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  /**
   * Reverts ALL custom designations back to company defaults via DELETE /overrides
   */
  const handleResetAllGroups = async () => {
    const customRows = groupSettings.filter((r) => r.status === "Custom");
    if (customRows.length === 0) {
      if (addToast) {
        addToast("All designations are already inheriting global defaults.", "info");
      }
      return;
    }

    setIsSavingGroup(true);
    try {
      await Promise.all(
        customRows.map((row) =>
          resetMasterSettingsOverrides({
            scope_type: "group",
            scope_id: row.id,
          })
        )
      );

      if (addToast) {
        addToast("All custom designation overrides reverted to inherited company defaults.", "success");
      }
      await loadDynamicGroupSettings();
    } catch (err: any) {
      if (addToast) {
        addToast(err?.message || "Failed to revert all designation overrides.", "error");
      }
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleDiscardGroupChanges = () => {
    loadDynamicGroupSettings();
    if (addToast) {
      addToast("Discarded changes and reloaded from server", "info");
    }
  };

  /**
   * Persists all modified designations via PUT /api/v1/admin/master-settings/groups/{designation_id}
   */
  const handleSaveGroupSettings = async () => {
    setIsSavingGroup(true);
    let successCount = 0;
    let lastErrorMessage = "";

    try {
      await Promise.all(
        groupSettings.map(async (row) => {
          const payload = buildGroupPayload(row);
          await updateGroupMasterSettings(row.id, payload);
          successCount++;
        })
      );
      if (addToast) {
        addToast("All designation settings updated successfully!", "success");
      }
      await loadDynamicGroupSettings();
    } catch (err: any) {
      lastErrorMessage = err?.message || err?.detail || "Failed to update designation settings";
      if (addToast) {
        addToast(lastErrorMessage, "error");
      }
    } finally {
      setIsSavingGroup(false);
    }
  };

  // Filter group rows by search
  const filteredGroupRows = groupSettings.filter((row) =>
    row.designation.toLowerCase().includes(searchDesignation.trim().toLowerCase())
  );

  const individualDebounceTimers = useRef<Record<string, NodeJS.Timeout>>({});
  const checkedUserIdsRef = useRef<number[]>([]);
  useEffect(() => {
    checkedUserIdsRef.current = checkedUserIds;
  }, [checkedUserIds]);

  /**
   * Applies user-level setting override:
   * - If `checkedUserIds.length > 0`: calls POST /api/v1/admin/master-settings/bulk-users with atomic: false
   * - Otherwise: calls PUT /api/v1/admin/master-settings/users/{user_id}
   */
  const applyUserSettingUpdate = async (
    userId: number,
    patch: Record<string, any>,
    settingNameForToast?: string
  ) => {
    const currentChecked = checkedUserIdsRef.current;
    const isBulk = currentChecked.length > 0;

    if (isBulk) {
      try {
        const bulkRes = await applyBulkUserSettings({
          user_ids: currentChecked,
          settings: patch,
          atomic: false,
        });

        const successfulIds = new Set(bulkRes.user_ids || []);

        // Update local state for all successful users
        setIndividualUsers((prev) =>
          prev.map((u) => {
            if (!successfulIds.has(u.id)) return u;
            const updatedSettings = { ...u.settings };

            if (patch.auto_advance !== undefined) {
              updatedSettings.autoAdvance = patch.auto_advance;
              updatedSettings.autoAdvanceSource = "User";
            }
            if (patch.autodialing !== undefined) {
              updatedSettings.autoDialing = patch.autodialing;
              updatedSettings.autoDialingSource = "User";
            }
            if (patch.max_call_gap_seconds !== undefined) {
              updatedSettings.maxCallGap = Number(patch.max_call_gap_seconds);
              updatedSettings.maxCallGapSource = "User";
            }
            if (patch.max_retries !== undefined) {
              updatedSettings.maxRetries = Number(patch.max_retries);
              updatedSettings.maxRetriesSource = "User";
            }
            if (patch.session_duration_minutes !== undefined) {
              updatedSettings.sessionDuration = Number(patch.session_duration_minutes);
              updatedSettings.sessionDurationSource = "User";
            }

            return {
              ...u,
              configStatus: "Custom",
              settings: updatedSettings,
            };
          })
        );

        // If the currently selected user was among the successful ones, refresh their effective settings
        if (successfulIds.has(selectedUserId)) {
          await loadUserEffectiveSettings(selectedUserId);
        }

        // Inform user via toast
        if (addToast) {
          if (bulkRes.rejected_users && bulkRes.rejected_users.length > 0) {
            const rejectedNames = bulkRes.rejected_users.map((r) => r.user_name).join(", ");
            if (bulkRes.applied_user_count > 0) {
              addToast(
                `Updated ${settingNameForToast || "setting"} for ${bulkRes.applied_user_count} user(s). Skipped ${bulkRes.rejected_users.length} (${rejectedNames}: plan feature restricted).`,
                "info"
              );
            } else {
              addToast(
                `Could not apply ${settingNameForToast || "setting"}: ${bulkRes.rejected_users.map((r) => `${r.user_name} (${r.reason})`).join("; ")}`,
                "error"
              );
            }
          } else {
            addToast(
              `Updated ${settingNameForToast || "setting"} for all ${bulkRes.applied_user_count} selected user(s).`,
              "success"
            );
          }
        }
        return true;
      } catch (err: any) {
        const errMsg = err?.message || err?.detail || "Failed to update bulk user settings.";
        if (addToast) {
          addToast(errMsg, "error");
        }
        await loadUserEffectiveSettings(selectedUserId);
        return false;
      }
    }

    try {
      const res = await updateUserMasterSettings(userId, patch);
      if (res && res.settings) {
        setIndividualUsers((prev) =>
          prev.map((u) => {
            if (u.id !== userId) return u;
            const autoAdvanceSetting = res.settings.auto_advance;
            const autodialingSetting = res.settings.autodialing;
            const maxCallGapSetting = res.settings.max_call_gap_seconds;
            const maxRetriesSetting = res.settings.max_retries;
            const sessionDurationSetting = res.settings.session_duration_minutes;

            const hasUserOverride = Object.values(res.settings).some(
              (s) => s.source?.toLowerCase() === "user" || s.is_overridden === true
            );

            return {
              ...u,
              configStatus: hasUserOverride ? "Custom" : "Inherited",
              settings: {
                ...u.settings,
                autoAdvance: autoAdvanceSetting?.value ?? u.settings.autoAdvance,
                autoAdvanceSource: formatSettingSource(autoAdvanceSetting?.source),
                autoAdvanceInherits:
                  autoAdvanceSetting?.inherited_value !== undefined
                    ? autoAdvanceSetting.inherited_value ? "On" : "Off"
                    : u.settings.autoAdvanceInherits,

                autoDialing: autodialingSetting?.value ?? u.settings.autoDialing,
                autoDialingSource: formatSettingSource(autodialingSetting?.source),
                autoDialingInherits:
                  autodialingSetting?.inherited_value !== undefined
                    ? autodialingSetting.inherited_value ? "On" : "Off"
                    : u.settings.autoDialingInherits,

                maxCallGap: Number(maxCallGapSetting?.value ?? u.settings.maxCallGap),
                maxCallGapSource: formatSettingSource(maxCallGapSetting?.source),
                maxCallGapInherits:
                  maxCallGapSetting?.inherited_value !== undefined
                    ? `${maxCallGapSetting.inherited_value} sec`
                    : u.settings.maxCallGapInherits,

                maxRetries: Number(maxRetriesSetting?.value ?? u.settings.maxRetries),
                maxRetriesSource: formatSettingSource(maxRetriesSetting?.source),
                maxRetriesInherits:
                  maxRetriesSetting?.inherited_value !== undefined
                    ? `${maxRetriesSetting.inherited_value} times`
                    : u.settings.maxRetriesInherits,

                sessionDuration: Number(sessionDurationSetting?.value ?? u.settings.sessionDuration),
                sessionDurationSource: formatSettingSource(sessionDurationSetting?.source),
                sessionDurationInherits:
                  sessionDurationSetting?.inherited_value !== undefined
                    ? `${sessionDurationSetting.inherited_value} minutes`
                    : u.settings.sessionDurationInherits,
              },
            };
          })
        );
      }
      if (addToast && settingNameForToast) {
        addToast(`Updated ${settingNameForToast} override for user.`, "success");
      }
      return true;
    } catch (err: any) {
      const errMsg = err?.message || err?.detail || "Failed to update user setting.";
      if (addToast) {
        addToast(errMsg, "error");
      }
      await loadUserEffectiveSettings(userId);
      return false;
    }
  };

  const handleToggleIndividualSetting = async (key: "autoAdvance" | "autoDialing") => {
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (!targetUser) return;

    const currentVal = targetUser.settings[key];
    const nextVal = !currentVal;

    const isBulk = checkedUserIds.length > 0;
    const targetUserIds = isBulk ? checkedUserIds : [selectedUserId];

    // Optimistically update UI
    setIndividualUsers((prev) =>
      prev.map((user) => {
        if (!targetUserIds.includes(user.id)) return user;
        return {
          ...user,
          configStatus: "Custom",
          settings: {
            ...user.settings,
            [key]: nextVal,
            [`${key}Source`]: "User",
          },
        };
      })
    );

    const backendKey = key === "autoAdvance" ? "auto_advance" : "autodialing";
    const label = key === "autoAdvance" ? "Auto Advance Leads" : "Auto Dialing";
    await applyUserSettingUpdate(selectedUserId, { [backendKey]: nextVal }, label);
  };

  const triggerDebouncedUserSettingUpdate = (
    backendKey: string,
    value: number,
    label: string
  ) => {
    if (individualDebounceTimers.current[backendKey]) {
      clearTimeout(individualDebounceTimers.current[backendKey]);
    }
    individualDebounceTimers.current[backendKey] = setTimeout(async () => {
      await applyUserSettingUpdate(selectedUserId, { [backendKey]: value }, label);
    }, 600);
  };

  const handleIndividualStepper = (
    key: "maxCallGap" | "maxRetries" | "sessionDuration",
    direction: "up" | "down",
    step: number,
    min: number,
    max: number
  ) => {
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (!targetUser) return;

    const currentVal = targetUser.settings[key];
    const nextVal =
      direction === "up"
        ? Math.min(max, currentVal + step)
        : Math.max(min, currentVal - step);

    const isBulk = checkedUserIds.length > 0;
    const targetUserIds = isBulk ? checkedUserIds : [selectedUserId];

    setIndividualUsers((prev) =>
      prev.map((user) => {
        if (!targetUserIds.includes(user.id)) return user;
        return {
          ...user,
          configStatus: "Custom",
          settings: {
            ...user.settings,
            [key]: nextVal,
            [`${key}Source`]: "User",
          },
        };
      })
    );

    const keyMap: Record<string, { backendKey: string; label: string }> = {
      maxCallGap: { backendKey: "max_call_gap_seconds", label: "Max Call Gap" },
      maxRetries: { backendKey: "max_retries", label: "Max Retries" },
      sessionDuration: { backendKey: "session_duration_minutes", label: "Session Duration" },
    };

    const mapping = keyMap[key];
    if (mapping) {
      triggerDebouncedUserSettingUpdate(mapping.backendKey, nextVal, mapping.label);
    }
  };

  const handleIndividualNumberInput = (
    key: "maxCallGap" | "maxRetries" | "sessionDuration",
    value: number,
    min: number,
    max: number
  ) => {
    const clamped = isNaN(value) ? min : Math.min(max, Math.max(min, value));

    const isBulk = checkedUserIds.length > 0;
    const targetUserIds = isBulk ? checkedUserIds : [selectedUserId];

    setIndividualUsers((prev) =>
      prev.map((user) => {
        if (!targetUserIds.includes(user.id)) return user;
        return {
          ...user,
          configStatus: "Custom",
          settings: {
            ...user.settings,
            [key]: clamped,
            [`${key}Source`]: "User",
          },
        };
      })
    );

    const keyMap: Record<string, { backendKey: string; label: string }> = {
      maxCallGap: { backendKey: "max_call_gap_seconds", label: "Max Call Gap" },
      maxRetries: { backendKey: "max_retries", label: "Max Retries" },
      sessionDuration: { backendKey: "session_duration_minutes", label: "Session Duration" },
    };

    const mapping = keyMap[key];
    if (mapping) {
      triggerDebouncedUserSettingUpdate(mapping.backendKey, clamped, mapping.label);
    }
  };

  const handleResetUserToGroupSettings = async () => {
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (!targetUser) return;
    setIsResettingIndividual(true);
    try {
      const res = await resetMasterSettingsOverrides({
        scope_type: "user",
        scope_id: targetUser.id,
        keys: null,
      });
      await loadUserEffectiveSettings(targetUser.id);
      setIndividualUsers((prev) =>
        prev.map((u) => {
          if (u.id !== targetUser.id) return u;
          return {
            ...u,
            configStatus: "Inherited",
          };
        })
      );
      if (addToast) {
        addToast(
          res?.message || `Reset ${targetUser.name}'s settings to inherit from ${targetUser.designation}.`,
          "success"
        );
      }
    } catch (err: any) {
      if (addToast) {
        addToast(err?.message || err?.detail || "Failed to reset user overrides.", "error");
      }
    } finally {
      setIsResettingIndividual(false);
    }
  };

  const handleViewUserGroupSettings = () => {
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (targetUser) {
      setSearchDesignation(targetUser.designation);
    }
    setActiveTab("group");
  };

  const handleResetIndividualToDefault = async () => {
    const isBulk = checkedUserIds.length > 0;
    const targetUserIds = isBulk ? checkedUserIds : [selectedUserId];
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (!targetUser && targetUserIds.length === 0) return;

    setIsResettingIndividual(true);
    try {
      if (isBulk) {
        let totalReset = 0;
        for (const uid of targetUserIds) {
          const res = await resetMasterSettingsOverrides({
            scope_type: "user",
            scope_id: uid,
            keys: null,
          });
          totalReset += res?.keys_reset?.length || 0;
          await loadUserEffectiveSettings(uid);
        }

        setIndividualUsers((prev) =>
          prev.map((u) => {
            if (!targetUserIds.includes(u.id)) return u;
            return {
              ...u,
              configStatus: "Inherited",
            };
          })
        );

        if (addToast) {
          addToast(
            `Successfully reverted overrides for ${targetUserIds.length} user(s) to inherited defaults.`,
            "success"
          );
        }
      } else {
        const res = await resetMasterSettingsOverrides({
          scope_type: "user",
          scope_id: targetUser!.id,
          keys: null,
        });
        await loadUserEffectiveSettings(targetUser!.id);

        setIndividualUsers((prev) =>
          prev.map((u) => {
            if (u.id !== targetUser!.id) return u;
            return {
              ...u,
              configStatus: "Inherited",
            };
          })
        );

        if (addToast) {
          addToast(
            res?.message || `Reverted overrides for ${targetUser!.name} to defaults.`,
            "success"
          );
        }
      }
    } catch (err: any) {
      if (addToast) {
        addToast(err?.message || err?.detail || "Failed to reset user settings.", "error");
      }
    } finally {
      setIsResettingIndividual(false);
    }
  };

  const handleDiscardIndividualChanges = async () => {
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (!targetUser) return;
    await loadUserEffectiveSettings(targetUser.id);
    if (addToast) {
      addToast(`Reloaded current server settings for ${targetUser.name}.`, "info");
    }
  };

  const handleSaveIndividualSettings = async () => {
    const targetUser = individualUsers.find((u) => u.id === selectedUserId);
    if (!targetUser) return;
    setIsSavingIndividual(true);
    try {
      const payload = {
        auto_advance: targetUser.settings.autoAdvance,
        autodialing: targetUser.settings.autoDialing,
        max_call_gap_seconds: targetUser.settings.maxCallGap,
        max_retries: targetUser.settings.maxRetries,
        session_duration_minutes: targetUser.settings.sessionDuration,
      };

      const isBulk = checkedUserIds.length > 0;
      if (isBulk) {
        const bulkRes = await applyBulkUserSettings({
          user_ids: checkedUserIds,
          settings: payload,
          atomic: false,
        });

        const successfulIds = new Set(bulkRes.user_ids || []);
        setIndividualUsers((prev) =>
          prev.map((u) => {
            if (!successfulIds.has(u.id)) return u;
            return {
              ...u,
              configStatus: "Custom",
              settings: {
                ...u.settings,
                autoAdvance: payload.auto_advance,
                autoAdvanceSource: "User",
                autoDialing: payload.autodialing,
                autoDialingSource: "User",
                maxCallGap: payload.max_call_gap_seconds,
                maxCallGapSource: "User",
                maxRetries: payload.max_retries,
                maxRetriesSource: "User",
                sessionDuration: payload.session_duration_minutes,
                sessionDurationSource: "User",
              },
            };
          })
        );

        if (successfulIds.has(selectedUserId)) {
          await loadUserEffectiveSettings(selectedUserId);
        }

        if (bulkRes.rejected_users && bulkRes.rejected_users.length > 0) {
          const rejectedNames = bulkRes.rejected_users.map((r) => r.user_name).join(", ");
          if (bulkRes.applied_user_count > 0) {
            addToast?.(
              `Saved settings for ${bulkRes.applied_user_count} user(s). Skipped ${bulkRes.rejected_users.length} (${rejectedNames}: plan feature restricted).`,
              "info"
            );
          } else {
            addToast?.(
              `Bulk save failed: ${bulkRes.rejected_users.map((r) => `${r.user_name} (${r.reason})`).join("; ")}`,
              "error"
            );
          }
        } else {
          addToast?.(
            `Successfully saved settings for all ${bulkRes.applied_user_count} selected user(s)!`,
            "success"
          );
        }
      } else {
        await updateUserMasterSettings(targetUser.id, payload);
        await loadUserEffectiveSettings(targetUser.id);
        if (addToast) {
          addToast(`Settings for ${targetUser.name} successfully saved!`, "success");
        }
      }
    } catch (err: any) {
      const errMsg = err?.message || err?.detail || "Failed to save settings for user.";
      if (addToast) {
        addToast(errMsg, "error");
      }
      await loadUserEffectiveSettings(targetUser.id);
    } finally {
      setIsSavingIndividual(false);
    }
  };

  const formatSettingSource = (src?: string): "User" | "Group" | "Global" => {
    if (!src) return "Global";
    const s = src.toLowerCase();
    if (s.includes("user")) return "User";
    if (s.includes("group") || s.includes("designation")) return "Group";
    return "Global";
  };

  /**
   * Fetches effective settings for a user via GET /api/v1/admin/master-settings/users/{user_id}/effective
   */
  const loadUserEffectiveSettings = useCallback(
    async (userId: number) => {
      setIsLoadingEffectiveSettings(true);
      try {
        const res = await getUserEffectiveMasterSettings(userId);
        if (!res || !res.settings) return;

        setIndividualUsers((prev) => {
          const userExists = prev.some((u) => u.id === userId);
          const autoAdvanceSetting = res.settings.auto_advance;
          const autodialingSetting = res.settings.autodialing;
          const maxCallGapSetting = res.settings.max_call_gap_seconds;
          const maxRetriesSetting = res.settings.max_retries;
          const maxAttemptsSetting = res.settings.max_attempts;
          const sessionDurationSetting = res.settings.session_duration_minutes;

          // Determine if any setting is overridden by user
          const hasUserOverride = Object.values(res.settings).some(
            (s) => s.source?.toLowerCase() === "user" || s.is_overridden === true
          );

          const updatedSettings: IndividualUserSettings = {
            autoAdvance: autoAdvanceSetting?.value ?? true,
            autoAdvanceSource: formatSettingSource(autoAdvanceSetting?.source),
            autoAdvanceInherits:
              autoAdvanceSetting?.inherited_value !== undefined
                ? autoAdvanceSetting.inherited_value
                  ? "On"
                  : "Off"
                : "On",

            autoDialing: autodialingSetting?.value ?? false,
            autoDialingSource: formatSettingSource(autodialingSetting?.source),
            autoDialingInherits:
              autodialingSetting?.inherited_value !== undefined
                ? autodialingSetting.inherited_value
                  ? "On"
                  : "Off"
                : "Off",

            maxCallGap: Number(maxCallGapSetting?.value ?? 30),
            maxCallGapSource: formatSettingSource(maxCallGapSetting?.source),
            maxCallGapInherits:
              maxCallGapSetting?.inherited_value !== undefined
                ? `${maxCallGapSetting.inherited_value} sec`
                : "30 sec",

            maxRetries: Number(maxRetriesSetting?.value ?? 3),
            maxRetriesSource: formatSettingSource(maxRetriesSetting?.source),
            maxRetriesInherits:
              maxRetriesSetting?.inherited_value !== undefined
                ? `${maxRetriesSetting.inherited_value} times`
                : "3 times",

            maxAttempts: Number(maxAttemptsSetting?.value ?? 5),
            maxAttemptsSource: formatSettingSource(maxAttemptsSetting?.source),
            maxAttemptsInherits:
              maxAttemptsSetting?.inherited_value !== undefined
                ? `${maxAttemptsSetting.inherited_value} times`
                : "5 times",

            sessionDuration: Number(sessionDurationSetting?.value ?? 120),
            sessionDurationSource: formatSettingSource(sessionDurationSetting?.source),
            sessionDurationInherits:
              sessionDurationSetting?.inherited_value !== undefined
                ? `${sessionDurationSetting.inherited_value} minutes`
                : "120 minutes",
          };

          if (userExists) {
            return prev.map((u) => {
              if (u.id !== userId) return u;
              return {
                ...u,
                name: res.user_name || u.name,
                designation: res.designation_title || u.designation,
                designationId: res.designation_id ?? u.designationId,
                configStatus: hasUserOverride ? "Custom" : "Inherited",
                settings: updatedSettings,
              };
            });
          } else {
            const newUser: IndividualUser = {
              id: res.user_id,
              name: res.user_name || `User #${res.user_id}`,
              designation: res.designation_title || "Sales Representative",
              designationId: res.designation_id ?? 1,
              status: "Active",
              configStatus: hasUserOverride ? "Custom" : "Inherited",
              initials: getInitials(res.user_name || "User"),
              avatarBg: "bg-blue-600/30 text-blue-300 border border-blue-500/40",
              settings: updatedSettings,
            };
            return [newUser, ...prev];
          }
        });
      } catch (err: any) {
        console.warn("Failed to fetch effective settings for user:", err);
      } finally {
        setIsLoadingEffectiveSettings(false);
      }
    },
    []
  );

  /**
   * Fetches eligible users via GET /api/v1/admin/master-settings/eligible-users
   */
  const loadEligibleUsers = useCallback(async () => {
    setIsLoadingEligibleUsers(true);
    try {
      const eligible = await getEligibleUsersForMasterSettings();
      if (Array.isArray(eligible) && eligible.length > 0) {
        setIndividualUsers((prev) => {
          const mapped: IndividualUser[] = eligible.map((eu, idx) => {
            const hasAutoDialer = Array.isArray(eu.features)
              ? eu.features.some(
                  (f) =>
                    f.toLowerCase() === "auto_dialer" ||
                    f.toLowerCase() === "autodialing"
                )
              : true;
            const existing = prev.find((p) => p.id === eu.id);
            if (existing) {
              return {
                ...existing,
                name: eu.full_name || existing.name,
                designation: eu.designation_title || existing.designation,
                designationId: eu.designation_id ?? existing.designationId,
                planName: eu.plan_name || existing.planName,
                hasAutoDialer: hasAutoDialer,
                status:
                  eu.status === "Active" || eu.status === "active"
                    ? "Active"
                    : "Inactive",
              };
            }
            return {
              id: eu.id,
              name: eu.full_name,
              designation: eu.designation_title || "Team Member",
              designationId: eu.designation_id ?? 1,
              status: "Active",
              configStatus: "Inherited",
              initials: getInitials(eu.full_name),
              avatarBg: AVATAR_COLORS[idx % AVATAR_COLORS.length],
              planName: eu.plan_name,
              hasAutoDialer: hasAutoDialer,
              settings: {
                autoAdvance: true,
                autoAdvanceSource: "Global",
                autoAdvanceInherits: "On",
                autoDialing: false,
                autoDialingSource: "Global",
                autoDialingInherits: "Off",
                maxCallGap: 30,
                maxCallGapSource: "Global",
                maxCallGapInherits: "30 sec",
                maxRetries: 3,
                maxRetriesSource: "Global",
                maxRetriesInherits: "3 times",
                maxAttempts: 5,
                maxAttemptsSource: "Global",
                maxAttemptsInherits: "5 times",
                sessionDuration: 120,
                sessionDurationSource: "Global",
                sessionDurationInherits: "120 minutes",
              },
            };
          });
          return mapped;
        });

        // Ensure currently selected user's effective settings are loaded
        const targetId = eligible.some((e) => e.id === selectedUserId)
          ? selectedUserId
          : eligible[0].id;
        if (targetId !== selectedUserId) {
          setSelectedUserId(targetId);
        }
        await loadUserEffectiveSettings(targetId);
      } else {
        await loadUserEffectiveSettings(selectedUserId);
      }
    } catch (err: any) {
      console.warn("Could not fetch eligible users from API:", err);
      await loadUserEffectiveSettings(selectedUserId);
    } finally {
      setIsLoadingEligibleUsers(false);
    }
  }, [selectedUserId, loadUserEffectiveSettings]);

  // Load effective user settings when switching to individual tab
  useEffect(() => {
    if (activeTab === "individual") {
      loadEligibleUsers();
    }
  }, [activeTab, loadEligibleUsers]);

  // Filter individual users
  const filteredIndividualUsers = individualUsers.filter((u) => {
    const query = userSearchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      u.name.toLowerCase().includes(query) ||
      String(u.id).includes(query) ||
      u.designation.toLowerCase().includes(query);
    const matchesDesignation =
      selectedDesignationFilter === "All Designations" ||
      u.designation.toLowerCase() === selectedDesignationFilter.toLowerCase();
    const matchesStatus =
      selectedStatusFilter === "All Status" ||
      u.configStatus.toLowerCase() === selectedStatusFilter.toLowerCase();
    return matchesSearch && matchesDesignation && matchesStatus;
  });

  const allFilteredSelected =
    filteredIndividualUsers.length > 0 &&
    filteredIndividualUsers.every((u) => checkedUserIds.includes(u.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIds = new Set(filteredIndividualUsers.map((u) => u.id));
      setCheckedUserIds((prev) => prev.filter((id) => !filteredIds.has(id)));
    } else {
      const combined = new Set([...checkedUserIds, ...filteredIndividualUsers.map((u) => u.id)]);
      setCheckedUserIds(Array.from(combined));
    }
  };

  const handleToggleUserCheckbox = (userId: number) => {
    setCheckedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const currentUser = individualUsers.find((u) => u.id === selectedUserId) || individualUsers[0];

  // Breadcrumbs element: ← Settings > Organisation Settings
  const breadcrumbNode = (
    <div className="flex items-center space-x-1.5 text-xs font-medium font-['Plus_Jakarta_Sans']">
      <Link
        href="/manage-access"
        className="text-[#2F80ED] hover:text-blue-400 transition-colors flex items-center space-x-1"
      >
        <span>←</span>
        <span>Settings</span>
      </Link>
      <ChevronRight className="w-3 h-3 text-slate-600" />
      <span className="text-slate-400">Organisation Settings</span>
    </div>
  );

  return (
    <AppShell
      title="Organisation Setting"
      breadcrumbs={breadcrumbNode}
      hideFooter={true}
    >
      <div className="max-w-6xl mx-auto space-y-4 pb-12 font-['Plus_Jakarta_Sans'] text-[13px]">
        {/* Title Header Card */}
        <div className="flex items-center space-x-3.5 pt-1">
          <div className="w-10 h-10 rounded-xl bg-[#0B1E40] border border-blue-500/30 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-md shadow-blue-500/10">
            <Phone className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
              Organisation Settings
            </h1>
            <p className="text-xs text-slate-400 leading-normal">
              Configure global auto dialer behavior for calling campaigns. These settings will be applied as default for new campaigns.
            </p>
          </div>
        </div>

        {/* 3 Top Mode Tabs (All Settings, Group Settings, Individual Settings) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Tab 1: All Settings */}
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-4 py-3 rounded-xl text-left transition-all cursor-pointer ${
              activeTab === "all"
                ? "bg-[#0C1B36] border-2 border-[#1D68FE] shadow-md shadow-blue-500/10"
                : "bg-[#081023] border border-slate-800/90 hover:border-slate-700/80 hover:bg-[#0B142B]"
            }`}
          >
            <div className="flex items-center space-x-2">
              <Globe
                className={`w-4 h-4 ${
                  activeTab === "all" ? "text-blue-400" : "text-slate-400"
                }`}
              />
              <span
                className={`text-sm font-bold ${
                  activeTab === "all" ? "text-white" : "text-slate-200"
                }`}
              >
                All Settings
              </span>
            </div>
            <p
              className={`text-xs mt-1 pl-6 ${
                activeTab === "all" ? "text-blue-400 font-medium" : "text-slate-500"
              }`}
            >
              Global Settings
            </p>
          </button>

          {/* Tab 2: Group Settings (Active in Screenshot) */}
          <button
            type="button"
            onClick={() => setActiveTab("group")}
            className={`px-4 py-3 rounded-xl text-left transition-all cursor-pointer ${
              activeTab === "group"
                ? "bg-[#0C1B36] border-2 border-[#1D68FE] shadow-md shadow-blue-500/10"
                : "bg-[#081023] border border-slate-800/90 hover:border-slate-700/80 hover:bg-[#0B142B]"
            }`}
          >
            <div className="flex items-center space-x-2">
              <Users
                className={`w-4 h-4 ${
                  activeTab === "group" ? "text-blue-400" : "text-slate-400"
                }`}
              />
              <span
                className={`text-sm font-bold ${
                  activeTab === "group" ? "text-white" : "text-slate-200"
                }`}
              >
                Group Settings
              </span>
            </div>
            <p
              className={`text-xs mt-1 pl-6 ${
                activeTab === "group" ? "text-blue-400 font-medium" : "text-slate-500"
              }`}
            >
              Set settings by designation
            </p>
          </button>

          {/* Tab 3: Individual Settings */}
          <button
            type="button"
            onClick={() => setActiveTab("individual")}
            className={`px-4 py-3 rounded-xl text-left transition-all cursor-pointer ${
              activeTab === "individual"
                ? "bg-[#0C1B36] border-2 border-[#1D68FE] shadow-md shadow-blue-500/10"
                : "bg-[#081023] border border-slate-800/90 hover:border-slate-700/80 hover:bg-[#0B142B]"
            }`}
          >
            <div className="flex items-center space-x-2">
              <User
                className={`w-4 h-4 ${
                  activeTab === "individual" ? "text-blue-400" : "text-slate-400"
                }`}
              />
              <span
                className={`text-sm font-bold ${
                  activeTab === "individual" ? "text-white" : "text-slate-200"
                }`}
              >
                Individual Settings
              </span>
            </div>
            <p
              className={`text-xs mt-1 pl-6 ${
                activeTab === "individual" ? "text-blue-400 font-medium" : "text-slate-500"
              }`}
            >
              Set settings for specific users
            </p>
          </button>
        </div>

        {/* ======================================================== */}
        {/* VIEW 1: GROUP SETTINGS (DYNAMIC VIA GET /groups/{id})     */}
        {/* ======================================================== */}
        {activeTab === "group" && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Designation Based Settings Banner Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#081023] border border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center space-x-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#28183E] border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0 shadow-md">
                  <Users className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Designation Based Settings
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                    Configure auto dialer settings for each user designation. These settings will override the global settings for users in that designation.
                  </p>
                </div>
              </div>

              {/* Right Info Box */}
              <div className="bg-[#060D1E] border border-slate-800/90 rounded-xl px-3.5 py-2.5 flex items-start space-x-2.5 max-w-sm shrink-0">
                <Info className="w-4 h-4 text-[#2F80ED] shrink-0 mt-0.5" />
                <span className="text-xs text-slate-400 leading-normal">
                  If a setting is not configured for a designation, the system will use the values from All Settings.
                </span>
              </div>
            </div>

            {/* Toolbar: Search, Refresh, & Add Designation Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Search & Status Indicator */}
              <div className="flex items-center space-x-3">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchDesignation}
                    onChange={(e) => setSearchDesignation(e.target.value)}
                    placeholder="Search designation..."
                    className="w-full sm:w-80 bg-[#081023] border border-slate-800/90 rounded-xl pl-9.5 pr-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 shadow-sm transition-colors"
                  />
                </div>

                {isLoadingGroupSettings && (
                  <div className="flex items-center space-x-1.5 text-xs text-slate-400 animate-pulse">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F80ED]" />
                    <span className="hidden sm:inline">Syncing with API...</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={loadDynamicGroupSettings}
                  title="Reload from API"
                  className="bg-[#081023] hover:bg-[#0B152B] border border-slate-800/90 text-slate-400 hover:text-white p-2 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingGroupSettings ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* Data Table */}
            <div className="bg-[#081023] border border-slate-800/90 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[900px]">
                  <thead>
                    <tr className="bg-[#060D1E] border-b border-slate-800/80 text-[11.5px] font-medium text-slate-400">
                      <th className="px-5 py-3.5 font-medium">Designation</th>
                      <th className="px-4 py-3.5 font-medium text-center">
                        <div>Auto Advance</div>
                        <div>Leads</div>
                      </th>
                      <th className="px-4 py-3.5 font-medium text-center">Auto Dialing</th>
                      <th className="px-4 py-3.5 font-medium text-center">
                        <div>Max Call Gap</div>
                        <div className="text-[10px] text-slate-500 font-normal">(seconds)</div>
                      </th>
                      <th className="px-4 py-3.5 font-medium text-center">
                        <div>Max Retries</div>
                        <div className="text-[10px] text-slate-500 font-normal">(times)</div>
                      </th>
                      <th className="px-4 py-3.5 font-medium text-center">
                        <div>Session Duration</div>
                        <div className="text-[10px] text-slate-500 font-normal">(minutes)</div>
                      </th>
                      <th className="px-5 py-3.5 font-medium text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs">
                    {filteredGroupRows.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-[#0B152B]/60 transition-colors"
                      >
                        {/* Column 1: Designation Title & User Count */}
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="space-y-0.5">
                            <div className="font-semibold text-white text-[13px] tracking-tight">
                              {row.designation}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {row.usersCount} {row.usersCount === 1 ? "user" : "users"}
                            </div>
                          </div>
                        </td>

                        {/* Column 2: Auto Advance Leads Switch */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="flex justify-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={row.autoAdvance}
                              onClick={() => handleGroupToggle(row.id, "autoAdvance")}
                              className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                                row.autoAdvance
                                  ? "bg-[#1D68FE]"
                                  : "bg-slate-800 border border-slate-700"
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform ${
                                  row.autoAdvance ? "translate-x-4" : "translate-x-0"
                                }`}
                              />
                            </button>
                          </div>
                        </td>

                        {/* Column 3: Auto Dialing Switch */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="flex justify-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={row.autoDialing}
                              onClick={() => handleGroupToggle(row.id, "autoDialing")}
                              className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                                row.autoDialing
                                  ? "bg-[#1D68FE]"
                                  : "bg-slate-800 border border-slate-700"
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform ${
                                  row.autoDialing ? "translate-x-4" : "translate-x-0"
                                }`}
                              />
                            </button>
                          </div>
                        </td>

                        {/* Column 4: Max Call Gap (seconds) Stepper */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="flex justify-center">
                            <div className="relative flex items-center justify-between bg-[#060D1E] border border-slate-700/80 rounded-lg px-2 py-0.5 w-[72px]">
                              <input
                                type="number"
                                min={0}
                                max={3600}
                                value={row.maxCallGap}
                                onChange={(e) =>
                                  handleGroupNumberInput(row.id, "maxCallGap", Number(e.target.value), 0, 3600)
                                }
                                className="w-8 bg-transparent text-xs text-white font-mono font-bold text-center focus:outline-none"
                              />
                              <div className="flex flex-col items-center justify-center ml-auto">
                                <button
                                  type="button"
                                  onClick={() => handleGroupStepper(row.id, "maxCallGap", "up", 5, 0, 3600)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronUp className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGroupStepper(row.id, "maxCallGap", "down", 5, 0, 3600)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronDown className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Column 5: Max Retries (times) Stepper */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="flex justify-center">
                            <div className="relative flex items-center justify-between bg-[#060D1E] border border-slate-700/80 rounded-lg px-2 py-0.5 w-[72px]">
                              <input
                                type="number"
                                min={0}
                                max={20}
                                value={row.maxRetries}
                                onChange={(e) =>
                                  handleGroupNumberInput(row.id, "maxRetries", Number(e.target.value), 0, 20)
                                }
                                className="w-8 bg-transparent text-xs text-white font-mono font-bold text-center focus:outline-none"
                              />
                              <div className="flex flex-col items-center justify-center ml-auto">
                                <button
                                  type="button"
                                  onClick={() => handleGroupStepper(row.id, "maxRetries", "up", 1, 0, 20)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronUp className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGroupStepper(row.id, "maxRetries", "down", 1, 0, 20)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronDown className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Column 6: Session Duration (minutes) Stepper */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="flex justify-center">
                            <div className="relative flex items-center justify-between bg-[#060D1E] border border-slate-700/80 rounded-lg px-2.5 py-0.5 w-[76px]">
                              <input
                                type="number"
                                min={10}
                                max={720}
                                value={row.sessionDuration}
                                onChange={(e) =>
                                  handleGroupNumberInput(row.id, "sessionDuration", Number(e.target.value), 10, 720)
                                }
                                className="w-9 bg-transparent text-xs text-white font-mono font-bold text-center focus:outline-none"
                              />
                              <div className="flex flex-col items-center justify-center ml-auto">
                                <button
                                  type="button"
                                  onClick={() => handleGroupStepper(row.id, "sessionDuration", "up", 15, 10, 720)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronUp className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGroupStepper(row.id, "sessionDuration", "down", 15, 10, 720)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronDown className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Column 8: Actions (Pill Badge + 3-dots Menu) */}
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-2">
                            {/* Inherited vs Custom Badge */}
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-all ${
                                row.status === "Custom"
                                  ? "bg-[#1D68FE] text-white shadow-sm shadow-blue-500/20"
                                  : "bg-slate-800 text-slate-400 border border-slate-700/80"
                              }`}
                            >
                              {row.status}
                            </span>

                            {/* Row-level Saving Indicator */}
                            {savingRowIds.has(row.id) && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D68FE]" />
                            )}

                            {/* 1-Click Revert Button for Custom Designation Rows */}
                            {row.status === "Custom" && !savingRowIds.has(row.id) && (
                              <button
                                type="button"
                                onClick={() => handleResetRowToInherited(row.id)}
                                title={`Revert ${row.designation} custom overrides to inherited defaults`}
                                className="px-2 py-0.5 bg-[#0B152B] hover:bg-[#101F3E] border border-slate-700/80 hover:border-blue-500/50 text-slate-300 hover:text-white text-[10.5px] font-medium rounded-md transition-all cursor-pointer flex items-center space-x-1 shadow-sm"
                              >
                                <RotateCcw className="w-2.5 h-2.5 text-blue-400" />
                                <span>Revert</span>
                              </button>
                            )}

                            {/* 1-Click Inline Save Button for Modified Rows */}
                            {row.isDirty && !savingRowIds.has(row.id) && (
                              <button
                                type="button"
                                onClick={() => handleSaveSingleDesignation(row.id)}
                                title={`Save settings for ${row.designation}`}
                                className="px-2 py-0.5 bg-[#1D68FE] hover:bg-[#1657D9] text-white text-[10.5px] font-bold rounded-md shadow-sm shadow-blue-500/20 transition-all cursor-pointer flex items-center space-x-1"
                              >
                                <Check className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                            )}

                            {/* 3-dots menu button */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenActionMenuId(openActionMenuId === row.id ? null : row.id);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {/* Dropdown Menu */}
                              {openActionMenuId === row.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-full mt-1 w-44 bg-[#0B152B] border border-slate-700 rounded-xl shadow-2xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                                >
                                  {/* Save Changes in dropdown */}
                                  {row.isDirty && (
                                    <button
                                      type="button"
                                      disabled={savingRowIds.has(row.id)}
                                      onClick={() => {
                                        handleSaveSingleDesignation(row.id);
                                        setOpenActionMenuId(null);
                                      }}
                                      className="w-full text-left px-3.5 py-2 text-xs text-[#2F80ED] hover:bg-[#1D68FE]/20 hover:text-white transition-colors flex items-center space-x-2 cursor-pointer font-medium"
                                    >
                                      <Check className="w-3.5 h-3.5 text-[#2F80ED]" />
                                      <span>Save Changes</span>
                                    </button>
                                  )}

                                  {row.status === "Custom" ? (
                                    <button
                                      type="button"
                                      disabled={savingRowIds.has(row.id)}
                                      onClick={() => {
                                        handleResetRowToInherited(row.id);
                                        setOpenActionMenuId(null);
                                      }}
                                      className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-[#1D68FE]/20 hover:text-white transition-colors flex items-center space-x-2 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3 text-blue-400" />
                                      <span>Reset to Inherited</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={savingRowIds.has(row.id)}
                                      onClick={() => {
                                        updateGroupRow(row.id, (r) => r);
                                        setOpenActionMenuId(null);
                                      }}
                                      className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-[#1D68FE]/20 hover:text-white transition-colors flex items-center space-x-2 cursor-pointer"
                                    >
                                      <Sliders className="w-3 h-3 text-blue-400" />
                                      <span>Make Custom</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {filteredGroupRows.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-5 py-8 text-center text-slate-400 text-xs">
                          {isLoadingGroupSettings
                            ? "Loading designations..."
                            : `No designations found matching "${searchDesignation}".`}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              {/* Left: Reset to Default */}
              <button
                type="button"
                onClick={handleResetAllGroups}
                className="w-full sm:w-auto bg-[#081023] hover:bg-[#0B152B] border border-slate-800/90 hover:border-slate-700 text-slate-300 hover:text-white px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default</span>
              </button>

              {/* Right: Discard Changes & Save Settings */}
              <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleDiscardGroupChanges}
                  className="w-full sm:w-auto bg-[#081023] hover:bg-[#0B152B] border border-slate-800/90 hover:border-slate-700 text-slate-300 hover:text-white px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-sm"
                >
                  Discard Changes
                </button>
                <button
                  type="button"
                  disabled={isSavingGroup}
                  onClick={handleSaveGroupSettings}
                  className="w-full sm:w-auto bg-[#1D68FE] hover:bg-[#1657D9] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-blue-500/25 transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  {isSavingGroup ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Settings</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: ALL SETTINGS (GLOBAL CONFIGURATION)              */}
        {/* ======================================================== */}
        {activeTab === "all" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start animate-in fade-in duration-200">
            {/* Left Column: Dialer Configuration Card */}
            <div className="lg:col-span-8 bg-[#081023] border border-slate-800/90 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
              {/* Card Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                    <Sliders className="w-4 h-4 text-[#2F80ED]" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                      Dialer Configuration
                    </h2>
                    <p className="text-xs text-slate-400">
                      These settings control how the auto dialer works for calling campaigns.
                    </p>
                  </div>
                </div>

                {isLoading && (
                  <div className="flex items-center space-x-2 text-slate-400 text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F80ED]" />
                    <span>Loading schema...</span>
                  </div>
                )}
              </div>

              {/* Dynamic Settings Rows Generated from API Catalog */}
              <div className="space-y-4 pt-1">
                {definitions
                  .filter((def) => def.is_active !== false)
                  .map((def, idx, arr) => {
                    const currentValue = settingsValues[def.key] ?? def.default_value;
                    const isLast = idx === arr.length - 1;
                    const unit = getSettingUnit(def.key);
                    const step = getSettingStep(def.key);
                    const min = def.validation_rules?.min ?? 0;
                    const max = def.validation_rules?.max ?? 9999;
                    const title = getSettingTitle(def.key, def.label);
                    const subtitle = getSettingSubtitle(def.key, def.description);
                    const calloutText = getSettingCallout(def.key, def.description);
                    const isSavingThis = savingKeys.has(def.key);
                    const isSavedThis = recentlySavedKeys.has(def.key);

                    return (
                      <div
                        key={def.key}
                        className={`flex flex-col md:flex-row md:items-center gap-3 ${
                          !isLast ? "pb-3.5 border-b border-slate-800/60" : ""
                        }`}
                      >
                        {/* Left: Setting Name & Subtitle */}
                        <div className="space-y-0.5 flex-1 md:max-w-xs">
                          <h3 className="text-xs sm:text-[13px] font-semibold text-white">
                            {title}
                          </h3>
                          <p className="text-[11.5px] text-slate-400 leading-normal">
                            {subtitle}
                          </p>
                        </div>

                        {/* Right: Controls & Info Callout */}
                        <div className="flex items-center gap-3 shrink-0">
                          {/* Control: Boolean Switch */}
                          {def.data_type === "boolean" && (
                            <div className="w-28 flex items-center justify-end shrink-0">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(currentValue)}
                                disabled={isSavingThis}
                                onClick={() => handleToggleClick(def)}
                                className={`w-10 h-5.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer flex items-center ${
                                  Boolean(currentValue)
                                    ? "bg-[#1D68FE]"
                                    : "bg-slate-800 border border-slate-700"
                                } ${isSavingThis ? "opacity-60 cursor-wait" : ""}`}
                              >
                                <span
                                  className={`w-4.5 h-4.5 rounded-full bg-white shadow-sm transform transition-transform ${
                                    Boolean(currentValue) ? "translate-x-4.5" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            </div>
                          )}

                          {/* Control: Integer Stepper */}
                          {def.data_type === "integer" && (
                            <div className="w-28 flex items-center justify-end space-x-2 shrink-0">
                              <div className="relative flex items-center bg-[#060D1E] border border-slate-700/80 rounded-lg px-2.5 py-1 w-20">
                                <input
                                type="number"
                                min={min}
                                max={max}
                                value={currentValue !== undefined && currentValue !== null ? currentValue : ""}
                                onChange={(e) => handleNumberInputChange(def.key, e.target.value)}
                                onBlur={() => handleNumberInputCommit(def, min, max)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    handleNumberInputCommit(def, min, max);
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                className="w-9 bg-transparent text-xs text-white font-mono font-bold focus:outline-none"
                              />
                              <div className="flex flex-col items-center justify-center ml-auto">
                                <button
                                  type="button"
                                  onClick={() => handleStepperChange(def, "up", step, min, max)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronUp className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStepperChange(def, "down", step, min, max)}
                                  className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                                >
                                  <ChevronDown className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                            {unit && <span className="text-xs text-slate-400 font-mono">{unit}</span>}
                          </div>
                        )}

                        {/* Control: Generic String/Other Input */}
                        {def.data_type !== "boolean" && def.data_type !== "integer" && (
                          <div className="w-28 flex items-center justify-end shrink-0">
                            <input
                              type="text"
                              value={String(currentValue ?? "")}
                              onChange={(e) => handleNumberInputChange(def.key, e.target.value)}
                              onBlur={() => {
                                const prev = savedValuesRef.current[def.key] ?? def.default_value;
                                if (settingsValues[def.key] !== prev) {
                                  persistSetting(def.key, settingsValues[def.key], prev, def.label);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const prev = savedValuesRef.current[def.key] ?? def.default_value;
                                  if (settingsValues[def.key] !== prev) {
                                    persistSetting(def.key, settingsValues[def.key], prev, def.label);
                                  }
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="bg-[#060D1E] border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs text-white w-28 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                        )}

                        {/* Inline Saving / Saved Status Indicator */}
                        <div className="w-12 flex items-center justify-center shrink-0">
                          {isSavingThis && (
                            <div className="flex items-center space-x-1 text-[#2F80ED] text-[10px] animate-pulse">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span className="hidden sm:inline">Saving</span>
                            </div>
                          )}
                          {!isSavingThis && isSavedThis && (
                            <div className="flex items-center space-x-1 text-emerald-400 text-[10px] font-medium animate-in fade-in duration-150">
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span className="hidden sm:inline">Saved</span>
                            </div>
                          )}
                        </div>

                        {/* Info Callout */}
                        <div className="w-52 sm:w-60 shrink-0 bg-[#060D1E] border border-slate-800/90 rounded-lg px-3 py-1.5 text-xs text-slate-300 flex items-start space-x-2">
                          <Info className="w-3 h-3 text-[#2F80ED] shrink-0 mt-0.5" />
                          <span className="leading-snug text-[11px] text-slate-400">
                            {calloutText}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Bottom Save Action */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-end">
              <button
                type="button"
                disabled={isSavingAll}
                onClick={handleSaveAll}
                className="bg-[#1D68FE] hover:bg-[#1657D9] text-white text-xs sm:text-[13px] font-bold px-4 py-2 rounded-xl flex items-center space-x-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSavingAll ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Save Master Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: 3 Cards Stack */}
          <div className="lg:col-span-4 space-y-3">
            {/* Card 1: About Organisation Settings */}
            <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xl space-y-2">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                  <Info className="w-3.5 h-3.5 text-indigo-400" />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  About Organisation Settings
                </h3>
              </div>
              <p className="text-[11.5px] text-slate-400 leading-relaxed">
                These are global settings that define the default behavior of the auto dialer across all campaigns. You can also set custom settings for specific designations under Group Settings.
              </p>
            </div>

            {/* Card 2: Setting Hierarchy */}
            <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xl space-y-2">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                  <GitFork className="w-3.5 h-3.5 text-[#2F80ED]" />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Setting Hierarchy
                </h3>
              </div>
              <p className="text-[11.5px] text-slate-400 leading-relaxed">
                Group Settings (by designation) will override these All Settings for users in that designation. If no group setting is defined, these default settings will be used.
              </p>
            </div>

            {/* Card 3: Recommended Values */}
            <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xl space-y-2.5">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                  <Lightbulb className="w-3.5 h-3.5 text-cyan-400" />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                  Recommended Values
                </h3>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D68FE] shrink-0" />
                  <span>
                    <strong className="text-slate-200">Max Call Gap:</strong> 20–40 seconds
                  </span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D68FE] shrink-0" />
                  <span>
                    <strong className="text-slate-200">Max Retries:</strong> 3–5 times
                  </span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D68FE] shrink-0" />
                  <span>
                    <strong className="text-slate-200">Max Attempts:</strong> 5–7 times
                  </span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1D68FE] shrink-0" />
                  <span>
                    <strong className="text-slate-200">Session Duration:</strong> 60–180 minutes
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 3: INDIVIDUAL SETTINGS                              */}
      {/* ======================================================== */}
      {activeTab === "individual" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Top Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#081023] border border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center space-x-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#28183E] border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0 shadow-md">
                <Sliders className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                  Individual User Settings
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                  Configure auto dialer settings for individual users. These settings will override the group and global settings for that user.
                </p>
              </div>
            </div>

            {/* Priority Info Box */}
            <div className="bg-[#060D1E] border border-slate-800/90 rounded-xl px-3.5 py-2.5 flex items-start space-x-2.5 max-w-md shrink-0">
              <Info className="w-4 h-4 text-[#2F80ED] shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-slate-200">
                  Priority order: Individual Settings &gt; Group Settings &gt; All Settings
                </p>
                <p className="text-[11px] text-slate-400 leading-normal">
                  If a setting is not configured for a user, the system will use the values from group or global settings.
                </p>
              </div>
            </div>
          </div>

          {/* 3-Column Main Configuration Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* COLUMN 1: User List & Filters (3 cols) */}
            <div className="col-span-12 lg:col-span-3 bg-[#081023] border border-slate-800/90 rounded-2xl p-3.5 sm:p-4 shadow-xl flex flex-col space-y-3">
              {/* Search input */}
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="Search user by name, ID or designat..."
                  className="w-full bg-[#060D1E] border border-slate-800/90 rounded-xl pl-8.5 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 shadow-sm"
                />
              </div>

              {/* Filter Dropdowns */}
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <select
                    value={selectedDesignationFilter}
                    onChange={(e) => setSelectedDesignationFilter(e.target.value)}
                    className="w-full appearance-none bg-[#060D1E] border border-slate-800/90 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer pr-6 truncate"
                  >
                    <option value="All Designations">All Designations</option>
                    <option value="Sales Representative">Sales Rep</option>
                    <option value="Team Lead">Team Lead</option>
                    <option value="Sales Executive">Sales Exec</option>
                    <option value="Telecaller">Telecaller</option>
                    <option value="BD Executive">BD Exec</option>
                    <option value="Intern">Intern</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-slate-500 absolute right-2 top-2.5 pointer-events-none" />
                </div>

                <div className="relative">
                  <select
                    value={selectedStatusFilter}
                    onChange={(e) => setSelectedStatusFilter(e.target.value)}
                    className="w-full appearance-none bg-[#060D1E] border border-slate-800/90 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer pr-6 truncate"
                  >
                    <option value="All Status">All Status</option>
                    <option value="Custom">Custom</option>
                    <option value="Inherited">Inherited</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-slate-500 absolute right-2 top-2.5 pointer-events-none" />
                </div>
              </div>

              {/* Checkboxes Select-All & Counter Bar */}
              <div className="flex items-center justify-between px-1 pt-1 pb-0.5 text-[11px]">
                <div
                  onClick={handleToggleSelectAll}
                  className="flex items-center space-x-2 cursor-pointer select-none text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <div
                    role="checkbox"
                    aria-checked={allFilteredSelected}
                    className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-all shrink-0 ${
                      allFilteredSelected
                        ? "bg-[#1D68FE] border-[#1D68FE] text-white"
                        : checkedUserIds.length > 0
                        ? "bg-blue-600/30 border-blue-500 text-blue-300"
                        : "bg-[#060D1E] border-slate-700 hover:border-slate-500 text-transparent"
                    }`}
                  >
                    {allFilteredSelected ? (
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    ) : checkedUserIds.length > 0 ? (
                      <span className="w-1.5 h-0.5 bg-blue-300 rounded-sm" />
                    ) : null}
                  </div>
                  <span className="text-[11px]">
                    {checkedUserIds.length > 0
                      ? `${checkedUserIds.length} of ${filteredIndividualUsers.length} selected`
                      : "Select all"}
                  </span>
                </div>

                {checkedUserIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCheckedUserIds([])}
                    className="text-slate-500 hover:text-slate-300 text-[10.5px] transition-colors cursor-pointer"
                  >
                    Deselect
                  </button>
                )}
              </div>

              {/* Scrollable User Items */}
              <div className="space-y-1.5 max-h-[510px] overflow-y-auto pr-0.5 custom-scrollbar">
                {filteredIndividualUsers.map((user) => {
                  const isSelected = user.id === selectedUserId;
                  const isChecked = checkedUserIds.includes(user.id);
                  return (
                    <div
                      key={user.id}
                      onClick={() => {
                        setSelectedUserId(user.id);
                        loadUserEffectiveSettings(user.id);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? "bg-[#0C1B36] border-[#1D68FE] shadow-md shadow-blue-500/10"
                          : "bg-[#060D1E]/70 hover:bg-[#0A1429] border-slate-800/80 hover:border-slate-700/80"
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        {/* Checkbox */}
                        <div
                          role="checkbox"
                          aria-checked={isChecked}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleUserCheckbox(user.id);
                          }}
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-all cursor-pointer shrink-0 ${
                            isChecked
                              ? "bg-[#1D68FE] border-[#1D68FE] text-white shadow-sm shadow-blue-500/30"
                              : "bg-[#060D1E] border-slate-700 hover:border-blue-500/60 text-transparent"
                          }`}
                        >
                          <Check className={`w-3 h-3 stroke-[3] ${isChecked ? "opacity-100" : "opacity-0"}`} />
                        </div>

                        {/* Profile Photo as Initials */}
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${user.avatarBg}`}
                        >
                          {user.initials}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-semibold truncate ${
                              isSelected ? "text-white" : "text-slate-200"
                            }`}
                          >
                            {user.name}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {user.designation} {user.planName ? `• ${user.planName}` : `• ID: ${user.id}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 shrink-0 ml-1.5">
                        {user.configStatus === "Custom" ? (
                          <span className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[9.5px] font-semibold px-2 py-0.5 rounded-full flex items-center space-x-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Custom</span>
                          </span>
                        ) : (
                          <span className="bg-slate-800/80 border border-slate-700/70 text-slate-400 text-[9.5px] font-semibold px-2 py-0.5 rounded-full">
                            Inherited
                          </span>
                        )}
                        <ChevronRight
                          className={`w-3.5 h-3.5 ${isSelected ? "text-blue-400" : "text-slate-600"}`}
                        />
                      </div>
                    </div>
                  );
                })}

                {filteredIndividualUsers.length === 0 && (
                  <div className="py-8 text-center text-slate-500 text-xs">
                    No users match your filters.
                  </div>
                )}
              </div>

              {/* Bottom Pagination */}
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Showing {filteredIndividualUsers.length > 0 ? "1" : "0"}-{filteredIndividualUsers.length} of {individualUsers.length} users
                </span>
                <div className="flex items-center space-x-1">
                  <span className="text-slate-500 text-xs px-1">Page 1 of 1</span>
                </div>
              </div>
            </div>

            {/* COLUMN 2: Selected User Settings Configuration (6 cols) */}
            <div className="col-span-12 lg:col-span-6 space-y-4">
              {/* Bulk Edit Mode Banner */}
              {checkedUserIds.length > 0 && (
                <div className="bg-gradient-to-r from-blue-950/80 via-[#0B1E40]/90 to-blue-950/80 border border-blue-500/40 rounded-2xl p-3.5 flex items-center justify-between shadow-lg shadow-blue-950/50">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-white tracking-wide">
                          Bulk Editing Mode
                        </span>
                        <span className="bg-blue-500/20 text-blue-300 text-[10.5px] font-semibold px-2 py-0.5 rounded-full border border-blue-500/30">
                          {checkedUserIds.length} Users Selected
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Changes to switches, steppers, or inputs will update all {checkedUserIds.length} selected employees.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheckedUserIds([])}
                    className="text-xs font-semibold text-slate-300 hover:text-white bg-[#060D1E] hover:bg-[#0E1D3D] border border-slate-700/80 hover:border-slate-600 px-3 py-1.5 rounded-xl transition-all cursor-pointer shrink-0 ml-3"
                  >
                    Clear Selection
                  </button>
                </div>
              )}

              {/* User Header Profile Card */}
              <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 shadow-xl flex items-center justify-between">
                <div className="flex items-center space-x-3.5">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${currentUser.avatarBg} shadow-md ring-2 ring-blue-500/20`}
                  >
                    {currentUser.initials}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-sm sm:text-base font-bold text-white">
                        {currentUser.name}
                      </h3>
                      <span className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>Active</span>
                      </span>
                      {currentUser.planName && (
                        <span className="bg-blue-500/10 border border-blue-500/25 text-blue-300 text-[10px] font-medium px-2 py-0.5 rounded-full">
                          Plan: {currentUser.planName}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center space-x-3 text-xs text-slate-400 mt-1">
                      <span>ID: {currentUser.id}</span>
                      <span className="flex items-center space-x-1">
                        <User className="w-3.5 h-3.5 text-slate-500" />
                        <span>{currentUser.designation}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => loadUserEffectiveSettings(currentUser.id)}
                    title="Reload from API"
                    className="bg-[#0B152B] hover:bg-[#0E1D3D] border border-slate-700/80 text-slate-400 hover:text-white p-2 rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingEffectiveSettings ? "animate-spin" : ""}`} />
                  </button>

                  <button
                    type="button"
                    disabled={isResettingIndividual || isSavingIndividual}
                    onClick={handleResetUserToGroupSettings}
                    className="bg-[#0B152B] hover:bg-[#0E1D3D] border border-slate-700/80 text-xs font-semibold text-slate-200 hover:text-white px-3 py-1.5 rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer shadow-sm shrink-0 disabled:opacity-50"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 text-slate-400 ${isResettingIndividual ? "animate-spin text-blue-400" : ""}`} />
                    <span className="hidden sm:inline">
                      {isResettingIndividual ? "Resetting..." : "Reset to Group Settings"}
                    </span>
                    <span className="sm:hidden">Reset</span>
                  </button>
                </div>
              </div>

              {/* Main Settings Card */}
              <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      Auto Dialer Settings
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Configure settings for this user. Customized values will override group and global settings.
                    </p>
                  </div>
                  {isLoadingEffectiveSettings && (
                    <div className="flex items-center space-x-1.5 text-xs text-slate-400 animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F80ED]" />
                      <span className="hidden sm:inline">Syncing with API...</span>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {/* Setting 1: Auto Advance Leads */}
                  <div className="bg-[#060D1E] border border-slate-800/80 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Auto Advance Leads</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Automatically move to the next lead after a call ends.
                      </p>
                    </div>
                    <div className="flex items-center space-x-3 self-end sm:self-auto shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={currentUser.settings.autoAdvance}
                        onClick={() => handleToggleIndividualSetting("autoAdvance")}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          currentUser.settings.autoAdvance ? "bg-[#1D68FE]" : "bg-slate-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                            currentUser.settings.autoAdvance ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>

                      {/* Source Pill */}
                      <div className="bg-[#081023] border border-slate-800/90 rounded-xl px-2.5 py-1.5 flex items-center space-x-2 text-[11px] shrink-0 min-w-[125px]">
                        <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="flex flex-col text-[10px] leading-tight">
                          <div className="flex items-center space-x-1 font-semibold">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                currentUser.settings.autoAdvanceSource === "User"
                                  ? "bg-emerald-400"
                                  : currentUser.settings.autoAdvanceSource === "Group"
                                  ? "bg-blue-400"
                                  : "bg-purple-400"
                              }`}
                            />
                            <span className="text-slate-200">
                              Source: {currentUser.settings.autoAdvanceSource}
                            </span>
                          </div>
                          <span className="text-slate-400 mt-0.5">
                            Inherits: {currentUser.settings.autoAdvanceInherits}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Setting 2: Auto Dialing */}
                  <div className="bg-[#060D1E] border border-slate-800/80 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Auto Dialing</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Automatically dial the next number without manual initiation.
                      </p>
                    </div>
                    <div className="flex items-center space-x-3 self-end sm:self-auto shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={currentUser.settings.autoDialing}
                        onClick={() => handleToggleIndividualSetting("autoDialing")}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          currentUser.settings.autoDialing ? "bg-[#1D68FE]" : "bg-slate-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                            currentUser.settings.autoDialing ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>

                      {/* Source Pill */}
                      <div className="bg-[#081023] border border-slate-800/90 rounded-xl px-2.5 py-1.5 flex items-center space-x-2 text-[11px] shrink-0 min-w-[125px]">
                        <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="flex flex-col text-[10px] leading-tight">
                          <div className="flex items-center space-x-1 font-semibold">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                currentUser.settings.autoDialingSource === "User"
                                  ? "bg-emerald-400"
                                  : currentUser.settings.autoDialingSource === "Group"
                                  ? "bg-blue-400"
                                  : "bg-purple-400"
                              }`}
                            />
                            <span className="text-slate-200">
                              Source: {currentUser.settings.autoDialingSource}
                            </span>
                          </div>
                          <span className="text-slate-400 mt-0.5">
                            Inherits: {currentUser.settings.autoDialingInherits}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Setting 3: Max Call Gap (Seconds) */}
                  <div className="bg-[#060D1E] border border-slate-800/80 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Max Call Gap (Seconds)</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Set the time gap between consecutive calls.
                      </p>
                    </div>
                    <div className="flex items-center space-x-3 self-end sm:self-auto shrink-0">
                      {/* Stepper */}
                      <div className="flex items-center space-x-2 bg-[#081023] border border-slate-700/80 rounded-xl px-2.5 py-1">
                        <input
                          type="number"
                          min={5}
                          max={300}
                          value={currentUser.settings.maxCallGap}
                          onChange={(e) =>
                            handleIndividualNumberInput("maxCallGap", Number(e.target.value), 5, 300)
                          }
                          className="w-10 bg-transparent text-xs text-white font-mono font-bold text-center focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-400 font-medium">sec</span>
                        <div className="flex flex-col items-center justify-center pl-1 border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleIndividualStepper("maxCallGap", "up", 5, 5, 300)}
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <ChevronUp className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleIndividualStepper("maxCallGap", "down", 5, 5, 300)}
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <ChevronDown className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      {/* Source Pill */}
                      <div className="bg-[#081023] border border-slate-800/90 rounded-xl px-2.5 py-1.5 flex items-center space-x-2 text-[11px] shrink-0 min-w-[125px]">
                        <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="flex flex-col text-[10px] leading-tight">
                          <div className="flex items-center space-x-1 font-semibold">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                currentUser.settings.maxCallGapSource === "User"
                                  ? "bg-emerald-400"
                                  : currentUser.settings.maxCallGapSource === "Group"
                                  ? "bg-blue-400"
                                  : "bg-purple-400"
                              }`}
                            />
                            <span className="text-slate-200">
                              Source: {currentUser.settings.maxCallGapSource}
                            </span>
                          </div>
                          <span className="text-slate-400 mt-0.5">
                            Inherits: {currentUser.settings.maxCallGapInherits}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Setting 4: Max Retries */}
                  <div className="bg-[#060D1E] border border-slate-800/80 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Max Retries</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Number of retries for unsuccessful call outcomes (e.g., no answer, busy).
                      </p>
                    </div>
                    <div className="flex items-center space-x-3 self-end sm:self-auto shrink-0">
                      {/* Stepper */}
                      <div className="flex items-center space-x-2 bg-[#081023] border border-slate-700/80 rounded-xl px-2.5 py-1">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={currentUser.settings.maxRetries}
                          onChange={(e) =>
                            handleIndividualNumberInput("maxRetries", Number(e.target.value), 0, 20)
                          }
                          className="w-10 bg-transparent text-xs text-white font-mono font-bold text-center focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-400 font-medium">times</span>
                        <div className="flex flex-col items-center justify-center pl-1 border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleIndividualStepper("maxRetries", "up", 1, 0, 20)}
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <ChevronUp className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleIndividualStepper("maxRetries", "down", 1, 0, 20)}
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <ChevronDown className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      {/* Source Pill */}
                      <div className="bg-[#081023] border border-slate-800/90 rounded-xl px-2.5 py-1.5 flex items-center space-x-2 text-[11px] shrink-0 min-w-[125px]">
                        <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="flex flex-col text-[10px] leading-tight">
                          <div className="flex items-center space-x-1 font-semibold">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                currentUser.settings.maxRetriesSource === "User"
                                  ? "bg-emerald-400"
                                  : currentUser.settings.maxRetriesSource === "Group"
                                  ? "bg-blue-400"
                                  : "bg-purple-400"
                              }`}
                            />
                            <span className="text-slate-200">
                              Source: {currentUser.settings.maxRetriesSource}
                            </span>
                          </div>
                          <span className="text-slate-400 mt-0.5">
                            Inherits: {currentUser.settings.maxRetriesInherits}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Setting 5: Session Duration (Minutes) */}
                  <div className="bg-[#060D1E] border border-slate-800/80 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-white">Session Duration (Minutes)</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Maximum duration an agent dialing session may remain active before required refresh campaign.
                      </p>
                    </div>
                    <div className="flex items-center space-x-3 self-end sm:self-auto shrink-0">
                      {/* Stepper */}
                      <div className="flex items-center space-x-2 bg-[#081023] border border-slate-700/80 rounded-xl px-2.5 py-1">
                        <input
                          type="number"
                          min={10}
                          max={720}
                          value={currentUser.settings.sessionDuration}
                          onChange={(e) =>
                            handleIndividualNumberInput("sessionDuration", Number(e.target.value), 10, 720)
                          }
                          className="w-12 bg-transparent text-xs text-white font-mono font-bold text-center focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-400 font-medium">minutes</span>
                        <div className="flex flex-col items-center justify-center pl-1 border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleIndividualStepper("sessionDuration", "up", 15, 10, 720)}
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <ChevronUp className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleIndividualStepper("sessionDuration", "down", 15, 10, 720)}
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <ChevronDown className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      {/* Source Pill */}
                      <div className="bg-[#081023] border border-slate-800/90 rounded-xl px-2.5 py-1.5 flex items-center space-x-2 text-[11px] shrink-0 min-w-[125px]">
                        <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <div className="flex flex-col text-[10px] leading-tight">
                          <div className="flex items-center space-x-1 font-semibold">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                currentUser.settings.sessionDurationSource === "User"
                                  ? "bg-emerald-400"
                                  : currentUser.settings.sessionDurationSource === "Group"
                                  ? "bg-blue-400"
                                  : "bg-purple-400"
                              }`}
                            />
                            <span className="text-slate-200">
                              Source: {currentUser.settings.sessionDurationSource}
                            </span>
                          </div>
                          <span className="text-slate-400 mt-0.5">
                            Inherits: {currentUser.settings.sessionDurationInherits}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMN 3: Setting Sources, User Information, & Quick Actions (3 cols) */}
            <div className="col-span-12 lg:col-span-3 space-y-4">
              {/* Card 1: Setting Sources */}
              <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 shadow-xl space-y-3">
                <h4 className="text-xs font-bold text-white">Setting Sources</h4>
                <div className="space-y-2.5 text-xs">
                  <div>
                    <div className="flex items-center space-x-1.5 font-semibold text-white">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>User</span>
                    </div>
                    <p className="text-[11px] text-slate-400 pl-3.5 mt-0.5">
                      Custom value set for this user.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center space-x-1.5 font-semibold text-white">
                      <span className="w-2 h-2 rounded-full bg-blue-400" />
                      <span>Group</span>
                    </div>
                    <p className="text-[11px] text-slate-400 pl-3.5 mt-0.5">
                      Inherited from user's designation.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center space-x-1.5 font-semibold text-white">
                      <span className="w-2 h-2 rounded-full bg-purple-400" />
                      <span>Global</span>
                    </div>
                    <p className="text-[11px] text-slate-400 pl-3.5 mt-0.5">
                      Inherited from All Settings.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: User Information */}
              <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 shadow-xl space-y-3">
                <div className="flex items-center space-x-2">
                  <User className="w-4 h-4 text-blue-400" />
                  <h4 className="text-xs font-bold text-white">User Information</h4>
                </div>
                <div className="space-y-2 text-xs divide-y divide-slate-800/60">
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-slate-400">User ID</span>
                    <span className="text-white font-mono font-medium">{currentUser.id}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-slate-400">User Name</span>
                    <span className="text-white font-medium">{currentUser.name}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-slate-400">Designation</span>
                    <span className="text-white font-medium">{currentUser.designation}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-slate-400">Designation ID</span>
                    <span className="text-white font-mono font-medium">{currentUser.designationId}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-slate-400">Status</span>
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center space-x-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>Active</span>
                    </span>
                  </div>
                  {currentUser.planName && (
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-slate-400">Subscription Plan</span>
                      <span className="bg-blue-500/10 text-blue-300 border border-blue-500/25 text-[10px] px-2 py-0.5 rounded-full font-semibold">
                        {currentUser.planName}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-slate-400">Settings Mode</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                        currentUser.configStatus === "Custom"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : "bg-slate-800/80 text-slate-400 border-slate-700/70"
                      }`}
                    >
                      {currentUser.configStatus === "Custom" ? "Custom Overrides" : "Inherited"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Quick Actions */}
              <div className="bg-[#081023] border border-slate-800/90 rounded-2xl p-4 shadow-xl space-y-2.5">
                <h4 className="text-xs font-bold text-white">Quick Actions</h4>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleViewUserGroupSettings}
                    className="w-full text-left p-2.5 rounded-xl bg-[#060D1E] hover:bg-[#0B152B] border border-slate-800 hover:border-slate-700/80 flex items-start space-x-3 transition-colors cursor-pointer group"
                  >
                    <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white group-hover:text-indigo-300 transition-colors">
                        View Group Settings
                      </p>
                      <p className="text-[10.5px] text-slate-400 mt-0.5">
                        See settings for {currentUser.designation}.
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            {/* Left: Reset to Default */}
            <button
              type="button"
              disabled={isResettingIndividual || isSavingIndividual}
              onClick={handleResetIndividualToDefault}
              className="w-full sm:w-auto bg-[#081023] hover:bg-[#0B152B] border border-slate-800/90 hover:border-slate-700 text-slate-300 hover:text-white px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            >
              {isResettingIndividual ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                  <span>Resetting to Defaults...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {checkedUserIds.length > 0
                      ? `Reset to Default (${checkedUserIds.length})`
                      : "Reset to Default"}
                  </span>
                </>
              )}
            </button>

            {/* Right: Discard Changes & Save Settings */}
            <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleDiscardIndividualChanges}
                className="w-full sm:w-auto bg-[#081023] hover:bg-[#0B152B] border border-slate-800/90 hover:border-slate-700 text-slate-300 hover:text-white px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-sm"
              >
                Discard Changes
              </button>
              <button
                type="button"
                disabled={isSavingIndividual}
                onClick={handleSaveIndividualSettings}
                className="w-full sm:w-auto bg-[#1D68FE] hover:bg-[#1657D9] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-blue-500/25 transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {isSavingIndividual ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : checkedUserIds.length > 0 ? (
                  <span>Save Settings for {checkedUserIds.length} Users</span>
                ) : (
                  <span>Save Settings</span>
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

export default function OrganisationSettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400 text-xs">Loading settings...</div>}>
      <OrganisationSettingsContent />
    </Suspense>
  );
}
