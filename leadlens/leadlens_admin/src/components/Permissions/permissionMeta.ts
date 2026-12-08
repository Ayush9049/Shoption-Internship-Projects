import React from "react";
import {
  PhoneCall,
  Volume2,
  RefreshCw,
  UploadCloud,
  Phone,
  Radio,
  Sliders,
  Target,
  Users,
  UserCheck,
  SlidersHorizontal,
  ShieldAlert,
  Key,
  Lock,
  CreditCard,
  Network,
  FileSpreadsheet,
  Eye,
} from "lucide-react";

export interface CategoryMeta {
  category: string;
  icon: React.ElementType;
  color: string;
  badgeClass: string;
}

export const CATEGORY_MAP: Record<string, CategoryMeta> = {
  view_call_logs: {
    category: "Calling & Logs",
    icon: PhoneCall,
    color: "#3B82F6",
    badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  play_recordings: {
    category: "Calling & Logs",
    icon: Volume2,
    color: "#3B82F6",
    badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  sync_call_logs: {
    category: "Calling & Logs",
    icon: RefreshCw,
    color: "#3B82F6",
    badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  upload_recordings: {
    category: "Calling & Logs",
    icon: UploadCloud,
    color: "#3B82F6",
    badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  use_dialer: {
    category: "Auto Dialer",
    icon: Phone,
    color: "#06B6D4",
    badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  },
  view_dialer_activity: {
    category: "Auto Dialer",
    icon: Radio,
    color: "#06B6D4",
    badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  },
  manage_autodialer_settings: {
    category: "Auto Dialer",
    icon: Sliders,
    color: "#06B6D4",
    badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  },
  manage_campaigns: {
    category: "CRM & Leads",
    icon: Target,
    color: "#10B981",
    badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  manage_leads: {
    category: "CRM & Leads",
    icon: Users,
    color: "#10B981",
    badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  view_leads: {
    category: "CRM & Leads",
    icon: UserCheck,
    color: "#10B981",
    badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  manage_lead_stages: {
    category: "CRM & Leads",
    icon: Target,
    color: "#10B981",
    badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  manage_users: {
    category: "Team & Org",
    icon: Users,
    color: "#A855F7",
    badgeClass: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
  update_user_details: {
    category: "Team & Org",
    icon: SlidersHorizontal,
    color: "#A855F7",
    badgeClass: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
  manage_designations: {
    category: "Team & Org",
    icon: ShieldAlert,
    color: "#A855F7",
    badgeClass: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
  change_own_password: {
    category: "Admin & Security",
    icon: Key,
    color: "#F59E0B",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  change_user_password: {
    category: "Admin & Security",
    icon: Lock,
    color: "#F59E0B",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  view_billing: {
    category: "Admin & Security",
    icon: CreditCard,
    color: "#F59E0B",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  manage_integrations: {
    category: "Admin & Security",
    icon: Network,
    color: "#F59E0B",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  export_reports: {
    category: "Admin & Security",
    icon: FileSpreadsheet,
    color: "#F59E0B",
    badgeClass: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  watch_analytics: {
    category: "Analytics & Monitoring",
    icon: Eye,
    color: "#8B5CF6",
    badgeClass: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
};

export const DEFAULT_CATEGORY: CategoryMeta = {
  category: "General",
  icon: Lock,
  color: "#64748B",
  badgeClass: "bg-slate-500/10 text-slate-400 border-slate-500/20",
};

export const ROLE_BADGES: Record<string, { label: string; badgeClass: string }> = {
  super_admin: { label: "Super Admin", badgeClass: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  admin: { label: "Admin", badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  manager: { label: "Manager", badgeClass: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20" },
  employee: { label: "Employee", badgeClass: "bg-slate-800 text-slate-300 border-slate-700/60" },
};

export const SCOPE_BADGES: Record<string, { label: string; badgeClass: string }> = {
  all: { label: "ALL", badgeClass: "bg-purple-500/10 text-purple-400 border-purple-500/30" },
  team: { label: "TEAM", badgeClass: "bg-blue-500/10 text-blue-400 border-blue-500/30" },
  own: { label: "OWN", badgeClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
  none: { label: "NONE", badgeClass: "bg-slate-800 text-slate-500 border-slate-700" },
};

export const SCOPE_RANK: Record<string, number> = {
  own: 1,
  team: 2,
  all: 3,
};
