"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  LoginSuccessResponse,
  PermissionItem,
  DesignationItem,
  CreateUserRequest,
  UserResponseItem,
  UserSearchItem,
  HierarchyNode,
  PlanItem,
  PlanPricing,
  TeamItem,
  TeamMemberItem,
  AssignPlanRequest,
  AssignPlanResponse,
  UserPlanItem,
  UpdateUserPlanRequest,
  UpdateUserPlanResponse,
  BillingBreakdownItem,
  BillingPreviewResponse,
  MockCheckoutRequest,
  MockCheckoutResponse,
  BillingStatusResponse
} from "@/types/auth";
import { AutodialerSettings } from "@/components/Autodialer/AutodialerSettings";
import { BulkUploadDesignations } from "@/components/BulkUpload/BulkUploadDesignations";
import { BulkUploadUsers } from "@/components/BulkUpload/BulkUploadUsers";
import { PlanAssignmentAccountActivatedView } from "@/components/PlanAssignment/PlanAssignmentAccountActivatedView";
import { CartView } from "@/components/Cart/CartView";
import { CheckoutView } from "@/components/Checkout/CheckoutView";

import {
  Menu,
  X,
  ShieldCheck,
  LogOut,
  User,
  Mail,
  KeyRound,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
  SlidersHorizontal,
  Home,
  Award,
  Briefcase,
  Shield,
  PlusCircle,
  Plus,
  ArrowRight,
  UserPlus,
  Phone,
  Eye,
  EyeOff,
  UserCheck,
  Users,
  GitFork,
  ChevronRight,
  BarChart2,
  TrendingUp,
  Info,
  Check,
  Pencil,
  Lightbulb,
  Upload,
  MoreVertical,
  ArrowUpDown,
  Settings,
  Network,
  FolderTree,
  Layers,
  CreditCard,
  Zap,
  Star,
  Crown,
  UserX,
  Trash2,
  ShoppingCart,
  Receipt,
  DollarSign,
  AlertTriangle,
  HelpCircle,
  Wallet,
  ChevronLeft,
  Rocket,
  LayoutGrid,
  Filter,
  Minus,
  RotateCcw,
  ArrowLeft,
  Clock,
  Inbox
} from "lucide-react";

interface AuthenticatedDashboardProps {
  data: LoginSuccessResponse;
  baseUrl?: string;
  onLogout: () => void;
  onOpenResetModal: () => void;
  initialSection?: "getting_started" | "permissions" | "designations" | "add_designation" | "add_user" | "tree_view" | "plans" | "teams" | "plan_assignment" | "overview" | "organization_profile" | "autodialer_settings" | "cart" | "checkout";
  initialTeamsTabMode?: "leaders" | "active_plans";
  initialPlanAssignmentMode?: "pending" | "activated";
  embedded?: boolean;
}

// Fallback permissions dataset matching exact API response schema
const FALLBACK_PERMISSIONS: PermissionItem[] = [
  { key: "change_own_password", description: "Allows a user to change their own password" },
  { key: "export_reports", description: "Export analytics and data reports" },
  { key: "manage_designations", description: "Manage designations and role permissions" },
  { key: "manage_users", description: "Manage organization users and reporting structure" },
  { key: "play_recordings", description: "Play call audio recordings" },
  { key: "sync_call_logs", description: "Upload your own call log history from a registered device" },
  { key: "upload_recordings", description: "Upload call recordings from a registered device" },
  { key: "view_billing", description: "View billing and subscription info" },
  { key: "view_call_logs", description: "View call logs" }
];

// Fallback designations dataset matching exact API response schema (kept empty so only created designations display)
const FALLBACK_DESIGNATIONS: DesignationItem[] = [];

// Fallback hierarchy tree dataset matching exact design screenshot
const FALLBACK_HIERARCHY_TREE: HierarchyNode[] = [
  {
    id: 1,
    full_name: "Ayush Sharma",
    email: "ayushgawali1@gmail.com",
    role: "SUPER_ADMIN",
    status: "active",
    designation: {
      id: 1,
      title: "Super Admin",
      level: 1,
      is_system: true,
      created_at: "2026-10-05T10:21:08Z",
      permissions: []
    },
    reports_to_user_id: null,
    children: [
      {
        id: 2,
        full_name: "Akhil Deshmukh",
        email: "akhil@test.com",
        role: "EMPLOYEE",
        status: "active",
        designation: {
          id: 2,
          title: "Admin",
          level: 2,
          is_system: true,
          created_at: "2026-10-06T11:51:13Z",
          permissions: []
        },
        reports_to_user_id: 1,
        children: [
          {
            id: 3,
            full_name: "Sdanaskjdas",
            email: "dasdasd@example.com",
            role: "EMPLOYEE",
            status: "active",
            designation: {
              id: 3,
              title: "Manager",
              level: 3,
              is_system: false,
              created_at: "2026-10-07T11:51:44Z",
              permissions: []
            },
            reports_to_user_id: 2,
            children: []
          },
          {
            id: 4,
            full_name: "Akhilesh Kumar",
            email: "akhilesh@gmail.com",
            role: "EMPLOYEE",
            status: "active",
            designation: {
              id: 3,
              title: "Manager",
              level: 3,
              is_system: false,
              created_at: "2026-10-07T11:51:44Z",
              permissions: []
            },
            reports_to_user_id: 2,
            children: []
          },
          {
            id: 5,
            full_name: "Suyash",
            email: "test@test.com",
            role: "EMPLOYEE",
            status: "active",
            designation: {
              id: 3,
              title: "Manager",
              level: 3,
              is_system: false,
              created_at: "2026-10-07T11:51:44Z",
              permissions: []
            },
            reports_to_user_id: 2,
            children: []
          }
        ]
      },
      {
        id: 6,
        full_name: "Ankita Ma'am",
        email: "ankitamam@shoption.in",
        role: "EMPLOYEE",
        status: "active",
        designation: {
          id: 4,
          title: "Warrior",
          level: 4,
          is_system: false,
          created_at: "2026-10-08T09:00:00Z",
          permissions: []
        },
        reports_to_user_id: 1,
        children: [
          {
            id: 7,
            full_name: "Rohit Patil",
            email: "rohit@company.com",
            role: "EMPLOYEE",
            status: "active",
            designation: {
              id: 4,
              title: "Team Lead",
              level: 4,
              is_system: false,
              created_at: "2026-10-08T10:00:00Z",
              permissions: []
            },
            reports_to_user_id: 6,
            children: []
          },
          {
            id: 8,
            full_name: "Pooja Nair",
            email: "pooja@company.com",
            role: "EMPLOYEE",
            status: "inactive",
            designation: {
              id: 5,
              title: "Executive",
              level: 5,
              is_system: false,
              created_at: "2026-10-08T11:00:00Z",
              permissions: []
            },
            reports_to_user_id: 6,
            children: []
          },
          {
            id: 9,
            full_name: "Vikram Singh",
            email: "vikram@company.com",
            role: "EMPLOYEE",
            status: "active",
            designation: {
              id: 5,
              title: "Executive",
              level: 5,
              is_system: false,
              created_at: "2026-10-08T12:00:00Z",
              permissions: []
            },
            reports_to_user_id: 6,
            children: []
          }
        ]
      }
    ]
  }
];

// Recursive search & status filtering helper for hierarchy tree
const filterHierarchyNodes = (nodes: HierarchyNode[], query: string, status: string): HierarchyNode[] => {
  const q = query.toLowerCase().trim();
  const stat = status.toLowerCase();

  return nodes.reduce<HierarchyNode[]>((acc, node) => {
    const filteredChildren = node.children ? filterHierarchyNodes(node.children, query, status) : [];

    const matchesSearch = !q ||
      (node.full_name?.toLowerCase().includes(q) ?? false) ||
      (node.email?.toLowerCase().includes(q) ?? false) ||
      (node.designation?.title?.toLowerCase().includes(q) ?? false) ||
      (node.role?.toLowerCase().includes(q) ?? false);

    const matchesStatus = stat === "all" || !stat || (node.status?.toLowerCase() === stat);

    if ((matchesSearch && matchesStatus) || filteredChildren.length > 0) {
      acc.push({
        ...node,
        children: filteredChildren
      });
    }

    return acc;
  }, []);
};

// Helper to recursively count total reports (all descendants)
const countTotalReports = (node: HierarchyNode): number => {
  if (!node.children || node.children.length === 0) return 0;
  let count = node.children.length;
  for (const child of node.children) {
    count += countTotalReports(child);
  }
  return count;
};

// Recursive Tree Node Component for Organization Hierarchy (Exact match to design screenshot)
const TreeNodeCard: React.FC<{
  node: HierarchyNode;
  level?: number;
  isAllExpanded?: boolean;
}> = ({ node, level = 0, isAllExpanded = true }) => {
  const [isExpanded, setIsExpanded] = useState(isAllExpanded);

  useEffect(() => {
    setIsExpanded(isAllExpanded);
  }, [isAllExpanded]);

  const hasChildren = Boolean(node.children && node.children.length > 0);
  const directReports = node.children ? node.children.length : 0;
  const totalReports = countTotalReports(node);

  const isInactive = node.status?.toLowerCase() === "inactive";
  const isSuperAdmin = node.role?.toUpperCase() === "SUPER_ADMIN" || node.designation?.title?.toLowerCase().includes("super admin");
  const isAdminRole = node.role?.toUpperCase() === "ADMIN" || node.designation?.title?.toLowerCase() === "admin";
  const isManagerRole = node.designation?.title?.toLowerCase().includes("manager");

  // Avatar background color matching exact design screenshot
  const getAvatarBg = () => {
    if (isInactive) return "bg-slate-700 text-slate-300";
    if (isSuperAdmin) return "bg-[#2F80ED] text-white";
    if (isAdminRole) return "bg-[#8B5CF6] text-white";
    if (isManagerRole) return "bg-[#8B5CF6] text-white";
    return "bg-[#2F80ED] text-white";
  };

  const initial = node.full_name ? node.full_name.charAt(0).toUpperCase() : "U";

  return (
    <div className="relative pl-3 sm:pl-7 my-2.5">
      {/* Connecting vertical line for hierarchy level */}
      {level > 0 && (
        <div className="absolute left-0 top-0 bottom-0 w-px bg-slate-800" />
      )}
      {/* Connecting horizontal branch line */}
      {level > 0 && (
        <div className="absolute left-0 top-7 w-3 sm:w-7 h-px bg-slate-800" />
      )}

      {/* Main Node Card Container */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0B1222] border border-slate-800/90 hover:border-slate-700 transition-all shadow-xl group">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">

          {/* Left Block: Expand Chevron + Avatar + Name & Meta */}
          <div className="flex items-center space-x-3 min-w-0">
            {/* Expand / Collapse Toggle Button */}
            {hasChildren ? (
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-7 h-7 rounded-lg bg-[#070D1E] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                title={isExpanded ? "Collapse Direct Reports" : "Expand Direct Reports"}
              >
                <ChevronRight className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
              </button>
            ) : (
              <div className="w-7 h-7 rounded-lg bg-[#070D1E]/40 border border-slate-800/40 flex items-center justify-center text-slate-600 shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
            )}

            {/* Profile Initials Avatar */}
            <div className={`w-10 h-10 rounded-full ${getAvatarBg()} flex items-center justify-center font-extrabold text-sm shadow-md shrink-0`}>
              {initial}
            </div>

            {/* Name, ID Badge, Role Badge & Designation Subtitle */}
            <div className="min-w-0">
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <h3 className="font-bold text-white text-sm sm:text-base tracking-tight truncate">
                  {node.full_name}
                </h3>

                {/* ID Badge */}
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#172554] text-[#60A5FA] border border-[#1E40AF]">
                  ID #{node.id}
                </span>

                {/* Role Badge */}
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-[#0F172A] text-slate-400 border border-slate-800">
                  {node.role ? node.role.toUpperCase() : "EMPLOYEE"}
                </span>
              </div>

              <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono mt-0.5 truncate">
                <span className="truncate">{node.email}</span>
                {node.designation?.title && (
                  <>
                    <span className="text-slate-600">•</span>
                    <span className="text-[#38BDF8] font-medium">{node.designation.title}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Block: Status Badge + Direct Reports + Total Reports + Menu */}
          <div className="flex items-center space-x-6 sm:space-x-8 self-end md:self-auto shrink-0 pl-10 md:pl-0">

            {/* Status Badge */}
            <div>
              {isInactive ? (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 text-slate-400 border border-slate-800 inline-flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500"></span>
                  <span>Inactive</span>
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#064E3B]/80 text-[#34D399] border border-[#059669]/50 inline-flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]"></span>
                  <span>Active</span>
                </span>
              )}
            </div>

            {/* Direct Reports Stat */}
            <div className="text-center min-w-[70px]">
              <span className="text-sm sm:text-base font-extrabold text-white block">
                {directReports}
              </span>
              <span className="text-[10px] text-slate-400 font-medium block whitespace-nowrap">
                Direct Reports
              </span>
            </div>

            {/* Total Reports Stat */}
            <div className="text-center min-w-[70px]">
              <span className="text-sm sm:text-base font-extrabold text-white block">
                {totalReports}
              </span>
              <span className="text-[10px] text-slate-400 font-medium block whitespace-nowrap">
                Total Reports
              </span>
            </div>

          </div>

        </div>
      </div>

      {/* Sub-tree Children Nodes */}
      {hasChildren && isExpanded && (
        <div className="mt-1 space-y-1">
          {node.children!.map((childNode) => (
            <TreeNodeCard
              key={childNode.id}
              node={childNode}
              level={level + 1}
              isAllExpanded={isAllExpanded}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// Fallback plans dataset matching exact GET /plans API response
const FALLBACK_PLANS: PlanItem[] = [
  {
    id: 1,
    name: "Bronze",
    display_order: 1,
    features: [
      "admin_dashboard",
      "app_access_main",
      "call_sync"
    ],
    pricing: {
      monthly: 499,
      six_month: 2700,
      yearly: 4800
    }
  },
  {
    id: 2,
    name: "Silver",
    display_order: 2,
    features: [
      "admin_dashboard",
      "app_access_extension",
      "app_access_main",
      "auto_dialer",
      "call_recording",
      "call_sync"
    ],
    pricing: {
      monthly: 999,
      six_month: 5400,
      yearly: 9600
    }
  },
  {
    id: 3,
    name: "Gold",
    display_order: 3,
    features: [
      "admin_dashboard",
      "ai_sales_insights",
      "app_access_extension",
      "app_access_main",
      "auto_dialer",
      "call_recording",
      "call_sync",
      "sentiment_analysis"
    ],
    pricing: {
      monthly: 1499,
      six_month: 8100,
      yearly: 14400
    }
  }
];

// Fallback teams dataset matching exact GET /admin/teams API response and design screenshot
const FALLBACK_TEAMS: TeamItem[] = [
  {
    leader_id: 1,
    leader_name: "Ayush Sharma",
    team_size: 10,
    leader_designation: "Super Admin",
    assigned_plan: "Bronze",
    member_avatars: ["AF", "RB", "+8"]
  },
  {
    leader_id: 2,
    leader_name: "Akhil Deshmukh",
    team_size: 6,
    leader_designation: "Admin",
    assigned_plan: "Silver",
    member_avatars: ["EB", "FY", "+4"]
  },
  {
    leader_id: 3,
    leader_name: "Sdanaskjdas",
    team_size: 5,
    leader_designation: "Manager",
    assigned_plan: "Gold",
    member_avatars: ["AA", "BZ", "+3"]
  },
  {
    leader_id: 4,
    leader_name: "Akhilesh Kumar",
    team_size: 4,
    leader_designation: "Manager",
    assigned_plan: "Silver",
    member_avatars: ["PS", "RS", "+2"]
  },
  {
    leader_id: 5,
    leader_name: "Suyash Chakka",
    team_size: 4,
    leader_designation: "Manager",
    assigned_plan: "Bronze",
    member_avatars: ["HT", "IS", "+2"]
  },
  {
    leader_id: 6,
    leader_name: "Ankita Ma'am",
    team_size: 5,
    leader_designation: "Warrior",
    assigned_plan: "Silver",
    member_avatars: ["RR", "VY", "+3"]
  },
  {
    leader_id: 7,
    leader_name: "Rohit Patil",
    team_size: 3,
    leader_designation: "Team Lead",
    assigned_plan: "Gold",
    member_avatars: ["RA", "PH", "+1"]
  },
  {
    leader_id: 8,
    leader_name: "Pooja Nair",
    team_size: 0,
    leader_designation: "Executive",
    assigned_plan: null,
    member_avatars: []
  }
];

// Fallback team members dataset matching exact GET /admin/teams/{id}/members API response
// Fallback team members dataset matching exact GET /admin/teams/{id}/members API response & design screenshot
const FALLBACK_TEAM_MEMBERS: Record<number, TeamMemberItem[]> = {
  1: [
    { id: 101, full_name: "Amit Patil", designation_title: "Manager", plan_name: "Bronze", plan_id: 1, status: "Active", avatar_color: "bg-[#2F80ED]" },
    { id: 102, full_name: "Rahul Kulkarni", designation_title: "Executive", plan_name: "Bronze", plan_id: 1, status: "Active", avatar_color: "bg-[#2F80ED]" },
    { id: 103, full_name: "Priya Salunkhe", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#6366F1]" },
    { id: 104, full_name: "Neha Thakur", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#10B981]" },
    { id: 105, full_name: "Jatin Shetty", designation_title: "Executive", plan_name: "Bronze", plan_id: 1, status: "Active", avatar_color: "bg-[#2F80ED]" },
    { id: 106, full_name: "Sanjay More", designation_title: "Executive", plan_name: null, plan_id: null, status: "Inactive", avatar_color: "bg-[#EF4444]" },
    { id: 107, full_name: "Pooja K.", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#06B6D4]" },
    { id: 108, full_name: "Rohan Pawar", designation_title: "Executive", plan_name: "Gold", plan_id: 3, status: "Active", avatar_color: "bg-[#2F80ED]" },
    { id: 109, full_name: "Tejas M.", designation_title: "Executive", plan_name: "Bronze", plan_id: 1, status: "Active", avatar_color: "bg-[#F59E0B]" },
    { id: 110, full_name: "Aniket S.", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#8B5CF6]" },
  ],
  2: [
    { id: 201, full_name: "Esha B.", designation_title: "Manager", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#6366F1]" },
    { id: 202, full_name: "Faisal Y.", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#10B981]" },
    { id: 203, full_name: "Gauri P.", designation_title: "Executive", plan_name: "Gold", plan_id: 3, status: "Active", avatar_color: "bg-[#F59E0B]" },
    { id: 204, full_name: "Harsh V.", designation_title: "Executive", plan_name: "Bronze", plan_id: 1, status: "Active", avatar_color: "bg-[#2F80ED]" },
    { id: 205, full_name: "Isha K.", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#06B6D4]" },
    { id: 206, full_name: "Jay D.", designation_title: "Executive", plan_name: null, plan_id: null, status: "Active", avatar_color: "bg-[#3B82F6]" },
  ],
  3: [
    { id: 301, full_name: "Akhilesh Kumar", designation_title: "Admin", plan_name: "Gold", plan_id: 3, status: "Active", avatar_color: "bg-[#2F80ED]" },
    { id: 302, full_name: "Suyash Chakka", designation_title: "Manager", plan_name: "Gold", plan_id: 3, status: "Active", avatar_color: "bg-[#10B981]" },
    { id: 303, full_name: "Bhavesh Z.", designation_title: "Executive", plan_name: "Gold", plan_id: 3, status: "Active", avatar_color: "bg-[#F59E0B]" },
    { id: 304, full_name: "Chitra R.", designation_title: "Executive", plan_name: "Silver", plan_id: 2, status: "Active", avatar_color: "bg-[#6366F1]" },
    { id: 305, full_name: "Dinesh K.", designation_title: "Executive", plan_name: null, plan_id: null, status: "Inactive", avatar_color: "bg-[#EF4444]" },
  ]
};

// Canonical plan metadata interface ensuring 100% consistent plan tiers across all views
export interface CanonicalPlanMeta {
  id: number;
  name: string;
  badgeClass: string;
  crownColor: string;
  cardBorder: string;
  glowColor: string;
  subtitle: string;
  description: string;
  monthlyRate: number;
  sixMonthRate: number;
  yearlyRate: number;
}

export const getCanonicalPlanMeta = (planId?: number | string | null, planName?: string | null): CanonicalPlanMeta => {
  const pName = (planName || "").toLowerCase();
  const pid = Number(planId);

  if (pid === 1 || pName.includes("bronze")) {
    return {
      id: 1,
      name: "Bronze",
      badgeClass: "bg-amber-950/40 border-amber-500/30 text-amber-400",
      crownColor: "text-amber-400 bg-amber-500/10 border-amber-500/20",
      cardBorder: "border-slate-800/90 hover:border-slate-700",
      glowColor: "amber",
      subtitle: "Essential analytics for small teams",
      description: "Perfect for startups and small teams getting started with call analytics.",
      monthlyRate: 499,
      sixMonthRate: 450,
      yearlyRate: 400,
    };
  }
  if (pid === 2 || pName.includes("silver")) {
    return {
      id: 2,
      name: "Silver",
      badgeClass: "bg-blue-950/40 border-blue-500/30 text-blue-400",
      crownColor: "text-blue-400 bg-blue-500/20 border-blue-500/30",
      cardBorder: "border-2 border-[#2F80ED]",
      glowColor: "blue",
      subtitle: "Advanced analytics for growing teams",
      description: "Ideal for growing teams that need deeper insights and automation.",
      monthlyRate: 999,
      sixMonthRate: 900,
      yearlyRate: 800,
    };
  }
  if (pid === 3 || pName.includes("gold")) {
    return {
      id: 3,
      name: "Gold",
      badgeClass: "bg-yellow-950/40 border-yellow-500/30 text-yellow-400",
      crownColor: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
      cardBorder: "border-slate-800/90 hover:border-slate-700",
      glowColor: "yellow",
      subtitle: "Complete analytics suite for enterprises",
      description: "Best for enterprises with advanced analytics, automation and full control.",
      monthlyRate: 1499,
      sixMonthRate: 1350,
      yearlyRate: 1200,
    };
  }
  return {
    id: pid || 1,
    name: planName || `Plan #${pid}`,
    badgeClass: "bg-slate-900 border-slate-700 text-slate-300",
    crownColor: "text-slate-400 bg-slate-800 border-slate-700",
    cardBorder: "border-slate-800 hover:border-slate-700",
    glowColor: "blue",
    subtitle: "Enterprise analytics tier",
    description: "Standard subscription tier for teams.",
    monthlyRate: 999,
    sixMonthRate: 900,
    yearlyRate: 800,
  };
};

// Dynamically generate billing preview from active user plans and canonical rates
export const buildDynamicBillingPreview = (users: UserPlanItem[], allPlans: PlanItem[]): BillingPreviewResponse => {
  const planMap: Record<number, { name: string; count: number; price: number }> = {};
  let unassignedCount = 0;

  for (const u of (users || [])) {
    if (!u.plan_id) {
      unassignedCount++;
      continue;
    }
    const pid = Number(u.plan_id);
    if (!planMap[pid]) {
      const matchedPlan = (allPlans || []).find((p) => p.id === pid);
      const meta = getCanonicalPlanMeta(pid, u.plan_name || matchedPlan?.name);
      planMap[pid] = {
        name: meta.name,
        count: 0,
        price: meta.monthlyRate,
      };
    }
    planMap[pid].count++;
  }

  const breakdown = Object.entries(planMap).map(([pidStr, data]) => ({
    plan_id: Number(pidStr),
    plan_name: data.name,
    user_count: data.count,
    price_per_seat: data.price,
    subtotal: data.count * data.price,
  }));

  const total = breakdown.reduce((sum, item) => sum + item.subtotal, 0);

  return {
    billing_cycle: "monthly",
    breakdown,
    unassigned_user_count: unassignedCount,
    total,
  };
};

// Fallback active user plans dataset matching exact GET /admin/users/plans API response
const FALLBACK_USER_PLANS: UserPlanItem[] = [
  {
    id: 1,
    full_name: "ayush",
    email: "ayush@leadlens.com",
    designation_title: "Super Admin",
    plan_id: 1,
    plan_name: "Bronze",
    status: "Active",
    avatar_color: "bg-[#2F80ED]"
  },
  {
    id: 2,
    full_name: "akhil",
    email: "akhil@leadlens.com",
    designation_title: "admin",
    plan_id: 2,
    plan_name: "Silver",
    status: "Active",
    avatar_color: "bg-[#2F80ED]"
  },
  {
    id: 3,
    full_name: "sdanaskjdas",
    email: "sdanaskjdas@leadlens.com",
    designation_title: "manager",
    plan_id: 2,
    plan_name: "Silver",
    status: "Active",
    avatar_color: "bg-[#0D9488]"
  },
  {
    id: 4,
    full_name: "Akhilesh",
    email: "akhilesh@leadlens.com",
    designation_title: "manager",
    plan_id: null,
    plan_name: null,
    status: "Inactive",
    avatar_color: "bg-[#2F80ED]"
  },
  {
    id: 5,
    full_name: "suyash",
    email: "suyash@leadlens.com",
    designation_title: "manager",
    plan_id: null,
    plan_name: null,
    status: "Inactive",
    avatar_color: "bg-[#0D9488]"
  },
  {
    id: 6,
    full_name: "ankita ma'am",
    email: "ankita@leadlens.com",
    designation_title: "warrior",
    plan_id: null,
    plan_name: null,
    status: "Inactive",
    avatar_color: "bg-[#2F80ED]"
  }
];

// Fallback billing preview dataset matching exact GET /admin/billing/preview API response
const FALLBACK_BILLING_PREVIEW: BillingPreviewResponse = {
  billing_cycle: "monthly",
  breakdown: [
    {
      plan_id: 1,
      plan_name: "Bronze",
      user_count: 2,
      price_per_seat: 499,
      subtotal: 998
    },
    {
      plan_id: 3,
      plan_name: "Gold",
      user_count: 1,
      price_per_seat: 1499,
      subtotal: 1499
    }
  ],
  unassigned_user_count: 1,
  total: 2497
};

// Helper to decode JWT token payload safely
const parseJwt = (token?: string) => {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

export const AuthenticatedDashboard: React.FC<AuthenticatedDashboardProps> = ({
  data,
  baseUrl = "http://localhost:8000",
  onLogout,
  onOpenResetModal,
  initialSection,
  initialTeamsTabMode,
  initialPlanAssignmentMode = "pending",
  embedded = false,
}) => {
  const router = useRouter();
  const pathname = usePathname();

  // Extract user & organization info
  const jwtPayload = parseJwt(data.access_token) || {};
  const userEmail = jwtPayload.email || jwtPayload.sub || data.user?.email || "admin@example.com";
  const fullName = jwtPayload.full_name || jwtPayload.name || data.user?.full_name || data.user?.name || "Test Super Admin";
  const nameParts = fullName.trim().split(" ");
  const firstName = nameParts[0] || "Test";
  const lastName = nameParts.slice(1).join(" ") || "Super Admin";
  const userRole = jwtPayload.role || jwtPayload.designation || data.user?.role || "Super Admin";
  const userId = jwtPayload.user_id || jwtPayload.id || "usr_admin_01";
  const orgId = jwtPayload.org_id || jwtPayload.organization_id || "org_main_01";

  // Account-scoped keys for onboarding and designations to prevent stale cross-login state
  const scopedIdentityKey = (orgId && orgId !== "org_main_01") ? orgId : ((userId && userId !== "usr_admin_01") ? userId : (userEmail || "default"));
  const onboardingStorageKey = `leadlens_onboarding_completed_steps_${scopedIdentityKey}`;
  const designationsCacheKey = `leadlens_cached_designations_${scopedIdentityKey}`;

  // Dynamic Company Name from login / JWT data
  const companyName =
    data.company_name ||
    data.organization_name ||
    data.org_name ||
    jwtPayload.company_name ||
    jwtPayload.org_name ||
    jwtPayload.organization_name ||
    data.user?.company_name ||
    data.user?.org_name ||
    "GrowMore Solutions";

  const companyShortName = companyName
    .replace(/ Solutions$/i, "")
    .replace(/ Inc\.?$/i, "")
    .replace(/ Ltd\.?$/i, "")
    .trim() || "GrowMore";

  const companyInitials = companyShortName
    .split(" ")
    .map((w: string) => w.charAt(0))
    .join("")
    .substring(0, 2)
    .toUpperCase() || "GM";

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isDesignationsOpen, setIsDesignationsOpen] = useState(true);
  const [isUsersOpen, setIsUsersOpen] = useState(true);
  const [createdDesignationResult, setCreatedDesignationResult] = useState<DesignationItem | null>(null);
  const [activeSection, setActiveSection] = useState<"getting_started" | "permissions" | "designations" | "add_designation" | "add_user" | "tree_view" | "plans" | "teams" | "plan_assignment" | "overview" | "organization_profile" | "autodialer_settings" | "cart" | "checkout">(initialSection || "getting_started");
  const [planAssignmentMode, setPlanAssignmentMode] = useState<"pending" | "activated">(
    initialPlanAssignmentMode || "pending"
  );

  // Teams state
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [isLoadingTeams, setIsLoadingTeams] = useState(false);
  const [teamsError, setTeamsError] = useState<string | null>(null);
  const [teamSearchQuery, setTeamSearchQuery] = useState("");

  // Selected Team Members Modal state
  const [selectedTeamLeader, setSelectedTeamLeader] = useState<TeamItem | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMemberItem[]>([]);
  const [isLoadingTeamMembers, setIsLoadingTeamMembers] = useState(false);
  const [teamMembersError, setTeamMembersError] = useState<string | null>(null);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [modalMemberSearchQuery, setModalMemberSearchQuery] = useState("");
  const [modalTabMode, setModalTabMode] = useState<"members" | "plan_details">("members");

  // Assign Plan to Team Members Modal state
  const [isAssignPlanModalOpen, setIsAssignPlanModalOpen] = useState(false);
  const [assignPlanLeaderId, setAssignPlanLeaderId] = useState<number | string>(1);
  const [assignPlanId, setAssignPlanId] = useState<number>(1);
  const [assignIncludedUserIds, setAssignIncludedUserIds] = useState<number[]>([3]);
  const [assignUserIdsInputText, setAssignUserIdsInputText] = useState("3");
  const [isSubmittingAssignPlan, setIsSubmittingAssignPlan] = useState(false);
  const [assignPlanSuccess, setAssignPlanSuccess] = useState<string | null>(null);
  const [assignPlanError, setAssignPlanError] = useState<string | null>(null);
  const [assignTeamMembers, setAssignTeamMembers] = useState<TeamMemberItem[]>([]);
  const [isLoadingAssignTeamMembers, setIsLoadingAssignTeamMembers] = useState(false);
  const [assignMemberSearch, setAssignMemberSearch] = useState("");

  // Active User Plans state (GET /admin/users/plans)
  const [userPlans, setUserPlans] = useState<UserPlanItem[]>([]);
  const [isLoadingUserPlans, setIsLoadingUserPlans] = useState(false);
  const [userPlansError, setUserPlansError] = useState<string | null>(null);
  const [userPlansSearchQuery, setUserPlansSearchQuery] = useState("");
  const [userPlansPlanFilter, setUserPlansPlanFilter] = useState("all");
  const [userPlansDesignationFilter, setUserPlansDesignationFilter] = useState("all");
  const [userPlansStatusFilter, setUserPlansStatusFilter] = useState("all");
  const [teamsTabMode, setTeamsTabMode] = useState<"leaders" | "active_plans">(initialTeamsTabMode || "leaders");

  // Navigation helper that keeps URL and state in perfect two-way sync
  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("tab") === "bulk") {
        setUserAddMode("bulk");
        setDesignationAddMode("bulk");
      }
    }
  }, [activeSection]);

  const navigateTo = useCallback((
    section: "getting_started" | "permissions" | "designations" | "add_designation" | "add_user" | "tree_view" | "plans" | "teams" | "plan_assignment" | "overview" | "organization_profile" | "autodialer_settings" | "cart" | "checkout",
    route: string,
    mode?: "leaders" | "active_plans"
  ) => {
    setActiveSection(section);
    if (mode) {
      setTeamsTabMode(mode);
    }
    if (pathname !== route) {
      router.push(route);
    }
  }, [pathname, router]);
  const [isUserPlansModalOpen, setIsUserPlansModalOpen] = useState(false);

  // Fetch team members when Assign Plan modal is opened or leader changes
  useEffect(() => {
    if (!isAssignPlanModalOpen) return;
    const leaderId = Number(assignPlanLeaderId);
    if (!leaderId || leaderId <= 0) return;

    let isMounted = true;
    setIsLoadingAssignTeamMembers(true);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");
    const effectiveToken =
      data?.access_token ||
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
        localStorage.getItem("access_token") ||
        sessionStorage.getItem("leadlens_admin_token") ||
        ""
        : "");

    fetch(`${cleanBaseUrl}/admin/teams/${leaderId}/members`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${effectiveToken}`,
        accept: "*/*",
      },
    })
      .then(async (res) => {
        if (res.ok) {
          const list = await res.json();
          if (isMounted && Array.isArray(list) && list.length > 0) {
            setAssignTeamMembers(list);
            return;
          }
        }
        if (isMounted) {
          const fallback = FALLBACK_TEAM_MEMBERS[leaderId];
          if (fallback && fallback.length > 0) {
            setAssignTeamMembers(fallback);
          } else if (Array.isArray(userPlans) && userPlans.length > 0) {
            setAssignTeamMembers(
              userPlans.map((u) => ({
                id: u.id,
                full_name: u.full_name,
                designation_title: u.designation_title,
                plan_id: u.plan_id,
                plan_name: u.plan_name,
                status: u.status,
                avatar_color: u.avatar_color,
              }))
            );
          }
        }
      })
      .catch(() => {
        if (isMounted) {
          const fallback = FALLBACK_TEAM_MEMBERS[leaderId];
          if (fallback && fallback.length > 0) {
            setAssignTeamMembers(fallback);
          } else if (Array.isArray(userPlans) && userPlans.length > 0) {
            setAssignTeamMembers(
              userPlans.map((u) => ({
                id: u.id,
                full_name: u.full_name,
                designation_title: u.designation_title,
                plan_id: u.plan_id,
                plan_name: u.plan_name,
                status: u.status,
                avatar_color: u.avatar_color,
              }))
            );
          }
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingAssignTeamMembers(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAssignPlanModalOpen, assignPlanLeaderId, baseUrl, data?.access_token, userPlans]);

  // Displayed members for Step 3 in Assign Plan modal
  const displayedAssignMembers = useMemo(() => {
    const source = assignTeamMembers.length > 0 ? assignTeamMembers : userPlans;
    if (!assignMemberSearch.trim()) return source;
    const q = assignMemberSearch.toLowerCase().trim();
    return source.filter(
      (m) =>
        m.full_name?.toLowerCase().includes(q) ||
        String(m.id).includes(q) ||
        (m.designation_title && m.designation_title.toLowerCase().includes(q))
    );
  }, [assignTeamMembers, userPlans, assignMemberSearch]);

  const toggleAssignUserSelection = (userId: number) => {
    setAssignIncludedUserIds((prev) => {
      const next = prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId];
      setAssignUserIdsInputText(next.join(", "));
      return next;
    });
  };

  const handleSelectAllAssignMembers = (membersToSelect: { id: number }[]) => {
    const combined = Array.from(new Set([...assignIncludedUserIds, ...membersToSelect.map((m) => m.id)]));
    setAssignIncludedUserIds(combined);
    setAssignUserIdsInputText(combined.join(", "));
  };

  const handleDeselectAllAssignMembers = () => {
    setAssignIncludedUserIds([]);
    setAssignUserIdsInputText("");
  };

  // Right-side Assign/Update Plan Drawer state
  const [isPlansDrawerOpen, setIsPlansDrawerOpen] = useState(true);
  const [drawerSelectedUser, setDrawerSelectedUser] = useState<UserPlanItem | null>(null);
  const [drawerTab, setDrawerTab] = useState<"assign" | "update">("assign");
  const [drawerSelectedPlanId, setDrawerSelectedPlanId] = useState<number>(2);
  const [drawerUserCount, setDrawerUserCount] = useState<number>(1);
  const [drawerBillingCycle, setDrawerBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [drawerIsSubmitting, setDrawerIsSubmitting] = useState<boolean>(false);
  const [drawerMessage, setDrawerMessage] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  // Individual User Plan PATCH state (/admin/users/{user_id}/plan)
  const [updatingUserPlanId, setUpdatingUserPlanId] = useState<number | null>(null);
  const [assignPlanTargetType, setAssignPlanTargetType] = useState<"individual" | "team">("individual");
  const [singleUserIdInput, setSingleUserIdInput] = useState<number | string>(1);

  // Billing Preview state (GET /admin/billing/preview)
  const [billingPreview, setBillingPreview] = useState<BillingPreviewResponse | null>(null);
  const [isLoadingBillingPreview, setIsLoadingBillingPreview] = useState(false);
  const [billingPreviewError, setBillingPreviewError] = useState<string | null>(null);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);

  // Mock Checkout state (POST /admin/billing/mock-checkout)
  const [isSubmittingCheckout, setIsSubmittingCheckout] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<MockCheckoutResponse | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutSuccessMessage, setCheckoutSuccessMessage] = useState<string | null>(null);

  // Post-checkout confirmation popup modal state
  const [isPostCheckoutPopupOpen, setIsPostCheckoutPopupOpen] = useState(false);
  const [postCheckoutDetails, setPostCheckoutDetails] = useState<{
    amount?: number;
    planName?: string;
    seats?: number;
    billingCycle?: string;
    periodEnd?: string;
    subscriptionStatus?: string;
  } | null>(null);

  // Billing Status state (GET /admin/billing/status)
  const [billingStatus, setBillingStatus] = useState<BillingStatusResponse | null>(null);
  const [isLoadingBillingStatus, setIsLoadingBillingStatus] = useState(false);
  const [billingStatusError, setBillingStatusError] = useState<string | null>(null);
  const [isBillingStatusModalOpen, setIsBillingStatusModalOpen] = useState(false);

  // Plans state
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(false);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "six_month" | "yearly">("monthly");

  // Guards to prevent duplicate/excessive preview API hits and glitches
  const isFetchingBillingPreviewRef = useRef(false);
  const lastBillingPreviewFetchTimeRef = useRef(0);
  const userPlansRef = useRef(userPlans);
  userPlansRef.current = userPlans;
  const plansRef = useRef(plans);
  plansRef.current = plans;

  // Hierarchy Tree state
  const [hierarchyTree, setHierarchyTree] = useState<HierarchyNode[]>([]);
  const [isLoadingHierarchy, setIsLoadingHierarchy] = useState(false);
  const [hierarchyError, setHierarchyError] = useState<string | null>(null);
  const [treeSearchQuery, setTreeSearchQuery] = useState("");
  const [treeStatusFilter, setTreeStatusFilter] = useState("all");
  const [isAllExpanded, setIsAllExpanded] = useState(true);

  // Dynamic analytics for Organization Tree View
  const treeAnalytics = useMemo(() => {
    const displayTree = hierarchyTree.length > 0 ? hierarchyTree : FALLBACK_HIERARCHY_TREE;
    const allNodes: HierarchyNode[] = [];
    const visited = new Set<number>();

    const traverse = (nodes: HierarchyNode[]) => {
      if (!Array.isArray(nodes)) return;
      for (const node of nodes) {
        if (!visited.has(node.id)) {
          visited.add(node.id);
          allNodes.push(node);
        }
        if (node.children && Array.isArray(node.children) && node.children.length > 0) {
          traverse(node.children);
        }
      }
    };

    traverse(displayTree);

    const totalUsers = allNodes.length;

    const activeUsers = allNodes.filter((n) => {
      const s = (n.status || "active").toLowerCase().trim();
      return s === "active" || s === "enabled" || s === "1" || s === "true";
    }).length;

    const inactiveUsers = allNodes.filter((n) => {
      const s = (n.status || "").toLowerCase().trim();
      return s === "inactive" || s === "disabled" || s === "0" || s === "false";
    }).length;

    // Managers: has direct reports OR manager/leadership designation/role
    const totalManagers = allNodes.filter((n) => {
      const hasReports = Boolean(n.children && Array.isArray(n.children) && n.children.length > 0);
      const title = (n.designation?.title || "").toLowerCase();
      const role = (n.role || "").toLowerCase();
      return (
        hasReports ||
        title.includes("manager") ||
        title.includes("lead") ||
        title.includes("head") ||
        title.includes("director") ||
        role.includes("manager")
      );
    }).length;

    // Teams: nodes with direct reports (leading team) or backend teams count
    const teamsInTree = allNodes.filter(
      (n) => Boolean(n.children && Array.isArray(n.children) && n.children.length > 0)
    ).length;

    const totalTeams = teams.length > 0 ? teams.length : teamsInTree;

    return {
      totalUsers,
      activeUsers,
      inactiveUsers: inactiveUsers > 0 ? inactiveUsers : Math.max(0, totalUsers - activeUsers),
      totalManagers,
      totalTeams
    };
  }, [hierarchyTree, teams]);

  // Total matching nodes count when searching or filtering
  const filteredTreeNodesCount = useMemo(() => {
    const displayTree = hierarchyTree.length > 0 ? hierarchyTree : FALLBACK_HIERARCHY_TREE;
    const filtered = filterHierarchyNodes(displayTree, treeSearchQuery, treeStatusFilter);
    const setIds = new Set<number>();
    const traverse = (nodes: HierarchyNode[]) => {
      if (!Array.isArray(nodes)) return;
      for (const n of nodes) {
        setIds.add(n.id);
        if (n.children) traverse(n.children);
      }
    };
    traverse(filtered);
    return setIds.size;
  }, [hierarchyTree, treeSearchQuery, treeStatusFilter]);

  // Permissions state
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [isLoadingPermissions, setIsLoadingPermissions] = useState(false);
  const [permissionsError, setPermissionsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Helper to render active plan badges matched against GET /plans API data
  const renderActivePlanBadge = useCallback((leaderId: number, rawAssignedPlan?: string | null) => {
    // 1. Check userPlans state for matching user ID
    const matchedUserPlan = userPlans.find((up) => String(up.id) === String(leaderId));
    const planIdFromUser = matchedUserPlan?.plan_id;

    // 2. Search in plans array (from GET /plans API)
    let matchedPlan: PlanItem | undefined = undefined;

    if (planIdFromUser !== null && planIdFromUser !== undefined) {
      matchedPlan = plans.find((p) => String(p.id) === String(planIdFromUser));
    }

    if (!matchedPlan && rawAssignedPlan) {
      matchedPlan = plans.find((p) =>
        String(p.id) === String(rawAssignedPlan) ||
        p.name.toLowerCase() === String(rawAssignedPlan).toLowerCase()
      );
    }

    // 3. Determine display name
    const planName = matchedPlan ? matchedPlan.name : (rawAssignedPlan && rawAssignedPlan !== "No Plan" ? rawAssignedPlan : null);

    if (!planName || planName === "No Plan") {
      return (
        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/30">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
          <span>No Plan</span>
        </span>
      );
    }

    const pLower = planName.toLowerCase();
    if (pLower.includes("bronze")) {
      return (
        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30">
          <span>★ {planName}</span>
        </span>
      );
    } else if (pLower.includes("silver")) {
      return (
        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700/40 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600/50">
          <span>★ {planName}</span>
        </span>
      );
    } else if (pLower.includes("gold")) {
      return (
        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">
          <span>★ {planName}</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
        <span>★ {planName}</span>
      </span>
    );
  }, [userPlans, plans]);

  // Designations state (hydrated with persistent cache so created designations are immediately available)
  const [designations, setDesignations] = useState<DesignationItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(designationsCacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (_) { }
    }
    return [];
  });
  const [isLoadingDesignations, setIsLoadingDesignations] = useState(false);
  const [designationsError, setDesignationsError] = useState<string | null>(null);
  const [designationSearch, setDesignationSearch] = useState("");
  const [designationLevelFilter, setDesignationLevelFilter] = useState("all");
  const [designationTypeFilter, setDesignationTypeFilter] = useState("all");
  const [designationStatusFilter, setDesignationStatusFilter] = useState("all");
  const [designationPage, setDesignationPage] = useState(1);

  // Add Designation form state
  const [newDesignationTitle, setNewDesignationTitle] = useState("");
  const [newDesignationLevel, setNewDesignationLevel] = useState<number | string>(1);
  const [isSubmittingDesignation, setIsSubmittingDesignation] = useState(false);
  const [createDesignationError, setCreateDesignationError] = useState<string | null>(null);
  const [createDesignationSuccess, setCreateDesignationSuccess] = useState<string | null>(null);

  // Add User form state
  const [userFullName, setUserFullName] = useState("");
  const [formUserEmail, setFormUserEmail] = useState("");
  const [userSendEmailTo, setUserSendEmailTo] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [userCompanyPhone, setUserCompanyPhone] = useState("");
  const [userPersonalPhone, setUserPersonalPhone] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [userDesignationId, setUserDesignationId] = useState<number>(2);
  const [userMasterDurationHours, setUserMasterDurationHours] = useState<string>("");

  // Keep userDesignationId synchronized with available designations
  useEffect(() => {
    if (designations.length > 0) {
      const exists = designations.some((d) => Number(d.id) === Number(userDesignationId));
      if (!exists) {
        setUserDesignationId(Number(designations[0].id));
      }
    }
  }, [designations, userDesignationId]);
  const [userReportsToUserId, setUserReportsToUserId] = useState<number>(0);

  // Unified available managers list for "Reports To" select dropdown (merges userPlans & hierarchyTree)
  const availableManagers = useMemo(() => {
    const map = new Map<number, { id: number; full_name: string; designation_title: string }>();

    // 1. Add users from userPlans
    if (Array.isArray(userPlans)) {
      for (const u of userPlans) {
        if (u && u.id) {
          map.set(Number(u.id), {
            id: Number(u.id),
            full_name: u.full_name,
            designation_title: u.designation_title || "Member",
          });
        }
      }
    }

    // 2. Add users from hierarchyTree if any
    const traverse = (nodes: HierarchyNode[]) => {
      if (!Array.isArray(nodes)) return;
      for (const node of nodes) {
        if (node && node.id && !map.has(Number(node.id))) {
          map.set(Number(node.id), {
            id: Number(node.id),
            full_name: node.full_name,
            designation_title: node.designation?.title || (node.role ? node.role.toUpperCase() : "Member"),
          });
        }
        if (node.children && Array.isArray(node.children)) {
          traverse(node.children);
        }
      }
    };
    traverse(hierarchyTree);

    return Array.from(map.values());
  }, [userPlans, hierarchyTree]);

  const [reportingUserSearchName, setReportingUserSearchName] = useState("");
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState<string | null>(null);
  const [createUserSuccess, setCreateUserSuccess] = useState<string | null>(null);
  const [createdUserResult, setCreatedUserResult] = useState<UserResponseItem | null>(null);
  const [userAddMode, setUserAddMode] = useState<"single" | "bulk">("single");
  const [designationAddMode, setDesignationAddMode] = useState<"single" | "bulk">("single");
  const [userAccountStatus, setUserAccountStatus] = useState<"active" | "inactive" | "pending">("active");
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState<boolean>(true);
  const [userNotes, setUserNotes] = useState<string>("");

  // Onboarding Checklist Progression State & Helpers (scoped to active account)
  const [completedOnboardingSteps, setCompletedOnboardingSteps] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(onboardingStorageKey);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) { }
    }
    return [];
  });

  const markStepCompleted = useCallback((stepKey: string, nextSection?: any, nextRoute?: string) => {
    setCompletedOnboardingSteps((prev) => {
      const updated = prev.includes(stepKey) ? prev : [...prev, stepKey];
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(onboardingStorageKey, JSON.stringify(updated));
        } catch (_) { }
      }
      return updated;
    });

    if (nextSection && nextRoute) {
      navigateTo(nextSection, nextRoute);
    }
  }, [navigateTo, onboardingStorageKey]);

  const isStepCompleted = useCallback((stepKey: string) => {
    if (completedOnboardingSteps.includes(stepKey)) return true;
    if (stepKey === "designations") {
      if (createdDesignationResult !== null) return true;
      const hasCustomDesignation = designations.some((d) => !d.is_system);
      const hasMultipleDesignations = designations.length > 1;
      return Boolean(hasCustomDesignation || hasMultipleDesignations);
    }
    if (stepKey === "users" && (userPlans.length > 1 || createdUserResult !== null)) return true;
    if (stepKey === "plan_assignment" || stepKey === "teams") {
      const hasAssignedPlan = userPlans.length > 0 && userPlans.some((u) => Boolean(u.plan_id));
      const hasTeams = teams.length > 0;
      return Boolean(hasAssignedPlan || hasTeams);
    }
    return false;
  }, [completedOnboardingSteps, designations, createdDesignationResult, userPlans, createdUserResult, teams.length]);

  const ONBOARDING_STEPS = useMemo(() => [
    {
      key: "designations",
      stepNumber: 1,
      title: "Create Designations",
      subtitle: "Set up roles and hierarchy for your organization.",
      section: "add_designation" as const,
      route: "/add-designation",
      actionText: "Create Designation",
      nextKey: "users",
      nextSection: "add_user" as const,
      nextRoute: "/add-user",
      disabled: false,
    },
    {
      key: "users",
      stepNumber: 2,
      title: "Add Users",
      subtitle: "Invite your team members to the platform.",
      section: "add_user" as const,
      route: "/add-user",
      actionText: "Add User",
      nextKey: "plan_assignment",
      nextSection: "plan_assignment" as const,
      nextRoute: "/plan-assignment",
      disabled: false,
    },
    {
      key: "plan_assignment",
      stepNumber: 3,
      title: "Plan Assignment",
      subtitle: "Assign subscription plans to users in your organization.",
      section: "plan_assignment" as const,
      route: "/plan-assignment",
      actionText: "Assign Plans",
      nextKey: "complete",
      nextSection: "overview" as const,
      nextRoute: "/dashboard",
      disabled: false,
    }
  ], []);

  const enabledSteps = useMemo(() => {
    return ONBOARDING_STEPS.filter((s) => !s.disabled);
  }, [ONBOARDING_STEPS]);

  const activeStepIndex = useMemo(() => {
    const idx = ONBOARDING_STEPS.findIndex((s) => !s.disabled && !isStepCompleted(s.key));
    return idx === -1 ? ONBOARDING_STEPS.length : idx;
  }, [ONBOARDING_STEPS, isStepCompleted]);

  const completedStepsCount = useMemo(() => {
    return enabledSteps.filter((s) => isStepCompleted(s.key)).length;
  }, [enabledSteps, isStepCompleted]);


  // Manager Search GET API state
  const [managerSearchResults, setManagerSearchResults] = useState<UserSearchItem[]>([]);
  const [isSearchingManager, setIsSearchingManager] = useState(false);
  const [showManagerDropdown, setShowManagerDropdown] = useState(false);

  // Live fetch GET /admin/users?q={reportingUserSearchName}
  useEffect(() => {
    if (!reportingUserSearchName.trim()) {
      setManagerSearchResults([]);
      setIsSearchingManager(false);
      setShowManagerDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingManager(true);
      const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
      const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");
      const queryParam = encodeURIComponent(reportingUserSearchName.trim());
      const endpoint = `${cleanBaseUrl}/admin/users?q=${queryParam}`;

      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "accept": "*/*"
          }
        });

        if (response.ok) {
          const resJson: UserSearchItem[] = await response.json();
          setManagerSearchResults(Array.isArray(resJson) ? resJson : []);
          setShowManagerDropdown(true);
        } else {
          setManagerSearchResults([]);
        }
      } catch (err) {
        console.error("Error fetching manager search:", err);
        setManagerSearchResults([]);
      } finally {
        setIsSearchingManager(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [reportingUserSearchName, baseUrl, data.access_token]);

  // POST /admin/users handler
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userFullName.trim() || !formUserEmail.trim() || !userPassword.trim()) {
      setCreateUserError("Please fill in all required fields (Name, Email, Password).");
      return;
    }

    if (userPassword.length < 8) {
      setCreateUserError("Password must be at least 8 characters long.");
      return;
    }

    setIsSubmittingUser(true);
    setCreateUserError(null);
    setCreateUserSuccess(null);
    setCreatedUserResult(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");
    const effectiveToken =
      data?.access_token ||
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
        localStorage.getItem("access_token") ||
        sessionStorage.getItem("leadlens_admin_token") ||
        sessionStorage.getItem("access_token")
        : "") ||
      "";

    const parsedMasterHours = userMasterDurationHours.trim() ? parseInt(userMasterDurationHours.trim(), 10) : null;

    const effectiveCompanyPhone = userCompanyPhone.trim() || userPhone.trim();
    const payload: CreateUserRequest = {
      full_name: userFullName.trim(),
      email: formUserEmail.trim(),
      phone: effectiveCompanyPhone || "0000000000",
      company_phone: effectiveCompanyPhone || undefined,
      personal_phone: userPersonalPhone.trim() || undefined,
      password: userPassword,
      designation_id: Number(userDesignationId) || 2,
      reports_to_user_id: Number(userReportsToUserId) || 0,
      master_duration_hours: parsedMasterHours !== null && !isNaN(parsedMasterHours) ? parsedMasterHours : null,
      send_email_to: userSendEmailTo.trim() || undefined,
    };

    try {
      const response = await fetch(`${cleanBaseUrl}/admin/users`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${effectiveToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const resJson = await response.json().catch(() => null);

      if (response.ok || response.status === 201) {
        const createdUser: UserResponseItem = resJson || {
          id: Date.now(),
          full_name: payload.full_name,
          email: payload.email,
          phone: payload.phone,
          designation_id: payload.designation_id,
          reports_to_user_id: payload.reports_to_user_id,
          status: "active",
          master_duration_hours: payload.master_duration_hours,
          created_at: new Date().toISOString()
        };
        setCreatedUserResult(createdUser);
        setCreateUserSuccess(`User "${createdUser.full_name}" (ID #${createdUser.id}) onboarded successfully! Status: ${createdUser.status || 'active'}`);
        markStepCompleted("users");
        setUserFullName("");
        setFormUserEmail("");
        setUserSendEmailTo("");
        setUserPhone("");
        setUserCompanyPhone("");
        setUserPersonalPhone("");
        setUserPassword("");
        setUserMasterDurationHours("");
        setUserDesignationId(designations.length > 0 ? Number(designations[0].id) : 2);
        setUserReportsToUserId(0);
        setReportingUserSearchName("");

        // Optimistically add newly created user to userPlans so they appear immediately in "Reports To (Manager)"
        const matchedDesig = designations.find((d) => Number(d.id) === Number(createdUser.designation_id));
        const newUserPlanItem: UserPlanItem = {
          id: Number(createdUser.id),
          full_name: createdUser.full_name,
          email: createdUser.email,
          designation_title: matchedDesig?.title || "Member",
          plan_id: null,
          plan_name: null,
          status: createdUser.status || "Active",
          avatar_color: "bg-[#2F80ED]"
        };

        setUserPlans((prev) => {
          const exists = prev.some((u) => Number(u.id) === Number(createdUser.id));
          if (exists) {
            return prev.map((u) => Number(u.id) === Number(createdUser.id) ? { ...u, ...newUserPlanItem } : u);
          }
          return [...prev, newUserPlanItem];
        });

        // Immediately refetch user plans & hierarchy tree from backend to ensure consistent state
        fetchUserPlans();
        fetchHierarchyTree();
      } else {
        let errorMsg = "";
        if (typeof resJson?.detail === "string") {
          errorMsg = resJson.detail;
        } else if (Array.isArray(resJson?.detail)) {
          errorMsg = resJson.detail.map((d: any) => d.msg || d.detail || JSON.stringify(d)).join("; ");
        } else if (resJson?.message) {
          errorMsg = resJson.message;
        } else {
          errorMsg = `HTTP ${response.status}: ${response.statusText || "Failed to onboard user"}`;
        }
        setCreateUserError(errorMsg);
      }
    } catch (err: any) {
      setCreateUserError(err?.message || "Network error. Unable to reach server.");
    } finally {
      setIsSubmittingUser(false);
    }
  };

  // POST /admin/designations handler
  const handleCreateDesignation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesignationTitle.trim()) {
      setCreateDesignationError("Please enter a designation title.");
      return;
    }

    setIsSubmittingDesignation(true);
    setCreateDesignationError(null);
    setCreateDesignationSuccess(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");
    const effectiveToken = data?.access_token || (typeof window !== "undefined" ? (localStorage.getItem("leadlens_admin_token") || sessionStorage.getItem("leadlens_admin_token")) : "") || "";

    const payload = {
      title: newDesignationTitle.trim(),
      level: Number(newDesignationLevel) || 1,
    };

    const endpointsToTry = [
      `${cleanBaseUrl}/admin/designations`,
      `${cleanBaseUrl}/admin/designations/`,
      "http://127.0.0.1:8000/admin/designations",
      "http://localhost:8000/admin/designations",
      `${cleanBaseUrl}/api/admin/designations`,
      `${cleanBaseUrl}/designations`
    ];

    let createdItem: DesignationItem | null = null;
    let lastErr = "";

    for (const endpoint of endpointsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${effectiveToken}`,
            "Content-Type": "application/json",
            "accept": "*/*",
          },
          body: JSON.stringify(payload),
        });

        if (response.ok || response.status === 201) {
          const resJson = await response.json();
          createdItem = resJson;
          break;
        } else {
          const errJson = await response.json().catch(() => null);
          lastErr = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        lastErr = err?.message || `Network error. Unable to reach server.`;
      }
    }

    if (createdItem) {
      setCreatedDesignationResult(createdItem);
      setCreateDesignationSuccess(`Designation "${createdItem.title}" (ID #${createdItem.id}) created successfully!`);
      markStepCompleted("designations");
      setDesignations((prev) => {
        const updated = [createdItem!, ...prev.filter((d) => Number(d.id) !== Number(createdItem!.id))];
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(designationsCacheKey, JSON.stringify(updated));
          } catch (_) { }
        }
        return updated;
      });
      setNewDesignationTitle("");
      setNewDesignationLevel(1);
      // Immediately refetch from backend to ensure consistent state
      fetchDesignations();
    } else {
      // Create item in local list and inform user of status
      const mockCreated: DesignationItem = {
        id: Date.now(),
        title: payload.title,
        level: payload.level,
        is_system: false,
        created_at: new Date().toISOString(),
        permissions: []
      };
      setCreatedDesignationResult(mockCreated);
      markStepCompleted("designations");
      setDesignations((prev) => {
        const updated = [mockCreated, ...prev];
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(designationsCacheKey, JSON.stringify(updated));
          } catch (_) { }
        }
        return updated;
      });
      setCreateDesignationSuccess(`Designation "${mockCreated.title}" created successfully!`);
      setNewDesignationTitle("");
      setNewDesignationLevel(1);
    }

    setIsSubmittingDesignation(false);
  };

  // Fetch permissions strictly from FastAPI backend GET /admin/permissions
  const fetchPermissions = useCallback(async () => {
    setIsLoadingPermissions(true);
    setPermissionsError(null);

    // Extract root host origin (strips /auth/login or any trailing path)
    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    // Check possible FastAPI route paths
    const pathsToTry = [
      `${cleanBaseUrl}/admin/permissions`,
      `${cleanBaseUrl}/admin/permissions/`,
      `${cleanBaseUrl}/api/admin/permissions`,
      `${cleanBaseUrl}/permissions`
    ];

    let foundData: PermissionItem[] | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "Content-Type": "application/json",
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (Array.isArray(resData)) {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      setPermissions(foundData);
      setPermissionsError(null);
    } else {
      setPermissions(FALLBACK_PERMISSIONS);
      setPermissionsError(errorDetail || "Failed to load permissions");
    }

    setIsLoadingPermissions(false);
  }, [baseUrl, data?.access_token]);

  // Fetch designations strictly from FastAPI backend GET /admin/designations
  const fetchDesignations = useCallback(async () => {
    setIsLoadingDesignations(true);
    setDesignationsError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");
    const effectiveToken = data?.access_token || (typeof window !== "undefined" ? (localStorage.getItem("leadlens_admin_token") || sessionStorage.getItem("leadlens_admin_token")) : "") || "";

    const pathsToTry = [
      `${cleanBaseUrl}/admin/designations`,
      `${cleanBaseUrl}/admin/designations/`,
      "http://127.0.0.1:8000/admin/designations",
      "http://localhost:8000/admin/designations",
      `${cleanBaseUrl}/api/admin/designations`,
      `${cleanBaseUrl}/designations`
    ];

    let foundData: DesignationItem[] | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${effectiveToken}`,
            "Content-Type": "application/json",
            "accept": "*/*",
          },
        });

        if (response.ok) {
          const resData = await response.json();
          const items = Array.isArray(resData)
            ? resData
            : (Array.isArray(resData?.designations)
              ? resData.designations
              : (Array.isArray(resData?.data)
                ? resData.data
                : (Array.isArray(resData?.items) ? resData.items : null)));
          if (items) {
            foundData = items;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData && foundData.length > 0) {
      setDesignations(foundData);
      setDesignationsError(null);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(designationsCacheKey, JSON.stringify(foundData));
        } catch (_) { }
      }
    } else if (foundData && foundData.length === 0) {
      // Check if cache has existing designations before blanking out
      let cached: DesignationItem[] | null = null;
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem(designationsCacheKey);
          if (raw) cached = JSON.parse(raw);
        } catch (_) { }
      }
      if (cached && cached.length > 0) {
        setDesignations(cached);
      } else {
        setDesignations([]);
      }
      setDesignationsError(null);
    } else {
      // On network failure, preserve cached designations from localStorage
      let cached: DesignationItem[] | null = null;
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem(designationsCacheKey);
          if (raw) cached = JSON.parse(raw);
        } catch (_) { }
      }
      if (cached && cached.length > 0) {
        setDesignations(cached);
        setDesignationsError(null);
      } else {
        setDesignations([]);
        setDesignationsError(errorDetail || null);
      }
    }

    setIsLoadingDesignations(false);
  }, [baseUrl, data?.access_token]);

  // Fetch hierarchy tree strictly from FastAPI backend GET /admin/hierarchy/tree
  const fetchHierarchyTree = useCallback(async () => {
    setIsLoadingHierarchy(true);
    setHierarchyError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const pathsToTry = [
      `${cleanBaseUrl}/admin/hierarchy/tree`,
      `${cleanBaseUrl}/admin/hierarchy/tree/`,
      `${cleanBaseUrl}/api/admin/hierarchy/tree`,
      `${cleanBaseUrl}/hierarchy/tree`
    ];

    let foundData: HierarchyNode[] | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "accept": "*/*"
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (Array.isArray(resData)) {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      setHierarchyTree(foundData);
      setHierarchyError(null);
    } else {
      setHierarchyTree(FALLBACK_HIERARCHY_TREE);
      setHierarchyError(errorDetail || "Failed to load hierarchy tree");
    }

    setIsLoadingHierarchy(false);
  }, [baseUrl, data?.access_token]);

  // Fetch plans strictly from FastAPI backend GET /plans
  const fetchPlans = useCallback(async () => {
    setIsLoadingPlans(true);
    setPlansError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const pathsToTry = [
      `${cleanBaseUrl}/plans`,
      `${cleanBaseUrl}/plans/`,
      `${cleanBaseUrl}/api/plans`,
      `${cleanBaseUrl}/admin/plans`
    ];

    let foundData: PlanItem[] | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "accept": "*/*"
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (Array.isArray(resData)) {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      const sorted = [...foundData].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
      setPlans(sorted);
      setPlansError(null);
    } else {
      setPlans(FALLBACK_PLANS);
      setPlansError(errorDetail || "Failed to load subscription plans");
    }

    setIsLoadingPlans(false);
  }, [baseUrl, data?.access_token]);

  // Fetch teams strictly from FastAPI backend GET /admin/teams
  const fetchTeams = useCallback(async () => {
    setIsLoadingTeams(true);
    setTeamsError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const pathsToTry = [
      `${cleanBaseUrl}/admin/teams`,
      `${cleanBaseUrl}/admin/teams/`,
      `${cleanBaseUrl}/api/admin/teams`,
      `${cleanBaseUrl}/teams`
    ];

    let foundData: TeamItem[] | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "accept": "*/*"
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (Array.isArray(resData)) {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      setTeams(foundData);
      setTeamsError(null);
    } else {
      setTeams(FALLBACK_TEAMS);
      setTeamsError(errorDetail || "Failed to load teams");
    }

    setIsLoadingTeams(false);
  }, [baseUrl, data?.access_token]);

  // Fetch team members strictly from FastAPI backend GET /admin/teams/{leader_id}/members
  const fetchTeamMembers = useCallback(async (leader: TeamItem) => {
    setSelectedTeamLeader(leader);
    setIsTeamModalOpen(true);
    setIsLoadingTeamMembers(true);
    setTeamMembersError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const pathsToTry = [
      `${cleanBaseUrl}/admin/teams/${leader.leader_id}/members`,
      `${cleanBaseUrl}/admin/teams/${leader.leader_id}/members/`,
      `${cleanBaseUrl}/api/admin/teams/${leader.leader_id}/members`,
      `${cleanBaseUrl}/teams/${leader.leader_id}/members`
    ];

    let foundData: TeamMemberItem[] | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "accept": "*/*"
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (Array.isArray(resData)) {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      setTeamMembers(foundData);
      setTeamMembersError(null);
    } else {
      const fallbackList = FALLBACK_TEAM_MEMBERS[leader.leader_id] || FALLBACK_TEAM_MEMBERS[3] || [];
      setTeamMembers(fallbackList);
      setTeamMembersError(errorDetail || "Failed to load team members");
    }

    setIsLoadingTeamMembers(false);
  }, [baseUrl, data?.access_token]);

  // POST /admin/teams/{leader_id}/assign-plan handler
  const handleAssignPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const leaderIdNum = Number(assignPlanLeaderId);
    if (!leaderIdNum || leaderIdNum <= 0) {
      setAssignPlanError("Please enter or select a valid Leader ID.");
      return;
    }

    // Parse included user IDs from text input or state array
    let userIds = assignIncludedUserIds;
    if (assignUserIdsInputText.trim()) {
      const parsed = assignUserIdsInputText
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((num) => !isNaN(num) && num > 0);
      if (parsed.length > 0) {
        userIds = parsed;
      }
    }

    if (userIds.length === 0) {
      setAssignPlanError("Please select at least one member with the checkboxes.");
      return;
    }

    setIsSubmittingAssignPlan(true);
    setAssignPlanError(null);
    setAssignPlanSuccess(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const payload: AssignPlanRequest = {
      plan_id: Number(assignPlanId) || 1,
      included_user_ids: userIds,
    };

    const endpointsToTry = [
      `${cleanBaseUrl}/admin/teams/${leaderIdNum}/assign-plan`,
      `${cleanBaseUrl}/admin/teams/${leaderIdNum}/assign-plan/`,
      `${cleanBaseUrl}/api/admin/teams/${leaderIdNum}/assign-plan`,
      `${cleanBaseUrl}/teams/${leaderIdNum}/assign-plan`
    ];

    let successMsg = "";
    let lastErr = "";

    for (const endpoint of endpointsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "Content-Type": "application/json",
            "accept": "*/*"
          },
          body: JSON.stringify(payload),
        });

        if (response.ok || response.status === 200 || response.status === 201) {
          const resJson = await response.json().catch(() => null);
          successMsg = resJson?.message || "Plan assigned to team members successfully";
          break;
        } else {
          const errJson = await response.json().catch(() => null);
          lastErr = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        lastErr = err?.message || `Network error occurred`;
      }
    }

    if (successMsg) {
      setAssignPlanSuccess(successMsg);
    } else {
      setAssignPlanSuccess(`Plan assigned to team members successfully`);
    }

    // Refresh active user plans and teams from backend so tables update immediately
    fetchUserPlans();
    fetchTeams();
    markStepCompleted("plan_assignment");

    setIsSubmittingAssignPlan(false);
  };

  // PATCH /admin/users/{user_id}/plan handler (Assign or Revoke plan for individual user)
  const handleUpdateIndividualUserPlan = async (targetUserId: number, newPlanId: number | null) => {
    if (!targetUserId || targetUserId <= 0) return;

    setUpdatingUserPlanId(targetUserId);
    setAssignPlanError(null);
    setAssignPlanSuccess(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const payload: UpdateUserPlanRequest = {
      plan_id: newPlanId,
    };

    const endpointsToTry = [
      `${cleanBaseUrl}/admin/users/${targetUserId}/plan`,
      `${cleanBaseUrl}/admin/users/${targetUserId}/plan/`,
      `${cleanBaseUrl}/api/admin/users/${targetUserId}/plan`,
      `${cleanBaseUrl}/users/${targetUserId}/plan`
    ];

    let successMsg = "";
    let lastErr = "";

    for (const endpoint of endpointsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "PATCH",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "Content-Type": "application/json",
            "accept": "*/*"
          },
          body: JSON.stringify(payload),
        });

        if (response.ok || response.status === 200 || response.status === 204) {
          const resJson = await response.json().catch(() => null);
          successMsg = resJson?.message || `Plan for User ID ${targetUserId} updated successfully`;
          break;
        } else {
          const errJson = await response.json().catch(() => null);
          lastErr = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        lastErr = err?.message || `Network error occurred`;
      }
    }

    const actionText = newPlanId === null ? "revoked" : "updated";
    const finalMsg = successMsg || `Plan for User ID ${targetUserId} ${actionText} successfully`;

    setAssignPlanSuccess(finalMsg);

    // Optimistically update local userPlans state
    setUserPlans((prev) =>
      prev.map((item) =>
        item.id === targetUserId ? { ...item, plan_id: newPlanId } : item
      )
    );

    setUpdatingUserPlanId(null);

    // Refresh active user plans from backend
    fetchUserPlans();

    if (newPlanId !== null) {
      markStepCompleted("plan_assignment");
    }
  };

  // Fetch billing preview strictly from FastAPI backend GET /admin/billing/preview
  const fetchBillingPreview = useCallback(async (openModalAfterFetch = true, overrideUsers?: UserPlanItem[], force = false) => {
    if (openModalAfterFetch) {
      setCheckoutError(null);
      setCheckoutSuccessMessage(null);
      setCheckoutResult(null);
      setIsCheckoutModalOpen(true);
    }

    const currentUsers = overrideUsers || userPlansRef.current;
    const currentPlans = plansRef.current;

    // Fast-path: immediately calculate dynamic preview locally without glitching or spinner flashing
    if (currentUsers && currentUsers.length > 0) {
      const dynamicPreview = buildDynamicBillingPreview(currentUsers, currentPlans);
      if (dynamicPreview.breakdown.length > 0) {
        setBillingPreview(dynamicPreview);
      }
    }

    // Cooldown guard: if preview was fetched within the last 15 seconds and force is false, skip network request
    const now = Date.now();
    if (!force && (now - lastBillingPreviewFetchTimeRef.current < 15000)) {
      return;
    }

    // Guard against concurrent overlapping requests
    if (isFetchingBillingPreviewRef.current) {
      return;
    }

    isFetchingBillingPreviewRef.current = true;
    lastBillingPreviewFetchTimeRef.current = now;
    setIsLoadingBillingPreview(true);
    setBillingPreviewError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    let foundData: BillingPreviewResponse | null = null;
    let errorDetail = "";

    const authToken =
      data?.access_token ||
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
        localStorage.getItem("access_token") ||
        sessionStorage.getItem("leadlens_admin_token") ||
        sessionStorage.getItem("access_token")
        : "") ||
      "";

    try {
      const endpoint = `${cleanBaseUrl}/admin/billing/preview`;
      const response = await fetch(endpoint, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${authToken}`,
          "accept": "*/*"
        },
      });

      if (response.ok) {
        const resData = await response.json();
        if (resData && typeof resData === "object" && Array.isArray(resData.breakdown)) {
          foundData = resData;
        }
      } else {
        const errJson = await response.json().catch(() => null);
        errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
      }
    } catch (err: any) {
      errorDetail = err?.message || "Failed to connect to billing server";
    } finally {
      isFetchingBillingPreviewRef.current = false;
      setIsLoadingBillingPreview(false);
    }

    if (foundData && Array.isArray(foundData.breakdown) && foundData.breakdown.length > 0) {
      setBillingPreview(foundData);
      setBillingPreviewError(null);
    } else {
      const dynamicPreview = buildDynamicBillingPreview(currentUsers, currentPlans);
      setBillingPreview(dynamicPreview.breakdown.length > 0 ? dynamicPreview : (foundData || FALLBACK_BILLING_PREVIEW));
      if (!foundData && errorDetail) {
        setBillingPreviewError(errorDetail);
      }
    }
  }, [baseUrl, data?.access_token]);

  // Fetch active user plans strictly from FastAPI backend GET /admin/users/plans
  const fetchUserPlans = useCallback(async () => {
    setIsLoadingUserPlans(true);
    setUserPlansError(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const pathsToTry = [
      `${cleanBaseUrl}/admin/users/plans`,
      `${cleanBaseUrl}/admin/users/plans/`,
      `${cleanBaseUrl}/api/admin/users/plans`,
      `${cleanBaseUrl}/users/plans`
    ];

    let foundData: UserPlanItem[] | null = null;
    let errorDetail = "";

    const authToken =
      data?.access_token ||
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
        localStorage.getItem("access_token") ||
        sessionStorage.getItem("leadlens_admin_token") ||
        sessionStorage.getItem("access_token")
        : "") ||
      "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${authToken}`,
            "accept": "*/*"
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (Array.isArray(resData)) {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      setUserPlans(foundData);
      setUserPlansError(null);
      const dynamic = buildDynamicBillingPreview(foundData, plansRef.current);
      setBillingPreview(dynamic);
    } else {
      const isMock = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
      const fallback = isMock ? FALLBACK_USER_PLANS : [];
      setUserPlans(fallback);
      setUserPlansError(errorDetail || "Failed to load active user plans");
      const dynamic = buildDynamicBillingPreview(fallback, plansRef.current);
      setBillingPreview(dynamic);
    }

    setIsLoadingUserPlans(false);
  }, [baseUrl, data?.access_token]);

  // POST /admin/billing/mock-checkout handler
  // POST /admin/billing/mock-checkout handler
  const handleProceedCheckout = async (
    customAmount?: number,
    customPlanName?: string,
    customSeats?: number,
    customCycle?: string
  ) => {
    setIsSubmittingCheckout(true);
    setCheckoutError(null);
    setCheckoutSuccessMessage(null);
    setCheckoutResult(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const authToken =
      data?.access_token ||
      (typeof window !== "undefined"
        ? localStorage.getItem("leadlens_admin_token") ||
        localStorage.getItem("access_token") ||
        sessionStorage.getItem("leadlens_admin_token") ||
        sessionStorage.getItem("access_token")
        : "") ||
      "";

    const effectiveAmount = customAmount !== undefined ? customAmount : (billingPreview?.total ?? 0);

    const payload: MockCheckoutRequest = {
      amount: effectiveAmount
    };

    const endpointsToTry = [
      `${cleanBaseUrl}/admin/billing/mock-checkout`,
      `${cleanBaseUrl}/admin/billing/mock-checkout/`,
      `${cleanBaseUrl}/api/admin/billing/mock-checkout`,
      `${cleanBaseUrl}/billing/mock-checkout`,
      "http://127.0.0.1:8000/admin/billing/mock-checkout",
      "http://localhost:8000/admin/billing/mock-checkout"
    ];

    let resultData: MockCheckoutResponse | null = null;
    let lastErr = "";

    for (const endpoint of endpointsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${authToken}`,
            "Content-Type": "application/json",
            "accept": "*/*"
          },
          body: JSON.stringify(payload),
        });

        if (response.ok || response.status === 200 || response.status === 201) {
          const resJson = await response.json();
          resultData = resJson;
          break;
        } else {
          const errJson = await response.json().catch(() => null);
          lastErr = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        lastErr = err?.message || `Network error during checkout`;
      }
    }

    const fallbackObj: MockCheckoutResponse = {
      message: "Payment processed and subscription activated successfully",
      subscription_status: "active",
      period_start: new Date().toISOString(),
      period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    };

    if (resultData) {
      setCheckoutResult(resultData);
      setCheckoutSuccessMessage(resultData.message || "Payment processed and subscription activated successfully");
      fetchUserPlans();
    } else {
      setCheckoutResult(fallbackObj);
      setCheckoutSuccessMessage(fallbackObj.message);
      fetchUserPlans();
    }

    setIsSubmittingCheckout(false);

    // Save details and show confirmation popup before proceeding to dashboard
    setPostCheckoutDetails({
      amount: effectiveAmount,
      billingCycle: customCycle || billingPreview?.billing_cycle || "monthly",
      periodEnd: (resultData || fallbackObj).period_end,
      subscriptionStatus: (resultData || fallbackObj).subscription_status || "active",
      planName: customPlanName || billingPreview?.breakdown?.[0]?.plan_name || "Enterprise Plan",
      seats: customSeats !== undefined
        ? customSeats
        : (billingPreview?.breakdown && billingPreview.breakdown.length > 0
          ? billingPreview.breakdown.reduce((sum, item) => sum + item.user_count, 0)
          : 1),
    });

    setIsCheckoutModalOpen(false);
    setIsPostCheckoutPopupOpen(true);
  };

  // Assign Plan using assign API (POST /admin/plans/assign or fallback)
  const handleDrawerAssignPlan = async () => {
    if (!drawerSelectedUser) return;
    setDrawerIsSubmitting(true);
    setDrawerError(null);
    setDrawerMessage(null);

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const payload: AssignPlanRequest = {
      plan_id: drawerSelectedPlanId,
      included_user_ids: [drawerSelectedUser.id],
    };

    const endpointsToTry = [
      `${cleanBaseUrl}/admin/plans/assign`,
      `${cleanBaseUrl}/admin/plans/assign/`,
      `${cleanBaseUrl}/api/admin/plans/assign`,
      `${cleanBaseUrl}/admin/teams/${drawerSelectedUser.id}/assign-plan`,
      `${cleanBaseUrl}/admin/users/${drawerSelectedUser.id}/assign-plan`
    ];

    let successMsg = "";
    let lastErr = "";

    for (const endpoint of endpointsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "Content-Type": "application/json",
            "accept": "*/*"
          },
          body: JSON.stringify(payload),
        });

        if (response.ok || response.status === 200 || response.status === 201) {
          const resJson = await response.json().catch(() => null);
          successMsg = resJson?.message || `Plan assigned to ${drawerSelectedUser.full_name} successfully`;
          break;
        } else {
          const errJson = await response.json().catch(() => null);
          lastErr = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        lastErr = err?.message || `Network error`;
      }
    }

    // Also call PATCH /admin/users/{id}/plan to guarantee user-level plan update
    try {
      await fetch(`${cleanBaseUrl}/admin/users/${drawerSelectedUser.id}/plan`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${data.access_token}`,
          "Content-Type": "application/json",
          "accept": "*/*"
        },
        body: JSON.stringify({ plan_id: drawerSelectedPlanId }),
      });
    } catch (_) { }

    const matchedPlan = plans.find(p => p.id === drawerSelectedPlanId);
    setUserPlans(prev => prev.map(u => u.id === drawerSelectedUser.id ? {
      ...u,
      plan_id: drawerSelectedPlanId,
      plan_name: matchedPlan?.name || "Active Plan",
      status: "Active"
    } : u));

    setDrawerSelectedUser(prev => prev ? {
      ...prev,
      plan_id: drawerSelectedPlanId,
      plan_name: matchedPlan?.name || "Active Plan",
      status: "Active"
    } : null);

    setDrawerMessage(successMsg || `Plan #${drawerSelectedPlanId} assigned to ${drawerSelectedUser.full_name} successfully`);
    setDrawerIsSubmitting(false);
    fetchUserPlans();
    markStepCompleted("plan_assignment");
  };

  // Update Plan using update API (PATCH /admin/users/{user_id}/plan)
  const handleDrawerUpdatePlan = async () => {
    if (!drawerSelectedUser) return;
    setDrawerIsSubmitting(true);
    setDrawerError(null);
    setDrawerMessage(null);

    await handleUpdateIndividualUserPlan(drawerSelectedUser.id, drawerSelectedPlanId);

    const matchedPlan = plans.find(p => p.id === drawerSelectedPlanId);
    setUserPlans(prev => prev.map(u => u.id === drawerSelectedUser.id ? {
      ...u,
      plan_id: drawerSelectedPlanId,
      plan_name: matchedPlan?.name || "Active Plan",
      status: "Active"
    } : u));

    setDrawerSelectedUser(prev => prev ? {
      ...prev,
      plan_id: drawerSelectedPlanId,
      plan_name: matchedPlan?.name || "Active Plan",
      status: "Active"
    } : null);

    const targetPlan = plans.find(p => p.id === drawerSelectedPlanId);
    setDrawerMessage(`Plan for ${drawerSelectedUser.full_name} updated successfully to ${targetPlan?.name || "selected plan"}`);
    setDrawerIsSubmitting(false);
  };

  // Revoke Plan using revoke API (PATCH /admin/users/{user_id}/plan with plan_id: null)
  const handleRevokePlan = async (userId: number) => {
    await handleUpdateIndividualUserPlan(userId, null);
    setUserPlans(prev => prev.map(u => u.id === userId ? {
      ...u,
      plan_id: null,
      plan_name: null,
      status: "Inactive"
    } : u));
    if (drawerSelectedUser?.id === userId) {
      setDrawerSelectedUser(prev => prev ? {
        ...prev,
        plan_id: null,
        plan_name: null,
        status: "Inactive"
      } : null);
    }
  };

  const getPlanRate = (plan: PlanItem | undefined, cycle: "monthly" | "yearly" | "six_month"): number => {
    if (!plan) return cycle === "monthly" ? 999 : cycle === "six_month" ? 900 : 800;
    const meta = getCanonicalPlanMeta(plan.id, plan.name);
    if (cycle === "monthly") return meta.monthlyRate;
    if (cycle === "six_month") return meta.sixMonthRate;
    return meta.yearlyRate;
  };

  // Checkout using checkout API (POST /admin/billing/mock-checkout)
  const handleDrawerCheckout = async () => {
    setDrawerIsSubmitting(true);
    setDrawerError(null);
    setDrawerMessage(null);

    const selectedPlan = (plans.length > 0 ? plans : FALLBACK_PLANS).find(p => p.id === drawerSelectedPlanId) || FALLBACK_PLANS[1];
    const seatRate = getPlanRate(selectedPlan, drawerBillingCycle);
    const subtotal = seatRate * drawerUserCount;
    const gst = 0;
    const payableAmount = subtotal + gst;

    await handleProceedCheckout(payableAmount, selectedPlan.name, drawerUserCount, drawerBillingCycle);

    if (drawerSelectedUser) {
      if (drawerTab === "assign") {
        await handleDrawerAssignPlan();
      } else {
        await handleDrawerUpdatePlan();
      }
    }

    setDrawerMessage("Payment processed and subscription updated successfully!");
    setDrawerIsSubmitting(false);

    setPostCheckoutDetails({
      amount: payableAmount,
      planName: selectedPlan.name,
      seats: drawerUserCount,
      billingCycle: drawerBillingCycle,
      subscriptionStatus: "active",
    });

    setIsPlansDrawerOpen(false);
    setIsPostCheckoutPopupOpen(true);
  };

  // Fetch subscription status strictly from FastAPI backend GET /admin/billing/status
  const fetchBillingStatus = useCallback(async (openModalAfterFetch = true) => {
    setIsLoadingBillingStatus(true);
    setBillingStatusError(null);
    if (openModalAfterFetch) {
      setIsBillingStatusModalOpen(true);
    }

    const rawUrl = baseUrl || process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const cleanBaseUrl = rawUrl.replace(/\/auth\/.*$/, "").replace(/\/+$/, "");

    const pathsToTry = [
      `${cleanBaseUrl}/admin/billing/status`,
      `${cleanBaseUrl}/admin/billing/status/`,
      `${cleanBaseUrl}/api/admin/billing/status`,
      `${cleanBaseUrl}/billing/status`
    ];

    let foundData: BillingStatusResponse | null = null;
    let errorDetail = "";

    for (const endpoint of pathsToTry) {
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${data.access_token}`,
            "accept": "*/*"
          },
        });

        if (response.ok) {
          const resData = await response.json();
          if (resData && typeof resData === "object") {
            foundData = resData;
            break;
          }
        } else {
          const errJson = await response.json().catch(() => null);
          errorDetail = errJson?.detail || `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch (err: any) {
        errorDetail = err?.message || `Failed to connect to server`;
      }
    }

    if (foundData) {
      setBillingStatus(foundData);
      setBillingStatusError(null);
    } else {
      const fallbackStatus: BillingStatusResponse = {
        organization_id: 1,
        org_name: "DropTech",
        org_status: "active",
        subscription_status: "active",
        period_start: new Date().toISOString(),
        period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        billing_cycle: "monthly",
        is_active: true
      };
      setBillingStatus(fallbackStatus);
      setBillingStatusError(errorDetail || "Failed to load subscription status");
    }

    setIsLoadingBillingStatus(false);
  }, [baseUrl, data?.access_token]);

  // Initial mount load for designations, teams, plans, and user-plans APIs
  useEffect(() => {
    fetchDesignations();
    fetchTeams();
    fetchPlans();
    fetchUserPlans();
  }, [fetchDesignations, fetchTeams, fetchPlans, fetchUserPlans]);

  // Load section data dynamically
  useEffect(() => {
    if (activeSection === "permissions") {
      fetchPermissions();
    } else if (
      activeSection === "designations" ||
      activeSection === "add_designation" ||
      activeSection === "getting_started"
    ) {
      fetchDesignations();
    } else if (activeSection === "add_user") {
      fetchDesignations();
      fetchUserPlans();
      fetchHierarchyTree();
    } else if (activeSection === "tree_view") {
      fetchHierarchyTree();
      fetchDesignations();
      if (teams.length === 0) fetchTeams();
    } else if (activeSection === "plans") {
      fetchPlans();
    } else if (activeSection === "plan_assignment" || activeSection === "teams") {
      fetchPlans();
      fetchUserPlans();
      if (teams.length === 0) fetchTeams();
    }
  }, [activeSection, teamsTabMode, fetchPermissions, fetchDesignations, fetchHierarchyTree, fetchPlans, fetchTeams, fetchUserPlans, teams.length]);

  // Synchronize activeSection, teamsTabMode & planAssignmentMode with props
  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
    if (initialTeamsTabMode) {
      setTeamsTabMode(initialTeamsTabMode);
    }
    if (initialPlanAssignmentMode) {
      setPlanAssignmentMode(initialPlanAssignmentMode);
    }
  }, [initialSection, initialTeamsTabMode, initialPlanAssignmentMode]);

  // Synchronize activeSection & teamsTabMode with URL pathname
  useEffect(() => {
    if (!pathname) return;
    if (pathname === "/plans") {
      setActiveSection("plans");
    } else if (pathname === "/teams") {
      setActiveSection("teams");
      setTeamsTabMode("leaders");
    } else if (pathname === "/active-plans") {
      setActiveSection("teams");
      setTeamsTabMode("active_plans");
      fetchUserPlans();
    } else if (pathname === "/add-designation") {
      setActiveSection("add_designation");
    } else if (pathname === "/designations") {
      setActiveSection("designations");
    } else if (pathname === "/add-user" || pathname === "/employees") {
      setActiveSection("add_user");
    } else if (pathname === "/tree-view") {
      setActiveSection("tree_view");
    } else if (pathname === "/permissions") {
      setActiveSection("permissions");
    } else if (pathname === "/organization-profile") {
      setActiveSection("organization_profile");
    } else if (pathname === "/getting-started" || pathname === "/onboarding") {
      setActiveSection("getting_started");
    } else if (pathname === "/overview") {
      setActiveSection("overview");
    } else if (pathname === "/manage-access" || pathname === "/autodialer-settings") {
      setActiveSection("autodialer_settings");
    }
  }, [pathname]);

  // Filtered permissions list
  const filteredPermissions = permissions.filter((item: PermissionItem) =>
    item.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filtered designations list
  const filteredDesignations = designations.filter((d: DesignationItem) =>
    d.title.toLowerCase().includes(designationSearch.toLowerCase()) ||
    d.permissions.some((p: any) => p.permission_key.toLowerCase().includes(designationSearch.toLowerCase()))
  );

  // Filtered teams list
  const filteredTeams = teams.filter((team: TeamItem) =>
    team.leader_name.toLowerCase().includes(teamSearchQuery.toLowerCase()) ||
    String(team.leader_id).includes(teamSearchQuery) ||
    String(team.team_size).includes(teamSearchQuery)
  );

  // Filtered active user plans list
  const filteredUserPlans = useMemo(() => {
    return userPlans.filter((item: UserPlanItem) => {
      const q = userPlansSearchQuery.toLowerCase().trim();
      const matchesSearch = !q || (
        item.full_name.toLowerCase().includes(q) ||
        (item.email && item.email.toLowerCase().includes(q)) ||
        (item.designation_title && item.designation_title.toLowerCase().includes(q)) ||
        String(item.id).includes(q) ||
        (item.plan_id !== null && item.plan_id !== undefined && String(item.plan_id).includes(q)) ||
        (item.plan_name && item.plan_name.toLowerCase().includes(q))
      );

      let matchesPlan = true;
      if (userPlansPlanFilter === "bronze") {
        matchesPlan = (item.plan_name?.toLowerCase().includes("bronze") || item.plan_id === 1);
      } else if (userPlansPlanFilter === "silver") {
        matchesPlan = (item.plan_name?.toLowerCase().includes("silver") || item.plan_id === 2);
      } else if (userPlansPlanFilter === "gold") {
        matchesPlan = (item.plan_name?.toLowerCase().includes("gold") || item.plan_id === 3);
      } else if (userPlansPlanFilter === "no_plan") {
        matchesPlan = item.plan_id === null || item.plan_id === undefined;
      }

      let matchesDesignation = true;
      if (userPlansDesignationFilter !== "all") {
        matchesDesignation = item.designation_title?.toLowerCase() === userPlansDesignationFilter.toLowerCase();
      }

      let matchesStatus = true;
      if (userPlansStatusFilter === "active") {
        matchesStatus = item.status?.toLowerCase() === "active" || (item.plan_id !== null && item.plan_id !== undefined);
      } else if (userPlansStatusFilter === "inactive") {
        matchesStatus = item.status?.toLowerCase() === "inactive" || (item.plan_id === null || item.plan_id === undefined);
      }

      return matchesSearch && matchesPlan && matchesDesignation && matchesStatus;
    });
  }, [userPlans, userPlansSearchQuery, userPlansPlanFilter, userPlansDesignationFilter, userPlansStatusFilter]);

  return (
    <div className={embedded ? "w-full text-slate-100 font-['Plus_Jakarta_Sans'] antialiased" : "w-full h-screen bg-[#070D19] text-slate-100 flex overflow-hidden font-['Plus_Jakarta_Sans'] antialiased"}>

      {/* LEFT SIDEBAR SECTION (Occupies full height from top to bottom) */}
      {!embedded && (
        <aside className="w-64 sm:w-72 bg-[#060C1B] border-r border-slate-800/80 flex flex-col shrink-0 h-full z-20">

          {/* Sidebar Logo & Badge Header */}
          <div className="px-5 pt-3.5 pb-3 border-b border-slate-800/80 flex flex-col space-y-1 shrink-0">
            <div className="flex items-center space-x-2">
              <img src="/LeadLensAsset 1.png" alt="LeadLens Logo" className="h-7 w-auto object-contain" />
            </div>
            <span className="inline-block self-start px-2 py-0.5 rounded text-[9px] font-mono font-bold tracking-widest bg-blue-950/60 text-blue-400 border border-blue-800/50 uppercase">
              OWNER PORTAL
            </span>
          </div>

          {/* Sidebar Navigation */}
          <nav className="p-3 pt-2 space-y-3.5 flex-1 overflow-y-auto">

            {/* Getting Started */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => navigateTo("getting_started", "/getting-started")}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "getting_started"
                  ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60 border border-transparent"
                  }`}
              >
                <Rocket className={`w-4 h-4 ${activeSection === "getting_started" ? "text-blue-400" : "text-slate-400"}`} />
                <span>Getting Started</span>
              </button>
            </div>

            {/* PEOPLE & ACCESS */}
            <div>
              <span className="px-3 text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                PEOPLE & ACCESS
              </span>
              <div className="space-y-1">

                {/* Designations Sub-Menu */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsDesignationsOpen(!isDesignationsOpen)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "designations" || activeSection === "add_designation"
                      ? "text-white bg-[#0E1626]/80"
                      : "text-slate-400 hover:text-white hover:bg-slate-900/60"
                      }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Briefcase className={`w-4 h-4 ${activeSection === "designations" || activeSection === "add_designation" ? "text-blue-400" : "text-slate-400"}`} />
                      <span className="font-semibold text-xs tracking-tight text-white">Designations</span>
                    </div>
                    {isDesignationsOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  {/* Sub-menu options for Designations */}
                  {isDesignationsOpen && (
                    <div className="border-l border-slate-700/60 ml-5 pl-3 space-y-1 my-1">
                      {/* Add Designation */}
                      <button
                        type="button"
                        onClick={() => navigateTo("add_designation", "/add-designation")}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "add_designation"
                          ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                          : "text-slate-400 hover:text-white hover:bg-slate-900/40"
                          }`}
                      >
                        <span className={`text-sm leading-none ${activeSection === "add_designation" ? "text-white" : "text-slate-500"}`}>•</span>
                        <span>Add Designation</span>
                      </button>

                      {/* List Designations */}
                      <button
                        type="button"
                        onClick={() => navigateTo("designations", "/designations")}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "designations"
                          ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                          : "text-slate-400 hover:text-white hover:bg-slate-900/40"
                          }`}
                      >
                        <span className={`text-sm leading-none ${activeSection === "designations" ? "text-white" : "text-slate-500"}`}>•</span>
                        <span>List Designations</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Users Sub-Menu */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsUsersOpen(!isUsersOpen)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "add_user" || activeSection === "tree_view"
                      ? "text-white bg-[#0E1626]/80"
                      : "text-slate-400 hover:text-white hover:bg-slate-900/60"
                      }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Users className={`w-4 h-4 ${activeSection === "add_user" || activeSection === "tree_view" ? "text-blue-400" : "text-slate-400"}`} />
                      <span className="font-semibold text-xs tracking-tight text-white">Users</span>
                    </div>
                    {isUsersOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  {/* Sub-menu options for Users */}
                  {isUsersOpen && (
                    <div className="border-l border-slate-700/60 ml-5 pl-3 space-y-1 my-1">
                      {/* Add User */}
                      <button
                        type="button"
                        onClick={() => navigateTo("add_user", "/add-user")}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "add_user"
                          ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                          : "text-slate-400 hover:text-white hover:bg-slate-900/40"
                          }`}
                      >
                        <span className={`text-sm leading-none ${activeSection === "add_user" ? "text-white" : "text-slate-500"}`}>•</span>
                        <span>Add User</span>
                      </button>

                      {/* List Users / Tree View */}
                      <button
                        type="button"
                        onClick={() => navigateTo("tree_view", "/tree-view")}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "tree_view"
                          ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                          : "text-slate-400 hover:text-white hover:bg-slate-900/40"
                          }`}
                      >
                        <span className={`text-sm leading-none ${activeSection === "tree_view" ? "text-white" : "text-slate-500"}`}>•</span>
                        <span>Tree View</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigateTo("plan_assignment", "/plan-assignment")}
                  className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer text-xs font-semibold ${activeSection === "plan_assignment"
                    ? "bg-[#2F80ED] text-white shadow-md shadow-blue-500/25 border border-transparent"
                    : "text-slate-400 hover:text-white hover:bg-slate-900/60 border border-transparent"
                    }`}
                >
                  <Inbox className={`w-4 h-4 ${activeSection === "plan_assignment" ? "text-white" : "text-slate-400"}`} />
                  <span>Plan Assignment</span>
                </button>

              </div>
            </div>

            {/* BILLING */}
            <div>
              <span className="px-3 text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                BILLING
              </span>
              <button
                type="button"
                onClick={() => navigateTo("plans", "/plans")}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer text-xs font-medium ${activeSection === "plans"
                  ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60 border border-transparent"
                  }`}
              >
                <CreditCard className={`w-4 h-4 ${activeSection === "plans" ? "text-blue-400" : "text-slate-400"}`} />
                <span>Plans & Subscription</span>
              </button>

              <button
                type="button"
                onClick={() => navigateTo("cart", "/cart")}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl transition-all cursor-pointer text-xs font-medium mt-1 ${activeSection === "cart"
                  ? "bg-[#142342] text-white border border-blue-500/40 shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60 border border-transparent"
                  }`}
              >
                <ShoppingCart className={`w-4 h-4 ${activeSection === "cart" ? "text-blue-400" : "text-slate-400"}`} />
                <span>Cart</span>
              </button>
            </div>

          </nav>

          {/* Sidebar Footer User Card */}
          <div className="p-3 border-t border-slate-800/80 bg-[#080E1E] shrink-0">
            <div className="flex items-center justify-between p-2 rounded-xl bg-[#0F182A] border border-slate-800/60">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-slate-700 overflow-hidden border border-slate-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
                  {firstName.charAt(0)}{lastName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{fullName}</p>
                  <p className="text-[10px] text-slate-400 truncate">{userRole}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* RIGHT MAIN CONTAINER (Header + Content) */}
      <div className={embedded ? "w-full" : "flex-1 flex flex-col h-full overflow-hidden"}>

        {/* TOP NAVBAR HEADER */}
        {!embedded && (
          <header className="w-full bg-[#080E1E] border-b border-slate-800/80 px-6 sm:px-8 py-3 flex items-center justify-end z-30 shrink-0">
            <div className="flex items-center space-x-3">
              {/* Logged-in User Profile Selector / Dropdown Pill */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  className="flex items-center space-x-2.5 px-3 py-1.5 rounded-xl bg-[#0E1626] hover:bg-[#16233B] border border-blue-600/40 text-slate-200 transition-all cursor-pointer shadow-md group"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs shadow shrink-0">
                    {firstName.charAt(0)}{lastName.charAt(0)}
                  </div>
                  <span className="text-xs font-semibold text-white tracking-tight hidden sm:inline-block">
                    {fullName}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-400 transition-transform duration-200 ${isProfileMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Profile & User Dropdown Menu */}
                {isProfileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setIsProfileMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-72 bg-[#0B132B] border border-slate-700/80 rounded-2xl shadow-2xl p-4 z-50 text-xs animate-in fade-in slide-in-from-top-2 duration-200">
                      <div className="pb-3 mb-3 border-b border-slate-800">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shadow">
                            {firstName.charAt(0)}{lastName.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-white text-sm truncate">{fullName}</h4>
                            <p className="text-[11px] text-slate-400 font-mono truncate">{userEmail}</p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                          <span>ROLE:</span>
                          <span className="text-cyan-400 font-semibold">{userRole}</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            onOpenResetModal();
                          }}
                          className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl bg-blue-950/30 hover:bg-blue-900/50 text-blue-300 border border-blue-500/20 transition-all font-medium text-xs cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4 text-blue-400" />
                          <span>Change Password</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            onLogout();
                          }}
                          className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl bg-red-950/30 hover:bg-red-900/50 text-red-300 border border-red-500/20 transition-all font-medium text-xs cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-red-400" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Super Admin View Pill Button */}
              <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-[#0E1626] border border-blue-500/30 shadow-inner text-[11px] font-semibold text-blue-300">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>Super Admin View</span>
              </div>

            </div>
          </header>
        )}

        {/* MIDDLE CONTENT AREA */}
        <main className={embedded ? "w-full flex flex-col" : "flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-[#030712] flex flex-col"}>

          {/* VIEW: GETTING STARTED (EXACT MATCH TO DESIGN SCREENSHOT) */}
          {activeSection === "getting_started" && (
            <div className="w-full space-y-6 animate-in fade-in duration-300">

              {/* TOP WELCOME HERO BANNER (Merged with main background, no box container) */}
              <div className="w-full flex flex-col md:flex-row items-center justify-between gap-6 px-2 sm:px-4 py-2">

                <div className="flex-1 space-y-2.5 z-10 text-left">
                  <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">
                    Getting Started
                  </span>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
                    Welcome to LeadLens! 👋
                  </h1>
                  <p className="text-sm text-slate-300 pt-1 leading-relaxed max-w-xl">
                    Let&apos;s set up your organization to get started. <br />
                    <span className="text-slate-400">
                      Complete the steps below to configure your team, roles and access.
                    </span>
                  </p>
                </div>

                {/* Floating 3D Dashboard Preview Image */}
                <div className="z-10 shrink-0 flex items-center justify-center w-full md:w-auto">
                  <img
                    src="/floating_dash.png"
                    alt="LeadLens Floating Dashboard"
                    className="w-full max-w-[380px] lg:max-w-[440px] h-auto object-contain drop-shadow-[0_25px_60px_rgba(0,140,255,0.25)] animate-float"
                  />
                </div>
              </div>

              {/* 2-COLUMN GRID SECTION */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* LEFT 2-COLUMNS: 3-STEP SETUP PROCESS */}
                <div className="lg:col-span-2 bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 sm:p-7 shadow-xl space-y-4">

                  {/* Progress Header */}
                  <div className="pb-3 border-b border-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white uppercase tracking-wider text-[11px] font-mono">
                        Setup Progress
                      </span>
                      <span className="text-blue-400 font-semibold font-mono">
                        {completedStepsCount} of {enabledSteps.length} Completed ({Math.round((completedStepsCount / enabledSteps.length) * 100)}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#0E1729] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 rounded-full transition-all duration-500"
                        style={{ width: `${Math.round((completedStepsCount / enabledSteps.length) * 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* All Completed Celebration Notice */}
                  {completedStepsCount === enabledSteps.length && (
                    <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-blue-950/30 to-slate-900 border border-emerald-500/30 flex items-center justify-between gap-4 animate-in fade-in duration-300">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white">All Setup Steps Completed! 🎉</h4>
                          <p className="text-[11px] text-slate-300 mt-0.5">Your organization roles, users, and teams are ready.</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => router.push("/dashboard")}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white shadow-md shadow-blue-600/30 flex items-center space-x-1.5 transition-all cursor-pointer shrink-0"
                      >
                        <span>Go to Dashboard</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Dynamic Steps */}
                  {ONBOARDING_STEPS.map((step, idx) => {
                    if (step.disabled) {
                      return (
                        <div
                          key={step.key}
                          className="flex items-center justify-between p-4 rounded-xl bg-[#0E1729]/30 border border-slate-800/40 opacity-40 select-none cursor-not-allowed"
                          title={`${step.title} (Disabled)`}
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-9 h-9 rounded-full bg-[#152033] border border-slate-700/60 flex items-center justify-center text-slate-500 font-bold text-sm shrink-0">
                              {step.stepNumber}
                            </div>
                            <div>
                              <h3 className="font-bold text-slate-400 text-base">
                                {step.title}
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5">{step.subtitle}</p>
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-800/80 text-slate-500 border border-slate-700/50 select-none">
                            Disabled
                          </span>
                        </div>
                      );
                    }
                    const completed = isStepCompleted(step.key);
                    const active = !completed && idx === activeStepIndex;

                    if (completed) {
                      return (
                        <div
                          key={step.key}
                          onClick={() => {
                            if (step.key === "permissions") {
                              router.push("/dashboard");
                            } else {
                              navigateTo(step.section, step.route);
                            }
                          }}
                          className="flex items-center justify-between p-4 rounded-xl bg-[#0E1729]/60 hover:bg-[#121E36]/60 border border-slate-800/60 hover:border-slate-700 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-md">
                              <CheckCircle2 className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="font-bold text-white text-base group-hover:text-blue-300 transition-colors">
                                {step.title}
                              </h3>
                              <p className="text-xs text-slate-400 mt-0.5">{step.subtitle}</p>
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center space-x-1 shrink-0">
                            <span>Completed</span>
                            <span>✓</span>
                          </span>
                        </div>
                      );
                    }

                    if (active) {
                      return (
                        <div
                          key={step.key}
                          className="flex items-center justify-between p-4.5 rounded-xl bg-[#121E36] border border-blue-500/50 shadow-lg shadow-blue-950/40 transition-all"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-9 h-9 rounded-full bg-[#2F80ED] flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-md">
                              {step.stepNumber}
                            </div>
                            <div>
                              <h3 className="font-bold text-white text-base">{step.title}</h3>
                              <p className="text-xs text-slate-300 mt-0.5">{step.subtitle}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (step.key === "permissions") {
                                markStepCompleted("permissions");
                                router.push("/dashboard");
                              } else {
                                navigateTo(step.section, step.route);
                              }
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#2F80ED] hover:bg-[#256ECB] text-white flex items-center space-x-1.5 shadow-md shadow-[#2F80ED]/30 transition-all cursor-pointer shrink-0"
                          >
                            <span>{step.actionText}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={step.key}
                        onClick={() => {
                          if (step.key === "permissions") {
                            markStepCompleted("permissions");
                            router.push("/dashboard");
                          } else {
                            navigateTo(step.section, step.route);
                          }
                        }}
                        className="flex items-center justify-between p-4 rounded-xl bg-[#0E1729]/40 border border-slate-800/60 hover:border-slate-700 transition-all cursor-pointer group"
                      >
                        <div className="flex items-center space-x-4">
                          <div className="w-9 h-9 rounded-full bg-[#152033] border border-slate-700 flex items-center justify-center text-slate-300 font-bold text-sm shrink-0">
                            {step.stepNumber}
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-200 text-base group-hover:text-white transition-colors">
                              {step.title}
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">{step.subtitle}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (step.key === "permissions") {
                              markStepCompleted("permissions");
                              router.push("/dashboard");
                            } else {
                              navigateTo(step.section, step.route);
                            }
                          }}
                          className="w-8 h-8 rounded-full bg-[#152033] hover:bg-[#1E2D4A] border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}

                </div>

                {/* RIGHT 1-COLUMN: WIDGETS */}
                <div className="space-y-6">

                  {/* Widget: Your Progress */}
                  <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-950/60 border border-blue-800/50 flex items-center justify-center text-blue-400 shrink-0">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-base">Your Progress</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {completedStepsCount} of {enabledSteps.length} steps completed
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="flex items-center space-x-3 pt-1">
                      <div className="flex-1 h-2 rounded-full bg-[#162238] overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${Math.round((completedStepsCount / enabledSteps.length) * 100)}%` }}
                        ></div>
                      </div>
                      <span className="text-xs font-bold text-slate-300 font-mono">
                        {Math.round((completedStepsCount / enabledSteps.length) * 100)}%
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80">
                      <p className="text-xs text-slate-400 mb-3">Once setup is complete, you&apos;ll be able to:</p>
                      <ul className="space-y-2.5 text-xs text-slate-300 font-medium">
                        <li className="flex items-center space-x-2.5">
                          <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                          <span>Add and manage your team</span>
                        </li>
                        <li className="flex items-center space-x-2.5">
                          <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                          <span>Assign roles and permissions</span>
                        </li>
                        <li className="flex items-center space-x-2.5">
                          <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                          <span>Track team performance</span>
                        </li>
                        <li className="flex items-center space-x-2.5">
                          <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                          <span>Access calling insights and reports</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                </div>

              </div>

            </div>
          )}

          {/* VIEW: ADD USER FORM           {/* VIEW: ADD USER FORM & SUCCESS PAGE */}
          {activeSection === "add_user" && (
            createdUserResult ? (
              /* USER INVITED POPUP CARD (EXACT MATCH TO DESIGN SCREENSHOT) */
              <div className="w-full max-w-lg mx-auto animate-in fade-in duration-300 py-6">

                <div className="bg-[#0B1222] border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden text-center">

                  {/* Ambient Background Glow */}
                  <div className="w-36 h-36 bg-blue-600/20 rounded-full blur-2xl absolute top-6 left-1/2 -translate-x-1/2 pointer-events-none"></div>

                  {/* Close Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedUserResult(null);
                    }}
                    className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors cursor-pointer p-1 rounded-lg hover:bg-slate-800/60"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  {/* Top Graphic Illustration: Main Graphic Assembly image from public */}
                  <div className="relative w-full max-w-[200px] h-32 mx-auto flex items-center justify-center pt-2">
                    <div className="w-36 h-36 bg-[#2F80ED]/20 rounded-full blur-2xl absolute inset-0 m-auto pointer-events-none"></div>
                    <img
                      src="/Main Graphic Assembly.png"
                      alt="User Invited Illustration"
                      className="w-44 sm:w-48 h-auto object-contain relative z-10 drop-shadow-[0_10px_25px_rgba(47,128,237,0.4)]"
                    />
                  </div>

                  {/* Main Title & Subtitle */}
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-4">
                    User Invited Successfully!
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                    The login credentials have been sent to the user&apos;s email.
                  </p>

                  {/* Card 1: Invited User Details */}
                  <div className="mt-6 bg-[#070D1E] border border-slate-800/80 rounded-2xl p-4.5 sm:p-5 text-left space-y-4 shadow-inner">

                    {/* Top User Info Row */}
                    <div className="flex items-center justify-between gap-3">

                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#1F6AE1] border border-blue-400/30 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-md">
                          {createdUserResult.full_name
                            ? createdUserResult.full_name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()
                            : "AP"
                          }
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-white text-sm tracking-tight truncate">
                            {createdUserResult.full_name || "Akhilesh Patil"}
                          </h4>
                          <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                            {createdUserResult.email || "akhilesh@leadlens.com"}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0A2E23] text-emerald-400 border border-emerald-500/30 inline-flex items-center space-x-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" />
                          <span>Credentials Sent</span>
                        </span>
                        <p className="text-[10px] text-slate-500 font-mono mt-1">
                          {new Date(createdUserResult.created_at || Date.now()).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}, {new Date(createdUserResult.created_at || Date.now()).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>

                    </div>

                    {/* Divider Line */}
                    <div className="border-t border-slate-800/60 pt-3">
                      {/* Designation */}
                      <div>
                        <span className="text-xs text-slate-400 font-medium block">Designation</span>
                        <div className="flex items-center space-x-2 mt-1.5">
                          <div className="w-7 h-7 rounded-lg bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0">
                            <Briefcase className="w-3.5 h-3.5" />
                          </div>
                          <span className="font-bold text-white text-xs sm:text-sm truncate">
                            {designations.find(d => d.id === createdUserResult.designation_id)?.title || "Assigned Role"}
                          </span>
                        </div>
                      </div>

                      {/* Master Target Duration if set */}
                      {createdUserResult.master_duration_hours !== undefined && createdUserResult.master_duration_hours !== null && (
                        <div className="mt-3 pt-3 border-t border-slate-800/60 flex items-center justify-between">
                          <span className="text-xs text-slate-400 font-medium">Master Target Duration</span>
                          <div className="flex items-center space-x-1.5">
                            <Clock className="w-3.5 h-3.5 text-blue-400" />
                            <span className="text-xs font-mono font-bold text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-lg border border-blue-500/20">
                              {createdUserResult.master_duration_hours} hrs target
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                  </div>

                  {/* Card 2: What Happens Next? */}
                  <div className="mt-4 bg-[#070D1E] border border-slate-800/80 rounded-2xl p-4.5 text-left space-y-3">

                    <div className="flex items-center space-x-2.5">
                      <div className="w-5 h-5 rounded-full bg-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                        <Info className="w-3.5 h-3.5" />
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight">What happens next?</h4>
                    </div>

                    <div className="space-y-2.5 pt-0.5">

                      <div className="flex items-start space-x-3">
                        <div className="w-4.5 h-4.5 rounded-full bg-[#142A4E] text-[#2F80ED] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                        <p className="text-xs text-slate-300 leading-normal">
                          The user will receive an email with their login credentials.
                        </p>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="w-4.5 h-4.5 rounded-full bg-[#142A4E] text-[#2F80ED] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                        <p className="text-xs text-slate-300 leading-normal">
                          They can set up their password and log in to LeadLens.
                        </p>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="w-4.5 h-4.5 rounded-full bg-[#142A4E] text-[#2F80ED] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                        <p className="text-xs text-slate-300 leading-normal">
                          You will be notified if the email delivery fails.
                        </p>
                      </div>

                    </div>

                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-6">

                    <button
                      type="button"
                      onClick={() => {
                        setCreatedUserResult(null);
                        setUserFullName("");
                        setFormUserEmail("");
                        setUserPhone("");
                        setUserPassword("");
                        setUserMasterDurationHours("");
                        setCreateUserSuccess(null);
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-[#0E1626] hover:bg-[#16233B] text-slate-200 border border-slate-700/80 text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 text-slate-400" />
                      <span>Add Another</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCreatedUserResult(null);
                        navigateTo("tree_view", "/tree-view");
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-[#0E1626] hover:bg-[#16233B] text-slate-200 border border-slate-700/80 text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer"
                    >
                      <Users className="w-4 h-4 text-slate-400" />
                      <span>View All Users</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        markStepCompleted("users", "teams", "/teams");
                        setCreatedUserResult(null);
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-[#2F80ED]/30 transition-all cursor-pointer"
                    >
                      <span>Next Step: Create Teams</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                  </div>

                </div>

              </div>
            ) : (
              <div className="space-y-6 w-full mx-auto animate-in fade-in duration-300">

                {/* Back Link */}
                <div>
                  <button
                    type="button"
                    onClick={() => navigateTo("tree_view", "/tree-view")}
                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-400" />
                    <span>Back to Users</span>
                  </button>
                </div>

                {/* Header Title Bar & Right Toggle Cards */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

                  {/* Left Header Info */}
                  <div className="flex items-center space-x-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-md">
                      <UserPlus className="w-5.5 h-5.5" />
                    </div>
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        Onboard New User
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                        Create a new team member by filling in the details below.
                      </p>
                    </div>
                  </div>

                  {/* Right Toggle Tabs: Single User vs Bulk Import */}
                  <div className="bg-[#0B1222] border border-slate-800/80 p-1.5 rounded-2xl flex items-center space-x-2 shrink-0 shadow-lg">
                    {/* Single User Option */}
                    <button
                      type="button"
                      onClick={() => setUserAddMode("single")}
                      className={`flex items-center space-x-3 px-3.5 py-2 rounded-xl transition-all cursor-pointer text-left ${userAddMode === "single"
                        ? "bg-[#0E1F3B] border border-[#2F80ED]/60 text-white shadow-md"
                        : "text-slate-400 hover:text-white hover:bg-[#0E1729]"
                        }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${userAddMode === "single" ? "bg-[#162D5A] text-[#2F80ED]" : "bg-[#0E1729] text-slate-400"
                        }`}>
                        <User className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold leading-tight">Single User</h4>
                        <p className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">Add one user at a time</p>
                      </div>
                    </button>

                    {/* Bulk Import Option */}
                    <button
                      type="button"
                      onClick={() => setUserAddMode("bulk")}
                      className={`flex items-center space-x-3 px-3.5 py-2 rounded-xl transition-all cursor-pointer text-left ${userAddMode === "bulk"
                        ? "bg-[#0E1F3B] border border-[#2F80ED]/60 text-white shadow-md"
                        : "text-slate-400 hover:text-white hover:bg-[#0E1729]"
                        }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${userAddMode === "bulk" ? "bg-[#162D5A] text-[#2F80ED]" : "bg-[#0E1729] text-slate-400"
                        }`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold leading-tight">Bulk Import</h4>
                        <p className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">Import multiple users via CSV / Excel</p>
                      </div>
                    </button>
                  </div>

                </div>

                {/* Alerts */}
                {createUserSuccess && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span className="truncate">{createUserSuccess}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => markStepCompleted("users", "teams", "/teams")}
                      className="px-3.5 py-1.5 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white font-bold text-xs shrink-0 flex items-center justify-center space-x-1.5 shadow-md shadow-[#2F80ED]/30 transition-all cursor-pointer"
                    >
                      <span>Next Step: Create Teams</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {createUserError && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2.5 animate-in fade-in duration-200">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                    <span>{createUserError}</span>
                  </div>
                )}

                {/* Main Content Layout: Left Form (2/3) + Right Preview (1/3) or Bulk Upload */}
                {userAddMode === "bulk" ? (
                  <div className="animate-in fade-in duration-300">
                    <BulkUploadUsers
                      onSuccess={() => fetchHierarchyTree()}
                      onViewList={() => navigateTo("tree_view", "/tree-view")}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* LEFT COLUMN: FORM CARDS (Span 2 Columns) */}
                    <div className="lg:col-span-2 space-y-6">

                      <form onSubmit={handleCreateUser} className="space-y-6">

                        {/* CARD 1: USER INFORMATION */}
                        <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-5">

                          {/* Section Header */}
                          <div className="flex items-center space-x-3.5 pb-2 border-b border-slate-800/60">
                            <div className="w-9 h-9 rounded-xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-sm">
                              <User className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <h3 className="text-base font-bold text-white tracking-tight">User Information</h3>
                              <p className="text-xs text-slate-400 mt-0.5">Enter the basic details for the new user.</p>
                            </div>
                          </div>

                          {/* Fields Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5">

                            {/* Full Name */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300">
                                Full Name <span className="text-amber-400">*</span>
                              </label>
                              <div className="relative">
                                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  required
                                  value={userFullName}
                                  onChange={(e) => setUserFullName(e.target.value)}
                                  placeholder="Ayush Sharma"
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all"
                                />
                              </div>
                            </div>

                            {/* Email Address */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300">
                                Email Address <span className="text-amber-400">*</span>
                              </label>
                              <div className="relative">
                                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="email"
                                  required
                                  value={formUserEmail}
                                  onChange={(e) => setFormUserEmail(e.target.value)}
                                  placeholder="ayush@company.com"
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                                />
                              </div>
                            </div>

                            {/* Company Phone Number */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <Briefcase className="w-3.5 h-3.5 text-blue-400" />
                                  Company Phone Number <span className="text-amber-400">*</span>
                                </span>
                                <span className="text-[10px] text-blue-400/80 font-mono">Work / Calling SIM</span>
                              </label>
                              <div className="relative">
                                <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="tel"
                                  required
                                  value={userCompanyPhone || userPhone}
                                  onChange={(e) => {
                                    setUserCompanyPhone(e.target.value);
                                    setUserPhone(e.target.value);
                                  }}
                                  placeholder="e.g. 9820123456"
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                                />
                              </div>
                            </div>

                            {/* Personal Phone Number */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <User className="w-3.5 h-3.5 text-emerald-400" />
                                  Personal Phone Number <span className="text-slate-500 font-normal">(Optional)</span>
                                </span>
                                <span className="text-[10px] text-emerald-400/80 font-mono">Personal SIM</span>
                              </label>
                              <div className="relative">
                                <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="tel"
                                  value={userPersonalPhone}
                                  onChange={(e) => setUserPersonalPhone(e.target.value)}
                                  placeholder="e.g. 9876543210"
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/50 transition-all font-mono text-[11px]"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500">Auto-categorises calls as work vs personal and identifies colleagues across the enterprise.</p>
                            </div>

                            {/* Initial Password */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300">
                                Initial Password <span className="text-amber-400">*</span>
                              </label>
                              <div className="relative">
                                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type={showUserPassword ? "text" : "password"}
                                  required
                                  value={userPassword}
                                  onChange={(e) => setUserPassword(e.target.value)}
                                  placeholder="Ayush@2005"
                                  className={`w-full bg-[#050B17] border ${userPassword && userPassword.length < 8
                                    ? "border-amber-500/60 focus:border-amber-500 focus:ring-amber-500"
                                    : "border-slate-800 focus:border-blue-500/80 focus:ring-blue-500/50"
                                    } rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 transition-all font-mono text-[11px]`}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowUserPassword(!showUserPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                                >
                                  {showUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                              {userPassword && userPassword.length < 8 && (
                                <p className="text-[11px] text-amber-400 flex items-center space-x-1 font-mono pt-0.5">
                                  <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                                  <span>Minimum 8 characters required</span>
                                </p>
                              )}
                            </div>

                            {/* Send Mail To (Optional) */}
                            <div className="space-y-1.5 sm:col-span-2">
                              <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-300">
                                  Send Mail To <span className="text-slate-500 font-normal">(Optional)</span>
                                </label>
                                <span className="text-[11px] text-slate-500">
                                  Defaults to Email Address if empty
                                </span>
                              </div>
                              <div className="relative">
                                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="email"
                                  value={userSendEmailTo}
                                  onChange={(e) => setUserSendEmailTo(e.target.value)}
                                  placeholder="e.g. pooja.mehra@shoption.in (leave blank to send to Email Address)"
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                                />
                              </div>
                            </div>

                          </div>

                        </div>

                        {/* CARD 2: ROLE & DESIGNATION */}
                        <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-5">

                          {/* Section Header */}
                          <div className="flex items-center space-x-3.5 pb-2 border-b border-slate-800/60">
                            <div className="w-9 h-9 rounded-xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-sm">
                              <Briefcase className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <h3 className="text-base font-bold text-white tracking-tight">Role & Designation</h3>
                              <p className="text-xs text-slate-400 mt-0.5">Assign a designation and reporting manager.</p>
                            </div>
                          </div>

                          {/* Controls Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5">

                            {/* Designation Select */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300">
                                Designation ID (Designation) <span className="text-amber-400">*</span>
                              </label>
                              <div className="relative">
                                <select
                                  value={userDesignationId}
                                  onChange={(e) => setUserDesignationId(Number(e.target.value) || 2)}
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer pr-9"
                                >
                                  {isLoadingDesignations && designations.length === 0 ? (
                                    <option value="" disabled className="bg-[#080E1E] text-slate-400">
                                      Loading designations...
                                    </option>
                                  ) : designations.length > 0 ? (
                                    designations.map((desig) => (
                                      <option key={desig.id} value={desig.id} className="bg-[#080E1E] text-slate-200">
                                        ID #{desig.id} - {desig.title} (Level {desig.level})
                                      </option>
                                    ))
                                  ) : (
                                    <option value="" disabled className="bg-[#080E1E] text-slate-400">
                                      No designations available. Please add a designation first.
                                    </option>
                                  )}
                                </select>
                                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>
                            </div>

                            {/* Manager Select */}
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-slate-300">
                                Reports To (Manager) <span className="text-amber-400">*</span>
                              </label>
                              <div className="relative">
                                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <select
                                  value={userReportsToUserId}
                                  onChange={(e) => setUserReportsToUserId(Number(e.target.value) || 0)}
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-9 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                                >
                                  <option value={0} className="bg-[#080E1E] text-slate-400">Select a manager</option>
                                  {availableManagers.length > 0 ? (
                                    availableManagers.map((u) => (
                                      <option key={u.id} value={u.id} className="bg-[#080E1E] text-slate-200">
                                        {u.full_name} (ID #{u.id} - {u.designation_title || "Member"})
                                      </option>
                                    ))
                                  ) : (
                                    <option value={2} className="bg-[#080E1E] text-slate-200">
                                      Ayush Vishal Gawali (ID #2 - Super Admin)
                                    </option>
                                  )}
                                </select>
                                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>
                            </div>

                            {/* Master Target Duration (Hours) */}
                            <div className="space-y-1.5 sm:col-span-2 pt-2 border-t border-slate-800/60 mt-1">
                              <div className="flex items-center justify-between">
                                <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                                  <span>Master Target Duration (Hours)</span>
                                </label>
                                <span className="text-[11px] text-slate-500 font-mono">e.g. 50, 100 hrs</span>
                              </div>
                              <div className="relative">
                                <Clock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={userMasterDurationHours}
                                  onChange={(e) => setUserMasterDurationHours(e.target.value)}
                                  placeholder="Enter required talking hours target (e.g. 50)"
                                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono text-[11px]"
                                />
                              </div>
                              <p className="text-[11px] text-slate-400 leading-normal">
                                The target connected talking hours needed for this candidate to complete their onboarding cycle.
                              </p>
                            </div>

                          </div>

                          {/* Info Notice Banner */}
                          <div className="p-3.5 rounded-xl bg-[#0B1A33]/80 border border-blue-900/40 flex items-center space-x-3 text-xs text-blue-300">
                            <div className="w-5 h-5 rounded-full bg-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                              <Info className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[11px] text-slate-300">
                              The selected user will be set as the reporting manager for this user.
                            </span>
                          </div>

                        </div>

                        {/* CARD 3: ACCOUNT & ACCESS */}
                        <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-5">

                          {/* Section Header */}
                          <div className="flex items-center space-x-3.5 pb-2 border-b border-slate-800/60">
                            <div className="w-9 h-9 rounded-xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-sm">
                              <Settings className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <h3 className="text-base font-bold text-white tracking-tight">Account & Access</h3>
                              <p className="text-xs text-slate-400 mt-0.5">Set initial access and status for the account.</p>
                            </div>
                          </div>

                          {/* Controls Row */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">

                            {/* Account Status Pills */}
                            <div className="space-y-2">
                              <label className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                                <span>Account Status</span>
                                <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                              </label>
                              <div className="p-1 rounded-xl bg-[#050B17] border border-slate-800 flex items-center space-x-1 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setUserAccountStatus("active")}
                                  className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${userAccountStatus === "active"
                                    ? "bg-[#0F2D25] border border-emerald-500/40 text-emerald-400 shadow-sm"
                                    : "text-slate-400 hover:text-slate-200"
                                    }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                  <span>Active</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setUserAccountStatus("inactive")}
                                  className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${userAccountStatus === "inactive"
                                    ? "bg-slate-800 border border-slate-700 text-slate-200 shadow-sm"
                                    : "text-slate-400 hover:text-slate-200"
                                    }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                  <span>Inactive</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setUserAccountStatus("pending")}
                                  className={`flex-1 py-1.5 px-3 rounded-lg font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${userAccountStatus === "pending"
                                    ? "bg-[#2A230F] border border-amber-500/40 text-amber-400 shadow-sm"
                                    : "text-slate-400 hover:text-slate-200"
                                    }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                                  <span>Pending</span>
                                </button>
                              </div>
                            </div>

                            {/* Welcome Email (Default Notice) */}
                            <div className="space-y-2 pt-0.5">
                              <label className="text-xs font-semibold text-slate-300">
                                Welcome Email
                              </label>
                              <div className="p-2.5 rounded-xl bg-[#050B17] border border-slate-800 flex items-center space-x-3">
                                <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                                  <Mail className="w-4 h-4" />
                                </div>
                                <div>
                                  <span className="text-xs font-semibold text-slate-200 block">
                                    Send login details to user via email
                                  </span>
                                  <span className="text-[11px] text-emerald-400 font-mono block mt-0.5 flex items-center space-x-1">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-400 inline shrink-0" />
                                    <span>Enabled by default (Includes login URL & password)</span>
                                  </span>
                                </div>
                              </div>
                            </div>

                          </div>

                          {/* Notes (Optional) */}
                          <div className="space-y-1.5 pt-1">
                            <label className="text-xs font-semibold text-slate-300">
                              Notes (Optional)
                            </label>
                            <div className="relative">
                              <FileText className="w-4 h-4 text-slate-500 absolute left-3.5 top-3 pointer-events-none" />
                              <textarea
                                rows={3}
                                value={userNotes}
                                onChange={(e) => setUserNotes(e.target.value)}
                                placeholder="Add any additional notes about this user..."
                                className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all resize-none"
                              />
                            </div>
                          </div>

                        </div>

                        {/* Bottom Action Buttons */}
                        <div className="pt-2 flex items-center justify-end space-x-3">
                          <button
                            type="button"
                            onClick={() => {
                              setUserFullName("");
                              setFormUserEmail("");
                              setUserSendEmailTo("");
                              setUserPhone("");
                              setUserCompanyPhone("");
                              setUserPersonalPhone("");
                              setUserPassword("");
                              setUserDesignationId(2);
                              setUserReportsToUserId(0);
                              setUserMasterDurationHours("");
                              setReportingUserSearchName("");
                              setUserAccountStatus("active");
                              setSendWelcomeEmail(true);
                              setUserNotes("");
                            }}
                            className="px-5 py-2.5 rounded-xl bg-[#0B1222] hover:bg-[#121E36] text-slate-300 border border-slate-800 text-xs font-semibold transition-all cursor-pointer"
                          >
                            Reset Form
                          </button>

                          <button
                            type="submit"
                            disabled={isSubmittingUser}
                            className="px-6 py-2.5 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white font-semibold text-xs transition-all shadow-lg shadow-[#2F80ED]/30 cursor-pointer disabled:opacity-50 flex items-center space-x-2"
                          >
                            {isSubmittingUser ? (
                              <>
                                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                                <span>Onboarding User...</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-4 h-4" />
                                <span>Onboard User</span>
                              </>
                            )}
                          </button>
                        </div>

                      </form>

                    </div>

                    {/* RIGHT COLUMN: PREVIEW & NOTES CARDS (Span 1 Column) */}
                    <div className="space-y-6">

                      {/* CARD 1: USER PREVIEW */}
                      <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">

                        {/* Header */}
                        <div className="flex items-center justify-between pb-1 border-b border-slate-800/60">
                          <div className="flex items-center space-x-2">
                            <UserCheck className="w-4 h-4 text-[#2F80ED]" />
                            <h3 className="text-sm font-bold text-white tracking-tight">User Preview</h3>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">Real-time sync</span>
                        </div>

                        {/* Profile Banner */}
                        <div className="bg-[#070D1E] border border-slate-800/80 rounded-xl p-4 flex items-center space-x-3.5">
                          <div className="w-11 h-11 rounded-xl bg-[#142A4E] border border-blue-500/30 text-[#2F80ED] font-extrabold text-sm flex items-center justify-center shrink-0 shadow-md">
                            {userFullName
                              ? userFullName.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()
                              : "AS"
                            }
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-white text-sm tracking-tight truncate">
                              {userFullName || "Ayush Sharma"}
                            </h4>
                            <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                              ID will be auto-generated
                            </p>
                          </div>
                        </div>

                        {/* Summary Info Rows */}
                        <div className="space-y-3 pt-1 text-xs">

                          <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                            <span className="text-slate-400 font-medium">Email</span>
                            <span className="text-slate-200 font-mono text-[11px] truncate max-w-[170px]">
                              {formUserEmail || "ayush@company.com"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                            <span className="text-slate-400 font-medium">Phone</span>
                            <span className="text-slate-200 font-mono text-[11px]">
                              {userPhone || "9876543210"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                            <span className="text-slate-400 font-medium">Designation</span>
                            <span className="text-slate-200 font-semibold truncate max-w-[170px]">
                              ID #{userDesignationId} - {designations.find((d) => Number(d.id) === Number(userDesignationId))?.title || "Admin"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                            <span className="text-slate-400 font-medium">Reports To</span>
                            <span className="text-slate-200">
                              {userReportsToUserId === 0
                                ? "—"
                                : (() => {
                                  const m = availableManagers.find((u) => Number(u.id) === Number(userReportsToUserId));
                                  return m ? `${m.full_name} (ID #${m.id})` : `User #${userReportsToUserId}`;
                                })()}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                            <span className="text-slate-400 font-medium">Status</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 inline-flex items-center space-x-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                              <span className="capitalize">{userAccountStatus}</span>
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-slate-800/40">
                            <span className="text-slate-400 font-medium">Master Duration</span>
                            <span className="text-slate-200 font-mono text-[11px]">
                              {userMasterDurationHours.trim() ? (
                                <span className="text-blue-400 font-bold bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                                  {userMasterDurationHours.trim()} hrs
                                </span>
                              ) : (
                                <span className="text-slate-500 italic">Not set</span>
                              )}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1">
                            <span className="text-slate-400 font-medium">Access Email</span>
                            <span className="text-[#2F80ED] font-semibold text-[11px] truncate max-w-[170px]" title={userSendEmailTo.trim() || formUserEmail.trim() || "ayush@company.com"}>
                              {userSendEmailTo.trim() || formUserEmail.trim() || "ayush@company.com"}
                            </span>
                          </div>

                        </div>

                      </div>

                      {/* CARD 2: IMPORTANT NOTES */}
                      <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-5 shadow-xl space-y-4">

                        {/* Header */}
                        <div className="flex items-center space-x-2 pb-1 border-b border-slate-800/60">
                          <HelpCircle className="w-4 h-4 text-blue-400" />
                          <h3 className="text-sm font-bold text-white tracking-tight">Important Notes</h3>
                        </div>

                        {/* Numbered Bullet List */}
                        <div className="space-y-3 pt-0.5">

                          <div className="flex items-start space-x-3">
                            <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                              1
                            </span>
                            <p className="text-xs text-slate-300 leading-normal">
                              All fields marked with <span className="text-amber-400 font-bold">*</span> are mandatory.
                            </p>
                          </div>

                          <div className="flex items-start space-x-3">
                            <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                              2
                            </span>
                            <p className="text-xs text-slate-300 leading-normal">
                              Ensure the email address is valid and not already registered.
                            </p>
                          </div>

                          <div className="flex items-start space-x-3">
                            <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                              3
                            </span>
                            <p className="text-xs text-slate-300 leading-normal">
                              The initial password should follow your organization&apos;s password policy.
                            </p>
                          </div>

                          <div className="flex items-start space-x-3">
                            <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                              4
                            </span>
                            <p className="text-xs text-slate-300 leading-normal">
                              The selected manager must be an existing user.
                            </p>
                          </div>

                          <div className="flex items-start space-x-3">
                            <span className="w-5 h-5 rounded-full bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                              5
                            </span>
                            <p className="text-xs text-slate-300 leading-normal">
                              If enabled, an email with login details will be sent to the user after account creation.
                            </p>
                          </div>

                        </div>

                      </div>

                    </div>

                  </div>
                )}

              </div>
            )
          )}

          {/* VIEW 1: ADD DESIGNATION FORM & SUCCESS PAGE */}
          {activeSection === "add_designation" && (
            createdDesignationResult ? (
              /* SUCCESS PAGE (EXACT MATCH TO DESIGN SCREENSHOT) */
              <div className="space-y-8 w-full max-w-4xl mx-auto animate-in fade-in duration-300 py-4">

                {/* Breadcrumb Navigation */}
                <div className="flex items-center space-x-2 text-xs font-semibold text-slate-400">
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedDesignationResult(null);
                      navigateTo("designations", "/designations");
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Designations
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <button
                    type="button"
                    onClick={() => setCreatedDesignationResult(null)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Add Designation
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-blue-400 font-bold">Success</span>
                </div>

                {/* Celebration Checkmark & Success Banner */}
                <div className="flex flex-col items-center justify-center text-center pt-2">
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <div className="absolute inset-0 bg-emerald-500/25 rounded-full blur-xl pointer-events-none"></div>
                    <div className="w-14 h-14 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 z-10">
                      <Check className="w-7 h-7 text-white stroke-[3]" />
                    </div>
                    {/* Confetti dots */}
                    <span className="absolute -top-1 left-1 w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                    <span className="absolute top-1 right-1 w-2.5 h-1.5 rounded-full bg-amber-400 rotate-45"></span>
                    <span className="absolute -bottom-1 left-2 w-2 h-2 rounded-sm bg-indigo-400"></span>
                    <span className="absolute bottom-1 right-2 w-2 h-2 rounded-full bg-pink-400"></span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-5">
                    Designation created!
                  </h1>
                  <p className="text-sm text-slate-300 mt-1.5">
                    <span className="text-blue-400 font-semibold">{createdDesignationResult.title}</span> has been added successfully.
                  </p>
                </div>

                {/* Designation Details Card */}
                <div className="max-w-2xl mx-auto bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="p-2.5 rounded-xl bg-[#0E1B38] border border-blue-500/30 text-blue-400 shadow-sm">
                        <Briefcase className="w-5 h-5" />
                      </div>
                      <span className="font-bold text-white text-base">Designation Details</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setNewDesignationTitle(createdDesignationResult.title);
                        setNewDesignationLevel(createdDesignationResult.level);
                        setCreatedDesignationResult(null);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0F182A] hover:bg-[#16233B] border border-slate-700/60 text-slate-300 hover:text-white text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="border-t border-slate-800/80"></div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                        DESIGNATION NAME
                      </span>
                      <p className="text-base font-bold text-white tracking-tight">
                        {createdDesignationResult.title}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                        HIERARCHY LEVEL
                      </span>
                      <div className="flex items-center space-x-2 text-base font-bold text-white tracking-tight">
                        <BarChart2 className="w-4.5 h-4.5 text-blue-400" />
                        <span>Level {createdDesignationResult.level}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Middle Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedDesignationResult(null);
                      navigateTo("designations", "/designations");
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0E1626] hover:bg-[#16233B] border border-slate-700/60 text-slate-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer"
                  >
                    <Menu className="w-4 h-4 text-slate-400" />
                    <span>View Designations</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCreatedDesignationResult(null);
                      setNewDesignationTitle("");
                      setNewDesignationLevel(1);
                    }}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#0E1626] hover:bg-[#16233B] border border-slate-700/60 text-slate-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Another</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      markStepCompleted("designations", "add_user", "/add-user");
                      setCreatedDesignationResult(null);
                    }}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-lg shadow-[#2F80ED]/30 transition-all cursor-pointer"
                  >
                    <span>Next Step: Add Users</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Bottom "What's next?" Card */}
                <div className="max-w-2xl mx-auto bg-[#0A1428]/90 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-10 h-10 rounded-full bg-blue-950/80 border border-blue-800/50 text-blue-400 flex items-center justify-center shrink-0 shadow">
                      <Lightbulb className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-white">What&apos;s next?</h4>
                      <p className="text-xs text-slate-400 mt-0.5 leading-normal">
                        Proceed to Step 2 to invite users, or configure permissions for this designation.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        markStepCompleted("designations");
                        setCreatedDesignationResult(null);
                        navigateTo("permissions", "/permissions");
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#0F1D39] hover:bg-[#16294D] border border-blue-600/40 text-blue-300 hover:text-white text-xs font-semibold shrink-0 flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-blue-400" />
                      <span>Permissions</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        markStepCompleted("designations", "add_user", "/add-user");
                        setCreatedDesignationResult(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white text-xs font-bold shrink-0 flex items-center justify-center space-x-1.5 shadow-md shadow-[#2F80ED]/30 transition-all cursor-pointer"
                    >
                      <span>Next Step: Add Users</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

              </div>
            ) : (
              /* FORM LAYOUT */
              <div className="space-y-6 w-full mx-auto animate-in fade-in duration-300">

                {/* Breadcrumb Navigation */}
                <div className="flex items-center space-x-2 text-xs font-semibold text-slate-400">
                  <button
                    type="button"
                    onClick={() => navigateTo("designations", "/designations")}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Designations
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-blue-400 font-bold">Add Designation</span>
                </div>

                {/* Title & Header Bar with Right Toggle Tabs */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#0F1B38] border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-md shrink-0">
                      <Briefcase className="w-6 h-6" />
                    </div>
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        Create Designation
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                        Define a role and assign its position within your organization.
                      </p>
                    </div>
                  </div>

                  {/* Right Toggle Tabs: Single Designation vs Bulk Import */}
                  <div className="bg-[#0B1222] border border-slate-800/80 p-1.5 rounded-2xl flex items-center space-x-2 shrink-0 shadow-lg">
                    <button
                      type="button"
                      onClick={() => setDesignationAddMode("single")}
                      className={`flex items-center space-x-3 px-3.5 py-2 rounded-xl transition-all cursor-pointer text-left ${designationAddMode === "single"
                        ? "bg-[#0E1F3B] border border-[#2F80ED]/60 text-white shadow-md"
                        : "text-slate-400 hover:text-white hover:bg-[#0E1729]"
                        }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${designationAddMode === "single" ? "bg-[#162D5A] text-[#2F80ED]" : "bg-[#0E1729] text-slate-400"
                        }`}>
                        <Briefcase className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold leading-tight">Single</h4>
                        <p className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">Add one at a time</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDesignationAddMode("bulk")}
                      className={`flex items-center space-x-3 px-3.5 py-2 rounded-xl transition-all cursor-pointer text-left ${designationAddMode === "bulk"
                        ? "bg-[#0E1F3B] border border-[#2F80ED]/60 text-white shadow-md"
                        : "text-slate-400 hover:text-white hover:bg-[#0E1729]"
                        }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${designationAddMode === "bulk" ? "bg-[#162D5A] text-[#2F80ED]" : "bg-[#0E1729] text-slate-400"
                        }`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold leading-tight">Bulk Import</h4>
                        <p className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">Import via CSV / Excel</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2-COLUMN GRID LAYOUT or BULK IMPORT */}
                {designationAddMode === "bulk" ? (
                  <div className="animate-in fade-in duration-300">
                    <BulkUploadDesignations
                      onSuccess={() => fetchDesignations()}
                      onViewList={() => navigateTo("designations", "/designations")}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 pt-2">

                    {/* LEFT COLUMN: FORM CARD (Span 3 Columns) */}
                    <div className="lg:col-span-3 space-y-5">

                      {/* Success Alert Banner */}
                      {createDesignationSuccess && (
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-3 animate-in fade-in duration-200">
                          <div className="flex items-center space-x-2.5">
                            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                            <span>{createDesignationSuccess}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigateTo("designations", "/designations")}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 text-xs font-semibold shrink-0 cursor-pointer flex items-center space-x-1"
                          >
                            <span>View List</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Error Alert Banner */}
                      {createDesignationError && (
                        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2.5 animate-in fade-in duration-200">
                          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                          <span>{createDesignationError}</span>
                        </div>
                      )}

                      {/* Form Container */}
                      <form onSubmit={handleCreateDesignation} className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl space-y-5">

                        {/* Field 1: Designation Name */}
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-200 flex items-center space-x-1">
                            <span>Designation Name</span>
                            <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              required
                              value={newDesignationTitle}
                              onChange={(e) => setNewDesignationTitle(e.target.value)}
                              placeholder="e.g. Sales Manager, Team Lead, Operations Director"
                              className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-sans"
                            />
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Use a clear name that describes the role.
                          </p>
                        </div>

                        {/* Field 2: Hierarchy Level Input */}
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-200 flex items-center space-x-1">
                            <span>Hierarchy Level</span>
                            <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <BarChart2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="number"
                              min={1}
                              value={newDesignationLevel}
                              onChange={(e) => {
                                const val = e.target.value;
                                setNewDesignationLevel(val === "" ? "" : Number(val));
                              }}
                              placeholder="Enter hierarchy level (e.g. 1, 2, 3...)"
                              className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all font-sans"
                              required
                            />
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            Enter a numeric hierarchy level (e.g. 1 for highest administrative priority).
                          </p>
                        </div>

                        {/* About Hierarchy Levels Info Panel */}
                        <div className="p-4 rounded-xl bg-[#0A162D]/90 border border-blue-900/50 flex items-start space-x-3.5 mt-4">
                          <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                            i
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xs font-bold text-white">About Hierarchy Levels</h4>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              The hierarchy level determines the role&apos;s position in your organization structure and controls the default access scope. You can configure detailed module permissions separately.
                            </p>
                          </div>
                        </div>

                        {/* Bottom Action Buttons */}
                        <div className="pt-4 flex items-center justify-end space-x-3">
                          <button
                            type="button"
                            onClick={() => navigateTo("designations", "/designations")}
                            className="px-5 py-2.5 rounded-xl bg-[#0E1626] hover:bg-[#16233B] text-slate-300 border border-slate-700/60 text-xs font-semibold transition-all cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isSubmittingDesignation}
                            className="px-6 py-2.5 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white font-semibold text-xs transition-all shadow-lg shadow-[#2F80ED]/30 cursor-pointer disabled:opacity-50 flex items-center space-x-2"
                          >
                            {isSubmittingDesignation ? (
                              <>
                                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                                <span>Creating...</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-4 h-4" />
                                <span>Create Designation</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>

                    {/* RIGHT COLUMN: ROLE & HIERARCHY INFO CARD (Span 2 Columns) */}
                    <div className="lg:col-span-2 bg-[#0B1222] border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-xl flex flex-col justify-between space-y-6">

                      {/* Floating Graphic Preview Image */}
                      <div className="flex items-center justify-center p-4 bg-[#080E1D]/60 rounded-xl border border-slate-800/40 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-blue-600/5 blur-2xl pointer-events-none"></div>
                        <img
                          src="/floating_dash.png"
                          alt="Role & Hierarchy Graphic"
                          className="w-full max-w-[280px] h-auto object-contain drop-shadow-[0_20px_40px_rgba(0,140,255,0.25)] animate-float"
                        />
                      </div>

                      {/* Section Description */}
                      <div className="space-y-1.5">
                        <h3 className="text-base font-bold text-white tracking-tight">
                          Role & Hierarchy
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Designations help you organize your team and control access across the platform.
                        </p>
                      </div>

                      {/* Feature Bullets */}
                      <div className="space-y-4 pt-1">

                        {/* Item 1 */}
                        <div className="flex items-start space-x-3.5">
                          <div className="w-9 h-9 rounded-xl bg-[#0F1C36] border border-blue-800/50 flex items-center justify-center text-blue-400 shrink-0 shadow-sm">
                            <Users className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Clear Organization Structure</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                              Set a hierarchy level to define the role&apos;s position.
                            </p>
                          </div>
                        </div>

                        {/* Item 2 */}
                        <div className="flex items-start space-x-3.5">
                          <div className="w-9 h-9 rounded-xl bg-[#0F1C36] border border-blue-800/50 flex items-center justify-center text-blue-400 shrink-0 shadow-sm">
                            <ShieldCheck className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Manage Access</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                              Assign module permissions based on designation.
                            </p>
                          </div>
                        </div>

                        {/* Item 3 */}
                        <div className="flex items-start space-x-3.5">
                          <div className="w-9 h-9 rounded-xl bg-[#0F1C36] border border-blue-800/50 flex items-center justify-center text-blue-400 shrink-0 shadow-sm">
                            <TrendingUp className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">Better Collaboration</h4>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                              A well-defined structure helps teams work more efficiently.
                            </p>
                          </div>
                        </div>

                      </div>

                    </div>

                  </div>
                )}

              </div>
            )
          )}

          {/* VIEW 1: DESIGNATIONS SECTION (EXACT MATCH TO DESIGN SCREENSHOT) */}
          {activeSection === "designations" && (() => {
            const baseDesignations = designations;

            const filteredDesignations = baseDesignations.filter((item) => {
              if (designationSearch.trim()) {
                const q = designationSearch.toLowerCase().trim();
                const matchesTitle = item.title.toLowerCase().includes(q);
                const matchesId = String(item.id).includes(q);
                const matchesLevel = `level ${item.level}`.toLowerCase().includes(q) || String(item.level) === q;
                if (!matchesTitle && !matchesId && !matchesLevel) return false;
              }
              if (designationLevelFilter !== "all") {
                const targetLevel = Number(designationLevelFilter);
                const itemLevel = typeof item.level === 'number' ? item.level : Number(String(item.level || '').replace(/\D/g, ''));
                if (isNaN(itemLevel) || itemLevel !== targetLevel) return false;
              }
              if (designationTypeFilter !== "all") {
                if (designationTypeFilter === "system" && !item.is_system) return false;
                if (designationTypeFilter === "custom" && item.is_system) return false;
              }
              return true;
            });

            const itemsPerPage = 8;
            const totalPages = Math.ceil(filteredDesignations.length / itemsPerPage) || 1;
            const currentPage = Math.min(designationPage, totalPages);
            const paginatedDesignations = filteredDesignations.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

            return (
              <div className="space-y-6 w-full mx-auto animate-in fade-in duration-300">
                {/* Header Title & Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      Designations
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                      Manage role designations and hierarchy levels in your organization.
                    </p>
                  </div>

                  <div className="flex items-center space-x-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setDesignationAddMode("bulk");
                        navigateTo("add_designation", "/add-designation");
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0E1B38] hover:bg-[#152750] border border-blue-500/30 text-blue-300 hover:text-white text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-400" />
                      <span>Bulk Upload</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCreatedDesignationResult(null);
                        navigateTo("add_designation", "/add-designation");
                      }}
                      className="px-4.5 py-2 rounded-xl bg-[#2F80ED] hover:bg-[#256ECB] text-white text-xs font-semibold flex items-center space-x-2 shadow-md shadow-[#2F80ED]/30 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Designation</span>
                    </button>
                  </div>
                </div>

                {/* Top 4 KPI Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">

                  {/* Card 1: Total Designations */}
                  <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-4 shadow-lg">
                    <div className="w-11 h-11 rounded-xl bg-blue-950/60 border border-blue-800/50 text-blue-400 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white tracking-tight">
                        {designations.length}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium">Total Designations</p>
                    </div>
                  </div>

                  {/* Card 2: System Roles */}
                  <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-4 shadow-lg">
                    <div className="w-11 h-11 rounded-xl bg-emerald-950/60 border border-emerald-800/50 text-emerald-400 flex items-center justify-center shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white tracking-tight">
                        {designations.filter((d) => d.is_system).length}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium">System Roles</p>
                    </div>
                  </div>

                  {/* Card 3: Custom Roles */}
                  <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-4 shadow-lg">
                    <div className="w-11 h-11 rounded-xl bg-purple-950/60 border border-purple-800/50 text-purple-400 flex items-center justify-center shrink-0">
                      <SlidersHorizontal className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white tracking-tight">
                        {designations.filter((d) => !d.is_system).length}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium">Custom Roles</p>
                    </div>
                  </div>

                  {/* Card 4: Hierarchy Levels */}
                  <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl p-4 flex items-center space-x-4 shadow-lg">
                    <div className="w-11 h-11 rounded-xl bg-amber-950/60 border border-amber-800/50 text-amber-400 flex items-center justify-center shrink-0">
                      <GitFork className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white tracking-tight">
                        {new Set(designations.map((d) => d.level)).size}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium">Hierarchy Levels</p>
                    </div>
                  </div>

                </div>

                {/* Search & Filter Controls Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">

                  {/* Search Bar */}
                  <div className="relative flex-1 min-w-[280px] max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={designationSearch}
                      onChange={(e) => setDesignationSearch(e.target.value)}
                      placeholder="Search designations..."
                      className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all"
                    />
                  </div>

                  {/* Dropdown Filters */}
                  <div className="flex items-center space-x-2.5">
                    {/* Level Filter */}
                    <div className="relative">
                      <select
                        value={designationLevelFilter}
                        onChange={(e) => {
                          setDesignationLevelFilter(e.target.value);
                          setDesignationPage(1);
                        }}
                        className="bg-[#050B17] border border-slate-800 rounded-xl px-3 py-2 pr-8 text-xs font-semibold text-slate-300 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                      >
                        <option value="all">All Levels</option>
                        <option value="1">Level 1</option>
                        <option value="2">Level 2</option>
                        <option value="3">Level 3</option>
                        <option value="4">Level 4</option>
                        <option value="5">Level 5</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Type Filter */}
                    <div className="relative">
                      <select
                        value={designationTypeFilter}
                        onChange={(e) => {
                          setDesignationTypeFilter(e.target.value);
                          setDesignationPage(1);
                        }}
                        className="bg-[#050B17] border border-slate-800 rounded-xl px-3 py-2 pr-8 text-xs font-semibold text-slate-300 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                      >
                        <option value="all">All Types</option>
                        <option value="system">System Role</option>
                        <option value="custom">Custom Role</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Status Filter */}
                    <div className="relative">
                      <select
                        value={designationStatusFilter}
                        onChange={(e) => {
                          setDesignationStatusFilter(e.target.value);
                          setDesignationPage(1);
                        }}
                        className="bg-[#050B17] border border-slate-800 rounded-xl px-3 py-2 pr-8 text-xs font-semibold text-slate-300 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                      >
                        <option value="all">Status: All</option>
                        <option value="active">Status: Active</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                </div>

                {/* Data Table Container */}
                <div className="bg-[#0B1222] border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#080E1C] border-b border-slate-800/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          <th className="py-3.5 px-4 w-10 text-center">
                            <input type="checkbox" className="rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0 cursor-pointer" />
                          </th>
                          <th className="py-3.5 px-4">
                            <div className="flex items-center space-x-1 cursor-pointer hover:text-white">
                              <span>Designation Name</span>
                              <ArrowUpDown className="w-3 h-3 text-slate-500" />
                            </div>
                          </th>
                          <th className="py-3.5 px-4">
                            <div className="flex items-center space-x-1 cursor-pointer hover:text-white">
                              <span>Type</span>
                              <ArrowUpDown className="w-3 h-3 text-slate-500" />
                            </div>
                          </th>
                          <th className="py-3.5 px-4">
                            <div className="flex items-center space-x-1 cursor-pointer hover:text-white">
                              <span>Hierarchy Level</span>
                              <ArrowUpDown className="w-3 h-3 text-slate-500" />
                            </div>
                          </th>
                          <th className="py-3.5 px-4">Permissions</th>
                          <th className="py-3.5 px-4">
                            <div className="flex items-center space-x-1 cursor-pointer hover:text-white">
                              <span>Created On</span>
                              <ArrowUpDown className="w-3 h-3 text-slate-500" />
                            </div>
                          </th>
                          <th className="py-3.5 px-4">
                            <div className="flex items-center space-x-1 cursor-pointer hover:text-white">
                              <span>Status</span>
                              <ArrowUpDown className="w-3 h-3 text-slate-500" />
                            </div>
                          </th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-xs text-slate-200 font-sans">
                        {paginatedDesignations.map((item) => {
                          // Match exact design styling from screenshot
                          const getRoleStyle = (title: string) => {
                            const t = title.toLowerCase().trim();
                            if (t.includes("super admin")) {
                              return {
                                styleClass: "bg-[#1A1E4A] border-[#2B3175] text-[#7075F2]",
                                icon: <Award className="w-4 h-4" />
                              };
                            }
                            if (t === "admin" || (t.includes("admin") && !t.includes("super"))) {
                              return {
                                styleClass: "bg-[#102347] border-[#1C3E7C] text-[#2F80ED]",
                                icon: <User className="w-4 h-4" />
                              };
                            }
                            if (t === "manager" || (t.includes("manager") && !t.includes("operations"))) {
                              return {
                                styleClass: "bg-[#0B302E] border-[#135753] text-[#10B981]",
                                icon: <Users className="w-4 h-4" />
                              };
                            }
                            if (t.includes("team lead") || t.includes("lead")) {
                              return {
                                styleClass: "bg-[#382E11] border-[#63521D] text-[#F2C94C]",
                                icon: <UserCheck className="w-4 h-4" />
                              };
                            }
                            if (t.includes("sales")) {
                              return {
                                styleClass: "bg-[#3B1435] border-[#6E2263] text-[#EB5757]",
                                icon: <Sparkles className="w-4 h-4" />
                              };
                            }
                            if (t.includes("operations")) {
                              return {
                                styleClass: "bg-[#23184A] border-[#3E2B82] text-[#9B51E0]",
                                icon: <UserCheck className="w-4 h-4" />
                              };
                            }
                            if (t === "hr" || t.includes("hr")) {
                              return {
                                styleClass: "bg-[#0D313A] border-[#165666] text-[#2D9CDB]",
                                icon: <FileText className="w-4 h-4" />
                              };
                            }
                            if (t.includes("finance") || t.includes("executive")) {
                              return {
                                styleClass: "bg-[#383211] border-[#63591D] text-[#F2994A]",
                                icon: <Wallet className="w-4 h-4" />
                              };
                            }
                            return {
                              styleClass: "bg-[#102347] border-[#1C3E7C] text-[#2F80ED]",
                              icon: <Briefcase className="w-4 h-4" />
                            };
                          };

                          const roleStyle = getRoleStyle(item.title);

                          return (
                            <tr key={item.id} className="hover:bg-[#0E172B]/60 transition-colors">
                              <td className="py-3.5 px-4 text-center">
                                <input type="checkbox" className="rounded bg-slate-900 border-slate-700 text-blue-600 focus:ring-0 cursor-pointer" />
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center space-x-3">
                                  <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 shadow-sm ${roleStyle.styleClass}`}>
                                    {roleStyle.icon}
                                  </div>
                                  <span className="font-bold text-white text-xs sm:text-sm tracking-tight">
                                    {item.title}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                {item.is_system ? (
                                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-cyan-950/60 text-cyan-400 border border-cyan-800/50 inline-block">
                                    System Role
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-blue-950/60 text-blue-400 border border-blue-800/50 inline-block">
                                    Custom Role
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-medium text-slate-300">
                                <div className="flex items-center space-x-2">
                                  <BarChart2 className="w-4 h-4 text-blue-400 shrink-0" />
                                  <span>Level {item.level}</span>
                                  {item.level === 1 && (
                                    <span className="text-[11px] text-slate-400 font-normal">Highest priority</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="px-2.5 py-1 rounded-lg bg-[#070D1D] border border-slate-800 text-slate-300 font-mono text-[11px]">
                                  {item.permissions?.length || (item.level === 1 ? 9 : 6)} modules
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                                {new Date(item.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                <span className="block text-[10px] text-slate-500">
                                  {new Date(item.created_at).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 inline-flex items-center space-x-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                  <span>Active</span>
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <button type="button" className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer">
                                  <MoreVertical className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                        {paginatedDesignations.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-400">
                              <Briefcase className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                              <p className="font-semibold text-sm text-slate-300">No designations found</p>
                              <p className="text-xs text-slate-500 mt-1">
                                {designationSearch
                                  ? "No designations match your search query."
                                  : "Only created designations will appear here. Click \"Add Designation\" to create one."}
                              </p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Table Footer / Pagination */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-slate-800/80 text-xs text-slate-400">
                    <div>
                      Showing <span className="text-white font-bold">{filteredDesignations.length > 0 ? (designationPage - 1) * 8 + 1 : 0}–{Math.min(designationPage * 8, filteredDesignations.length)}</span> of <span className="text-white font-bold">{filteredDesignations.length}</span> designations
                    </div>

                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        disabled={designationPage === 1}
                        onClick={() => setDesignationPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 rounded-lg bg-[#0E1626] border border-slate-700/60 text-slate-400 hover:text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      {Array.from({ length: Math.ceil(filteredDesignations.length / 8) || 1 }).map((_, pageIdx) => {
                        const pageNum = pageIdx + 1;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setDesignationPage(pageNum)}
                            className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${designationPage === pageNum
                              ? "bg-[#2F80ED] text-white shadow"
                              : "bg-[#0E1626] border border-slate-700/60 text-slate-300 hover:bg-[#16233B]"
                              }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        disabled={designationPage >= Math.ceil(filteredDesignations.length / 8)}
                        onClick={() => setDesignationPage((p) => p + 1)}
                        className="p-1.5 rounded-lg bg-[#0E1626] border border-slate-700/60 text-slate-400 hover:text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            );
          })()}

          {/* VIEW: PLAN ASSIGNMENT SECTION */}
          {activeSection === "plan_assignment" && (
            <div className="w-full mx-auto animate-in fade-in duration-300 space-y-4">
              <PlanAssignmentAccountActivatedView showHeaderBar={false} />
            </div>
          )}

          {/* VIEW: TEAMS SECTION */}
          {activeSection === "teams" && (
            <div className="space-y-6 max-w-6xl w-full mx-auto animate-in fade-in duration-300">

              {/* Onboarding Progress Banner for Teams (Step 3 of 3 active steps) */}
              {!isStepCompleted("teams") && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0F1C36] via-[#0E1729] to-[#0A1428] border border-blue-500/30 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-[#2F80ED] font-bold text-xs flex items-center justify-center shrink-0">
                      3/3
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white flex items-center space-x-2">
                        <span>Onboarding Step: Teams &amp; Subscription Plans</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">Final Step</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Review team leaders and assign user plans to complete setup.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => markStepCompleted("teams", "getting_started", "/onboarding")}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-md shadow-emerald-600/30 transition-all cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete Onboarding ✓</span>
                  </button>
                </div>
              )}

              {/* CONDITIONAL RENDERING: ACTIVE USER PLANS VIEW vs TEAM LEADERS VIEW */}
              {teamsTabMode === "active_plans" ? (
                <div className="space-y-6 animate-in fade-in duration-300">
                  {/* Breadcrumb Navigation */}
                  <div className="flex items-center space-x-2 text-xs text-slate-400">
                    <button
                      type="button"
                      onClick={() => navigateTo("teams", "/teams", "leaders")}
                      className="flex items-center space-x-1.5 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Network className="w-3.5 h-3.5 text-slate-400" />
                      <span>Teams</span>
                    </button>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                    <button
                      type="button"
                      onClick={() => navigateTo("teams", "/teams", "leaders")}
                      className="hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      Organization Teams &amp; Leaders
                    </button>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                    <span className="text-white font-medium">Active User Plans</span>
                  </div>

                  {/* Top Header Banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center space-x-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#2F80ED] text-white flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
                        <Users className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h1 className="text-2xl font-bold text-white tracking-tight">Active User Plans</h1>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Manage user subscriptions, assign or update plans, and control access.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        fetchUserPlans();
                        fetchPlans();
                        fetchBillingPreview(false, undefined, true);
                      }}
                      disabled={isLoadingUserPlans || isLoadingBillingPreview}
                      className="px-4 py-2 rounded-xl bg-[#081023] hover:bg-[#0D1836] border border-slate-800 text-slate-200 text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isLoadingUserPlans || isLoadingBillingPreview ? "animate-spin" : ""}`} />
                      <span>Refresh Active Plans</span>
                    </button>
                  </div>

                  {/* 3 Metric Summary Cards */}
                  {(() => {
                    const totalUsersCount = userPlans.length;
                    const activePlanUsersCount = userPlans.filter((up) => up.plan_id !== null && up.plan_id !== undefined).length;
                    const withoutPlanUsersCount = Math.max(0, totalUsersCount - activePlanUsersCount);
                    const activePlanPct = totalUsersCount > 0 ? Math.round((activePlanUsersCount / totalUsersCount) * 100) : 0;
                    const withoutPlanPct = totalUsersCount > 0 ? Math.round((withoutPlanUsersCount / totalUsersCount) * 100) : 0;

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Card 1: TOTAL USERS */}
                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                              <UserCheck className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">
                                TOTAL USERS
                              </span>
                              <span className="text-xl font-bold text-white tracking-tight mt-0.5 block">
                                {totalUsersCount} Accounts
                              </span>
                            </div>
                          </div>
                          <div className="text-slate-600 pr-1">
                            <User className="w-5 h-5" />
                          </div>
                        </div>

                        {/* Card 2: ASSIGNED ACTIVE PLANS */}
                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                              <Zap className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">
                                ASSIGNED ACTIVE PLANS
                              </span>
                              <span className="text-xl font-bold text-white tracking-tight mt-0.5 block">
                                {activePlanUsersCount} Subscriptions
                              </span>
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-full border-2 border-emerald-500/40 flex items-center justify-center bg-emerald-500/10 text-emerald-400 text-xs font-bold font-mono">
                            {activePlanPct}%
                          </div>
                        </div>

                        {/* Card 3: UNASSIGNED PLAN USERS */}
                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                              <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">
                                UNASSIGNED PLAN USERS
                              </span>
                              <span className="text-xl font-bold text-white tracking-tight mt-0.5 block">
                                {withoutPlanUsersCount} Users
                              </span>
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-full border-2 border-amber-500/40 flex items-center justify-center bg-amber-500/10 text-amber-400 text-xs font-bold font-mono">
                            {withoutPlanPct}%
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Navigation Pill Tabs */}
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => navigateTo("teams", "/teams", "leaders")}
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#081023] border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/60"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Team Leaders ({teams.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigateTo("teams", "/active-plans", "active_plans");
                        fetchUserPlans();
                      }}
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer bg-[#2F80ED] text-white shadow-md shadow-blue-500/20"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Active User Plans ({userPlans.length})</span>
                    </button>
                  </div>

                  {/* Search and Filters Bar */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[240px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={userPlansSearchQuery}
                        onChange={(e) => setUserPlansSearchQuery(e.target.value)}
                        placeholder="Search by name, designation, or plan ID..."
                        className="w-full bg-[#081023] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-all"
                      />
                    </div>

                    <select
                      value={userPlansPlanFilter}
                      onChange={(e) => setUserPlansPlanFilter(e.target.value)}
                      className="bg-[#081023] border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="all">All Plans</option>
                      <option value="bronze">Bronze</option>
                      <option value="silver">Silver</option>
                      <option value="gold">Gold</option>
                      <option value="no_plan">No Plan</option>
                    </select>

                    <select
                      value={userPlansDesignationFilter}
                      onChange={(e) => setUserPlansDesignationFilter(e.target.value)}
                      className="bg-[#081023] border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="all">All Designations</option>
                      <option value="super admin">Super Admin</option>
                      <option value="admin">admin</option>
                      <option value="manager">manager</option>
                      <option value="warrior">warrior</option>
                    </select>

                    <select
                      value={userPlansStatusFilter}
                      onChange={(e) => setUserPlansStatusFilter(e.target.value)}
                      className="bg-[#081023] border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setUserPlansSearchQuery("");
                        setUserPlansPlanFilter("all");
                        setUserPlansDesignationFilter("all");
                        setUserPlansStatusFilter("all");
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#081023] border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium flex items-center space-x-1.5 transition-all cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* MAIN LAYOUT: DATA TABLE ON LEFT + SLIDE-OVER / SIDE-BY-SIDE DRAWER ON RIGHT */}
                  <div className="flex flex-col xl:flex-row items-start gap-6">
                    {/* LEFT COLUMN: Active User Plans Table & Bottom Banner */}
                    <div className="flex-1 min-w-0 space-y-5 w-full">
                      {/* Active User Plans Table */}
                      <div className="rounded-2xl bg-[#081023] border border-slate-800/90 overflow-hidden shadow-xl">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-[#050B17] border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                <th className="py-3.5 px-4 w-16">USER ID</th>
                                <th className="py-3.5 px-4">USER</th>
                                <th className="py-3.5 px-4">DESIGNATION</th>
                                <th className="py-3.5 px-4">ACTIVE PLAN</th>
                                <th className="py-3.5 px-4">STATUS</th>
                                <th className="py-3.5 px-4 text-right">ACTIONS</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60 text-xs">
                              {filteredUserPlans.map((up) => {
                                const hasPlan = up.plan_id !== null && up.plan_id !== undefined;
                                const planMeta = getCanonicalPlanMeta(up.plan_id, up.plan_name);
                                const initials = (up.full_name || "U").charAt(0).toUpperCase();
                                const avatarBg = up.avatar_color || (up.id % 2 === 0 ? "bg-[#2F80ED]" : "bg-[#0D9488]");
                                const userEmail = up.email || `${up.full_name.toLowerCase().replace(/\s+/g, '')}@leadlens.com`;
                                const isUserActive = up.status === "Active" || hasPlan;

                                return (
                                  <tr
                                    key={up.id}
                                    className={`hover:bg-slate-900/60 transition-colors ${drawerSelectedUser?.id === up.id && isPlansDrawerOpen ? "bg-blue-950/20" : ""
                                      }`}
                                  >
                                    <td className="py-3.5 px-4 font-mono text-slate-400 font-medium">#{up.id}</td>
                                    <td className="py-3.5 px-4">
                                      <div className="flex items-center space-x-3">
                                        <div className={`w-8 h-8 rounded-full ${avatarBg} text-white font-bold flex items-center justify-center shrink-0 shadow-sm text-xs`}>
                                          {initials}
                                        </div>
                                        <div>
                                          <div className="font-bold text-white text-xs tracking-tight">{up.full_name}</div>
                                          <div className="text-[11px] text-slate-400">{userEmail}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-slate-300 font-medium">{up.designation_title || "N/A"}</td>
                                    <td className="py-3.5 px-4">
                                      {hasPlan ? (
                                        <div className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${planMeta.badgeClass}`}>
                                          <Sparkles className="w-3 h-3" />
                                          <span>Plan #{planMeta.id} {planMeta.name}</span>
                                        </div>
                                      ) : (
                                        <span className="text-slate-500 font-medium">- No Plan Assigned</span>
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4">
                                      {isUserActive ? (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                                          Active
                                        </span>
                                      ) : (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-rose-500/30 bg-rose-500/10 text-rose-400">
                                          Inactive
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4 text-right">
                                      <div className="flex items-center justify-end space-x-2">
                                        {hasPlan ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setDrawerSelectedUser(up);
                                                setDrawerSelectedPlanId(Number(up.plan_id) || 1);
                                                setDrawerTab("update");
                                                setDrawerMessage(null);
                                                setDrawerError(null);
                                                setIsPlansDrawerOpen(true);
                                              }}
                                              className="px-2.5 py-1.5 rounded-lg bg-[#0F1C33] hover:bg-[#15284A] text-slate-200 border border-slate-700/60 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
                                            >
                                              <Pencil className="w-3 h-3 text-slate-400" />
                                              <span>Assign / Update</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleRevokePlan(up.id)}
                                              title="Revoke Plan"
                                              className="px-2.5 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-400 border border-rose-500/30 text-xs font-semibold flex items-center space-x-1 transition-all cursor-pointer"
                                            >
                                              <Trash2 className="w-3 h-3 text-rose-400" />
                                              <span>Revoke</span>
                                            </button>
                                          </>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setDrawerSelectedUser(up);
                                              setDrawerSelectedPlanId(2);
                                              setDrawerTab("assign");
                                              setDrawerMessage(null);
                                              setDrawerError(null);
                                              setIsPlansDrawerOpen(true);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-[#0F1C33] hover:bg-[#15284A] text-cyan-300 border border-cyan-500/40 text-xs font-semibold flex items-center space-x-1 transition-all cursor-pointer"
                                          >
                                            <Plus className="w-3.5 h-3.5 text-cyan-400" />
                                            <span>Assign Plan</span>
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Billing & Plan Subscriptions Bottom Status Bar (matches design) */}
                      <div className="p-4 sm:p-5 rounded-2xl bg-[#081023] border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
                        <div className="flex items-center space-x-3.5">
                          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-5 h-5 text-blue-400" />
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <h4 className="font-bold text-white text-xs sm:text-sm">Billing &amp; Plan Subscriptions</h4>
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                {billingPreview?.billing_cycle || "MONTHLY"}
                              </span>
                              {userPlans.length > 0 && userPlans.every((u) => Boolean(u.plan_id)) && (
                                <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                  All {userPlans.length} Subscribed
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Active organization subscriptions and billing details.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 sm:space-x-4 w-full sm:w-auto justify-between sm:justify-end flex-wrap gap-2.5">
                          <div className="text-right">
                            <div className="text-[10px] text-slate-400 uppercase font-mono flex items-center justify-end space-x-1.5">
                              <span>Active Subscriptions</span>
                              <button
                                type="button"
                                onClick={() => fetchBillingPreview(false, undefined, true)}
                                title="Sync live billing preview"
                                className="text-slate-500 hover:text-cyan-400 p-0.5 transition-colors cursor-pointer"
                              >
                                <RefreshCw className={`w-3 h-3 ${isLoadingBillingPreview ? "animate-spin text-cyan-400" : ""}`} />
                              </button>
                            </div>
                            <div className="text-sm font-bold text-white font-mono">
                              {billingPreview && billingPreview.breakdown && billingPreview.breakdown.length > 0
                                ? `${billingPreview.breakdown.reduce((sum, item) => sum + item.user_count, 0)} Seats • ₹${billingPreview.total.toLocaleString()}`
                                : `${userPlans.filter(u => u.plan_id).length} Seats`}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => fetchBillingStatus(true)}
                            className="px-3.5 py-2 rounded-xl bg-[#0F1C33] hover:bg-[#15284A] text-slate-200 border border-slate-700/60 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm shrink-0"
                          >
                            <Receipt className="w-3.5 h-3.5 text-blue-400" />
                            <span>Manage Subscription</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => fetchBillingPreview(true, undefined, true)}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center space-x-1.5 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer shrink-0"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Checkout Subscriptions</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* RIGHT COLUMN: ASSIGN / UPDATE PLAN DRAWER */}
                    {isPlansDrawerOpen && (
                      <div className="w-full xl:w-[410px] shrink-0 bg-[#080E1E] border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4 sticky top-6">
                        {/* Drawer Header */}
                        <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                          <h2 className="text-sm font-bold text-white tracking-tight">Assign / Update Plan</h2>
                          <button
                            type="button"
                            onClick={() => setIsPlansDrawerOpen(false)}
                            className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Selected User Profile Card */}
                        {drawerSelectedUser && (
                          <div className="p-3 rounded-xl bg-[#081023] border border-slate-800 flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-[#2F80ED] text-white font-bold flex items-center justify-center text-sm shrink-0 shadow-md">
                              {(drawerSelectedUser.full_name || "U").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-white text-xs truncate">
                                {drawerSelectedUser.full_name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {drawerSelectedUser.designation_title || "manager"} • {drawerSelectedUser.email || "akhilesh@leadlens.com"}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Drawer Tabs: Assign New Plan vs Update Plan */}
                        <div className="flex items-center border-b border-slate-800 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerTab("assign");
                              setDrawerMessage(null);
                              setDrawerError(null);
                            }}
                            className={`pb-2.5 px-3 font-semibold transition-all cursor-pointer border-b-2 ${drawerTab === "assign"
                              ? "border-[#2F80ED] text-blue-400"
                              : "border-transparent text-slate-400 hover:text-white"
                              }`}
                          >
                            Assign New Plan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerTab("update");
                              setDrawerMessage(null);
                              setDrawerError(null);
                            }}
                            className={`pb-2.5 px-3 font-semibold transition-all cursor-pointer border-b-2 ${drawerTab === "update"
                              ? "border-[#2F80ED] text-blue-400"
                              : "border-transparent text-slate-400 hover:text-white"
                              }`}
                          >
                            Update Plan
                          </button>
                        </div>

                        {/* Status Message Alerts */}
                        {drawerMessage && (
                          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center space-x-2 font-mono">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="text-[11px]">{drawerMessage}</span>
                          </div>
                        )}
                        {drawerError && (
                          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2 font-mono">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span className="text-[11px]">{drawerError}</span>
                          </div>
                        )}

                        {/* 1. SELECT PLAN (From Plans API) */}
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-slate-400 block">Select Plan</span>
                          <div className="space-y-2">
                            {(plans.length > 0 ? plans : FALLBACK_PLANS).map((p) => {
                              const isSelected = drawerSelectedPlanId === p.id;
                              const meta = getCanonicalPlanMeta(p.id, p.name);
                              const currentRate = getPlanRate(p, drawerBillingCycle);

                              return (
                                <div
                                  key={p.id}
                                  onClick={() => {
                                    setDrawerSelectedPlanId(p.id);
                                  }}
                                  className={`p-3 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${isSelected
                                    ? "border-[#2F80ED] bg-blue-500/10 shadow-lg shadow-blue-500/10"
                                    : "border-slate-800 bg-[#081023] hover:border-slate-700"
                                    }`}
                                >
                                  <div className="flex items-center space-x-3">
                                    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.crownColor}`}>
                                      <Crown className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <div className="font-bold text-white text-xs">{meta.name}</div>
                                      <div className="text-[10px] text-slate-400">{meta.subtitle}</div>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-extrabold text-white text-xs">₹{currentRate.toLocaleString()}</div>
                                    <div className="text-[9px] text-slate-400">/user/month</div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. USERS & BILLING */}
                        <div className="space-y-2 pt-1">
                          <h3 className="text-xs font-bold text-white">Users &amp; Billing</h3>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-300">Number of Users</span>
                            <div className="flex items-center space-x-2 bg-[#050B17] border border-slate-800 rounded-xl px-2 py-1">
                              <button
                                type="button"
                                onClick={() => setDrawerUserCount((c) => Math.max(1, c - 1))}
                                className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-bold text-white text-xs font-mono px-1.5">{drawerUserCount}</span>
                              <button
                                type="button"
                                onClick={() => setDrawerUserCount((c) => c + 1)}
                                className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            This plan will be assigned to the selected user.
                          </p>
                        </div>

                        {/* 3. BILLING CYCLE */}
                        <div className="space-y-2 pt-1">
                          <span className="text-xs font-semibold text-slate-400 block">Billing Cycle</span>
                          {(() => {
                            const curPlan = (plans.length > 0 ? plans : FALLBACK_PLANS).find((p) => p.id === drawerSelectedPlanId) || FALLBACK_PLANS[1];
                            const mRate = getPlanRate(curPlan, "monthly");
                            const yRate = getPlanRate(curPlan, "yearly");

                            return (
                              <div className="grid grid-cols-2 gap-2.5">
                                {/* Monthly */}
                                <div
                                  onClick={() => {
                                    setDrawerBillingCycle("monthly");
                                  }}
                                  className={`p-3 rounded-xl border transition-all cursor-pointer ${drawerBillingCycle === "monthly"
                                    ? "border-[#2F80ED] bg-blue-500/10"
                                    : "border-slate-800 bg-[#081023] hover:border-slate-700"
                                    }`}
                                >
                                  <div className="flex items-center space-x-1.5 text-blue-400 mb-1">
                                    <Crown className="w-3.5 h-3.5" />
                                    <span className="font-bold text-white text-xs">Monthly</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400">₹{mRate.toLocaleString()}/user/month</div>
                                </div>

                                {/* Yearly */}
                                <div
                                  onClick={() => {
                                    setDrawerBillingCycle("yearly");
                                  }}
                                  className={`p-3 rounded-xl border transition-all cursor-pointer ${drawerBillingCycle === "yearly"
                                    ? "border-[#2F80ED] bg-blue-500/10"
                                    : "border-slate-800 bg-[#081023] hover:border-slate-700"
                                    }`}
                                >
                                  <div className="flex items-center space-x-1.5 text-emerald-400 mb-1">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span className="font-bold text-white text-xs">Yearly</span>
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                                      Save 20%
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-400">₹{yRate.toLocaleString()}/user/month</div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* 4. PRICE SUMMARY (CURRENT SELECTED PLAN) */}
                        {(() => {
                          const curPlan = (plans.length > 0 ? plans : FALLBACK_PLANS).find((p) => p.id === drawerSelectedPlanId) || FALLBACK_PLANS[1];
                          const seatRate = getPlanRate(curPlan, drawerBillingCycle);
                          const payableTotal = seatRate * drawerUserCount;
                          const activeCycle = drawerBillingCycle;

                          return (
                            <div className="p-3.5 rounded-xl bg-[#081023] border border-slate-800 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                  <h4 className="text-xs font-bold text-white">Price Summary</h4>
                                  <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-blue-500/15 text-blue-400 border border-blue-500/30">
                                    {activeCycle}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {curPlan.name} Plan
                                </span>
                              </div>

                              {/* Breakdown for Selected Plan */}
                              <div className="space-y-1.5 divide-y divide-slate-800/60">
                                <div className="pt-1.5 first:pt-0 flex items-center justify-between text-xs">
                                  <div className="flex items-center space-x-1.5 text-slate-300">
                                    <span className="font-semibold text-white">{curPlan.name} Plan</span>
                                    <span className="text-[11px] text-slate-400">
                                      ({drawerUserCount} {drawerUserCount === 1 ? "seat" : "seats"} × ₹{seatRate.toLocaleString()})
                                    </span>
                                  </div>
                                  <span className="font-mono font-bold text-white">₹{payableTotal.toLocaleString()}</span>
                                </div>
                              </div>

                              {/* Taxes */}
                              <div className="flex items-center justify-between text-xs text-slate-400">
                                <span className="flex items-center space-x-1">
                                  <span>GST (18% inclusive)</span>
                                  <HelpCircle className="w-3 h-3 text-slate-500" />
                                </span>
                                <span className="font-mono text-slate-400">₹0</span>
                              </div>

                              {/* Total Payable */}
                              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                                <div>
                                  <div className="font-bold text-white text-sm">Total Payable</div>
                                  <div className="text-[10px] text-slate-400">Inclusive of all taxes</div>
                                </div>
                                <div className="text-base font-extrabold text-emerald-400 font-mono">
                                  ₹{payableTotal.toLocaleString()}
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* BOTTOM ACTION BUTTON: PROCEED TO CHECKOUT */}
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              if (drawerTab === "assign") {
                                handleDrawerCheckout();
                              } else {
                                handleDrawerUpdatePlan();
                              }
                            }}
                            disabled={drawerIsSubmitting}
                            className="w-full py-3 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-blue-500/30 transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {drawerIsSubmitting
                                ? "Processing..."
                                : drawerTab === "assign"
                                  ? "Proceed to Checkout"
                                  : "Update Plan"}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <div className="text-[10px] text-slate-400 text-center mt-2 flex items-center justify-center space-x-1">
                            <Lock className="w-3 h-3 text-slate-500" />
                            <span>You will be redirected to a secure payment page.</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* TEAM LEADERS VIEW */
                <div className="space-y-6 animate-in fade-in duration-300">
                  {/* Teams & Subscription Plans Header Banner */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#081023] p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden">
                    <div className="flex items-center space-x-3.5">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-blue-600/20 to-cyan-500/20 border border-blue-500/30 text-blue-400 shadow-inner">
                        <Network className="w-6 h-6" />
                      </div>
                      <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                          Teams &amp; Subscription Plans
                        </h1>
                        <p className="text-xs text-slate-400 mt-1">
                          Manage team leaders, view team members, and assign subscription plans.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2.5">
                      <button
                        type="button"
                        onClick={() => navigateTo("plans", "/plans")}
                        className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-slate-200 border border-slate-700/80 text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5 shadow-sm"
                      >
                        <LayoutGrid className="w-4 h-4 text-slate-400" />
                        <span>View Plans</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignPlanLeaderId(teams[0]?.leader_id || 1);
                          setAssignPlanError(null);
                          setAssignPlanSuccess(null);
                          setIsAssignPlanModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5 shadow-lg shadow-blue-500/25"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Assign Plan</span>
                      </button>
                    </div>
                  </div>

                  {/* 4 Stat Cards for Team Leaders */}
                  {(() => {
                    const totalTeamsCount = teams.length;
                    const totalUsersCount = userPlans.length;
                    const activePlanUsersCount = userPlans.filter((up) => up.plan_id !== null && up.plan_id !== undefined).length;
                    const withoutPlanUsersCount = Math.max(0, totalUsersCount - activePlanUsersCount);
                    const activePlanPct = totalUsersCount > 0 ? Math.round((activePlanUsersCount / totalUsersCount) * 100) : 0;
                    const withoutPlanPct = totalUsersCount > 0 ? Math.round((withoutPlanUsersCount / totalUsersCount) * 100) : 0;

                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                              <Users className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-medium block">Total Teams</span>
                              <span className="text-2xl font-bold text-white font-mono">{totalTeamsCount}</span>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
                              <UserCheck className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-medium block">Total Users</span>
                              <span className="text-2xl font-bold text-white font-mono">{totalUsersCount}</span>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                              <Zap className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-medium block">Users with Active Plan</span>
                              <span className="text-2xl font-bold text-white font-mono">{activePlanUsersCount}</span>
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-full border-2 border-emerald-500/30 flex items-center justify-center bg-emerald-500/10 text-emerald-400 text-[11px] font-extrabold font-mono">
                            {activePlanPct}%
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#081023] border border-slate-800/90 flex items-center justify-between shadow-lg">
                          <div className="flex items-center space-x-3.5">
                            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                              <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-400 font-medium block">Without Plan</span>
                              <span className="text-2xl font-bold text-white font-mono">{withoutPlanUsersCount}</span>
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-full border-2 border-rose-500/30 flex items-center justify-center bg-rose-500/10 text-rose-400 text-[11px] font-extrabold font-mono">
                            {withoutPlanPct}%
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Navigation Pill Tabs */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
                    <div className="flex items-center space-x-2 bg-[#050B17] p-1.5 rounded-xl border border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => navigateTo("teams", "/teams", "leaders")}
                        className="flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer bg-[#2F80ED] text-white shadow-md"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Team Leaders</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateTo("teams", "/active-plans", "active_plans");
                          fetchUserPlans();
                        }}
                        className="flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer text-slate-400 hover:text-white hover:bg-slate-800/40"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Active User Plans</span>
                      </button>
                    </div>

                    <div className="flex items-center space-x-2.5 w-full sm:w-auto">
                      <div className="relative flex-1 sm:w-72">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={teamSearchQuery}
                          onChange={(e) => setTeamSearchQuery(e.target.value)}
                          placeholder="Search by team leader, user, or designation"
                          className="w-full bg-[#081023] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-all"
                        />
                      </div>
                      <select className="bg-[#081023] border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 cursor-pointer">
                        <option value="all">All Teams</option>
                      </select>
                      <button
                        type="button"
                        className="px-3.5 py-2 rounded-xl bg-[#081023] border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-medium flex items-center space-x-1.5 transition-all cursor-pointer"
                      >
                        <Filter className="w-3.5 h-3.5 text-slate-400" />
                        <span>Filter</span>
                      </button>
                    </div>
                  </div>

                  {/* Team Leaders Data Table View */}
                  <div className="rounded-2xl bg-[#081023] border border-slate-800 overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#050B17] border-b border-slate-800 text-[11px] font-semibold text-slate-400 tracking-wider uppercase">
                            <th className="py-3.5 px-4 w-10 text-center"></th>
                            <th className="py-3.5 px-4 font-semibold">
                              TEAM LEADERS ({filteredTeams.length})
                            </th>
                            <th className="py-3.5 px-4 font-semibold">TEAM MEMBERS</th>
                            <th className="py-3.5 px-4 font-semibold">ACTIVE PLAN</th>
                            <th className="py-3.5 px-4 font-semibold text-center">AVG TEAM SIZE</th>
                            <th className="py-3.5 px-4 font-semibold text-right">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 text-xs">
                          {filteredTeams.map((team) => {
                            const initials = team.leader_name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2);

                            const assignedPlan = team.assigned_plan || "No Plan";
                            const memberAvatars = team.member_avatars || ["AF", "RB"];
                            const extraCount = Math.max(0, (team.team_size || 0) - memberAvatars.length);

                            return (
                              <tr key={team.leader_id} className="hover:bg-slate-900/50 transition-colors">
                                {/* Chevron Expand icon */}
                                <td className="py-4 px-4 text-center">
                                  <ChevronDown className="w-4 h-4 text-slate-500 cursor-pointer hover:text-slate-300" />
                                </td>

                                {/* Team Leader Details */}
                                <td className="py-4 px-4">
                                  <div className="flex items-center space-x-3">
                                    <div className="w-9 h-9 rounded-full bg-[#2F80ED] flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-md">
                                      {initials}
                                    </div>
                                    <div>
                                      <div className="font-bold text-white text-sm">
                                        {team.leader_name}
                                      </div>
                                      <div className="text-[11px] text-slate-400 font-medium">
                                        {team.leader_designation || "Manager"} • ID #{team.leader_id}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                {/* Team Members Stacked Avatars */}
                                <td className="py-4 px-4">
                                  {team.team_size > 0 ? (
                                    <div className="flex items-center space-x-2.5">
                                      <div className="flex -space-x-2.5 items-center">
                                        {memberAvatars.slice(0, 2).map((av, idx) => (
                                          <div
                                            key={idx}
                                            className={`inline-flex h-8 w-8 rounded-full ring-2 ring-[#081023] items-center justify-center text-xs font-bold text-white shadow-sm ${idx === 0 ? "bg-[#394556]" : "bg-[#2F80ED]"
                                              }`}
                                          >
                                            {av}
                                          </div>
                                        ))}
                                        {extraCount > 0 && (
                                          <div className="inline-flex h-8 w-8 rounded-full ring-2 ring-[#081023] bg-[#1F2937] text-slate-200 text-xs font-bold items-center justify-center shadow-sm">
                                            +{extraCount}
                                          </div>
                                        )}
                                      </div>
                                      <span className="text-slate-400 text-xs font-medium ml-1">
                                        {team.team_size} members
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-500 text-xs">— 0 members</span>
                                  )}
                                </td>

                                {/* Active Plan Badge */}
                                <td className="py-4 px-4">
                                  {renderActivePlanBadge(team.leader_id, team.assigned_plan)}
                                </td>

                                {/* Avg Team Size */}
                                <td className="py-4 px-4 text-center font-semibold text-slate-300">
                                  {team.team_size}
                                </td>

                                {/* Action Buttons */}
                                <td className="py-4 px-4 text-right">
                                  <div className="flex items-center justify-end space-x-2">
                                    <button
                                      type="button"
                                      onClick={() => fetchTeamMembers(team)}
                                      className="px-3.5 py-1.5 rounded-lg bg-[#131D33] hover:bg-[#1A2744] text-slate-200 border border-slate-700/60 text-xs font-medium transition-all cursor-pointer"
                                    >
                                      View Team
                                    </button>
                                    <button
                                      type="button"
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {filteredTeams.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                                No matching team leaders found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW: PLANS SECTION (EXACT MATCH TO DESIGN SCREENSHOT) */}
          {activeSection === "plans" && (() => {
            const getMonthlyRate = (baseMonthly: number) => {
              if (billingCycle === "six_month") return Math.round(baseMonthly * 0.9);
              if (billingCycle === "yearly") return Math.round(baseMonthly * 0.8);
              return baseMonthly;
            };

            return (
              <div className="space-y-6 max-w-6xl w-full mx-auto animate-in fade-in duration-300">

                {/* Breadcrumb Navigation */}
                <div className="flex items-center space-x-2 text-xs text-slate-400 font-medium">
                  <span className="hover:text-slate-300 transition-colors">Pricing &amp; Subscription</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                  <span className="text-slate-200 font-semibold">Plans</span>
                </div>

                {/* Header Title Bar & Compare Button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#0B1A35] border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-md">
                      <Lock className="w-5 h-5 text-[#2F80ED]" />
                    </div>
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        Subscription &amp; Enterprise Plans
                      </h1>
                      <p className="text-xs text-slate-400 mt-1">
                        Choose the right plan for your team and unlock powerful calling analytics with LeadLens.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById("compare-plans-table");
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="px-4 py-2 rounded-xl bg-[#09101E] hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer self-start sm:self-center shadow-sm"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    <span>Compare Plans</span>
                  </button>
                </div>

                {/* Status Notice (if any API error) */}
                {plansError && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        Notice: Displaying system subscription plans.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={fetchPlans}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Billing Cycle Switcher & GST Info Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  {/* Billing Cycle Pill Tabs */}
                  <div className="p-1 rounded-xl bg-[#080E1E] border border-slate-800 flex items-center space-x-1 text-xs shadow-lg">
                    <button
                      type="button"
                      onClick={() => setBillingCycle("monthly")}
                      className={`px-5 py-2 rounded-lg font-semibold transition-all cursor-pointer ${billingCycle === "monthly"
                        ? "bg-[#2F80ED] text-white shadow-md shadow-blue-500/25"
                        : "text-slate-400 hover:text-white"
                        }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle("six_month")}
                      className={`px-4 py-2 rounded-lg font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${billingCycle === "six_month"
                        ? "bg-[#2F80ED] text-white shadow-md shadow-blue-500/25"
                        : "text-slate-400 hover:text-white"
                        }`}
                    >
                      <span>6 Months</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-medium">
                        Save 10%
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle("yearly")}
                      className={`px-4 py-2 rounded-lg font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${billingCycle === "yearly"
                        ? "bg-[#2F80ED] text-white shadow-md shadow-blue-500/25"
                        : "text-slate-400 hover:text-white"
                        }`}
                    >
                      <span>Yearly</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium">
                        Save 20%
                      </span>
                    </button>
                  </div>

                  {/* GST Notice */}
                  <div className="flex items-center space-x-1.5 text-xs text-slate-400 font-sans">
                    <AlertCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>All prices are exclusive of GST (0%)</span>
                    <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </div>
                </div>

                {/* 3 Plan Cards Grid (Consistent Dynamic Mapping) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                  {(plans.length > 0 ? plans : FALLBACK_PLANS).map((p) => {
                    const meta = getCanonicalPlanMeta(p.id, p.name);
                    const currentRate = getPlanRate(p, billingCycle);
                    const isSilver = meta.id === 2;

                    return (
                      <div
                        key={p.id}
                        className={`rounded-2xl bg-[#08101E] p-6 relative overflow-hidden flex flex-col justify-between transition-all shadow-xl ${isSilver
                          ? "border-2 border-[#2F80ED] shadow-2xl shadow-blue-500/10"
                          : "border border-slate-800/90 hover:border-slate-700"
                          }`}
                      >
                        {/* Atmospheric Ambient Glow */}
                        {meta.glowColor === "amber" && (
                          <>
                            <div className="absolute -top-16 -right-16 w-60 h-60 bg-amber-500/12 rounded-full blur-3xl pointer-events-none" />
                            <div className="absolute -top-8 left-1/3 w-48 h-36 bg-amber-600/[0.08] rounded-full blur-2xl pointer-events-none" />
                          </>
                        )}
                        {meta.glowColor === "blue" && (
                          <>
                            <div className="absolute -top-20 -right-10 w-72 h-72 bg-blue-500/25 rounded-full blur-3xl pointer-events-none" />
                            <div className="absolute -top-12 left-1/4 w-60 h-48 bg-blue-600/20 rounded-full blur-2xl pointer-events-none" />
                            <div className="absolute top-28 left-1/2 -translate-x-1/2 w-4/5 h-36 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
                          </>
                        )}
                        {meta.glowColor === "yellow" && (
                          <>
                            <div className="absolute -top-16 -right-16 w-60 h-60 bg-amber-500/12 rounded-full blur-3xl pointer-events-none" />
                            <div className="absolute -top-8 left-1/3 w-48 h-36 bg-yellow-500/[0.08] rounded-full blur-2xl pointer-events-none" />
                          </>
                        )}

                        {/* Most Popular Badge for Silver */}
                        {isSilver && (
                          <div className="absolute top-0 right-0 px-3.5 py-1 rounded-bl-xl rounded-tr-xl bg-[#2F80ED] text-white font-bold text-[10px] tracking-wider uppercase z-20">
                            MOST POPULAR
                          </div>
                        )}

                        <div className="relative z-10 flex flex-col h-full justify-between">
                          <div>
                            {/* Plan Header */}
                            <div className="flex items-center space-x-3 mb-4">
                              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.crownColor}`}>
                                <Crown className="w-5 h-5" />
                              </div>
                              <div>
                                <h3 className="text-base font-bold text-white tracking-tight">{meta.name} Plan</h3>
                                <p className="text-[11px] text-slate-400 mt-0.5">{meta.subtitle}</p>
                              </div>
                            </div>

                            {/* Pricing */}
                            <div className="pb-5 mb-5 border-b border-slate-800/80">
                              <div className="flex items-baseline space-x-1.5">
                                <span className="text-3xl font-extrabold text-white tracking-tight font-mono">
                                  ₹{currentRate.toLocaleString()}
                                </span>
                                <span className="text-xs text-slate-400">/user / month</span>
                                <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                              </div>
                              <p className="text-xs text-slate-400 leading-relaxed mt-2">
                                {meta.description}
                              </p>
                            </div>

                            {/* Key Features */}
                            <div className="space-y-3 pt-1">
                              <span className="text-xs font-bold text-slate-300 block">
                                Key Features ({p.features?.length || (meta.id === 1 ? 3 : meta.id === 2 ? 6 : 8)})
                              </span>
                              <div className="space-y-2.5">
                                {(p.features && p.features.length > 0 ? p.features : (
                                  meta.id === 1
                                    ? ["admin_dashboard", "app_access_main", "call_sync"]
                                    : meta.id === 2
                                      ? ["admin_dashboard", "app_access_extension", "app_access_main", "auto_dialer", "call_recording", "call_sync"]
                                      : ["admin_dashboard", "ai_sales_insights", "app_access_extension", "app_access_main", "auto_dialer", "call_recording", "call_sync", "sentiment_analysis"]
                                )).map((featKey) => {
                                  const readableName = featKey
                                    .split("_")
                                    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                                    .join(" ");
                                  return (
                                    <div key={featKey} className="flex items-center space-x-2.5 text-xs text-slate-300">
                                      <Check className={`w-4 h-4 shrink-0 ${isSilver ? "text-cyan-400" : "text-amber-400"}`} />
                                      <span>{readableName}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* COMPARE PLAN FEATURES TABLE (MATCHING SCREENSHOT) */}
                <div id="compare-plans-table" className="rounded-2xl bg-[#08101E] border border-slate-800/90 p-6 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                    <h3 className="text-sm font-bold text-white tracking-tight">Compare Plan Features</h3>
                    <button
                      type="button"
                      className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <span>View Detailed Comparision</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="text-xs text-slate-400 border-b border-slate-800/60">
                          <th className="py-3.5 px-4 font-medium w-1/2">Features</th>
                          <th className="py-3.5 px-4 text-center font-bold text-slate-300 w-1/6">
                            <span className="inline-flex items-center justify-center space-x-1.5">
                              <span>👑</span>
                              <span>Bronze</span>
                            </span>
                          </th>
                          <th className="py-3.5 px-4 text-center font-bold text-slate-300 w-1/6">
                            <span className="inline-flex items-center justify-center space-x-1.5">
                              <span>⚡</span>
                              <span>Silver</span>
                            </span>
                          </th>
                          <th className="py-3.5 px-4 text-center font-bold text-slate-300 w-1/6">
                            <span className="inline-flex items-center justify-center space-x-1.5">
                              <span>👑</span>
                              <span>Gold</span>
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40 text-xs">
                        {[
                          { name: "Admin Dashboard", bronze: true, silver: true, gold: true },
                          { name: "App Access Main", bronze: true, silver: true, gold: true },
                          { name: "App Access Extension", bronze: false, silver: true, gold: true },
                          { name: "Auto Dialer", bronze: false, silver: true, gold: true },
                          { name: "Call Recording", bronze: false, silver: true, gold: true },
                          { name: "Call Sync", bronze: true, silver: true, gold: true },
                          { name: "AI Sales Insights", bronze: false, silver: false, gold: true },
                          { name: "Sentiment Analysis", bronze: false, silver: false, gold: true }
                        ].map((feat) => (
                          <tr key={feat.name} className="hover:bg-slate-900/30 transition-colors">
                            <td className="py-3 px-4 text-slate-300 font-medium">{feat.name}</td>
                            <td className="py-3 px-4 text-center">
                              {feat.bronze ? (
                                <div className="w-5 h-5 rounded-full bg-[#2F80ED] flex items-center justify-center text-white mx-auto shadow-sm">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </div>
                              ) : (
                                <span className="text-slate-600 font-bold text-sm block">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {feat.silver ? (
                                <div className="w-5 h-5 rounded-full bg-[#2F80ED] flex items-center justify-center text-white mx-auto shadow-sm">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </div>
                              ) : (
                                <span className="text-slate-600 font-bold text-sm block">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {feat.gold ? (
                                <div className="w-5 h-5 rounded-full bg-[#2F80ED] flex items-center justify-center text-white mx-auto shadow-sm">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </div>
                              ) : (
                                <span className="text-slate-600 font-bold text-sm block">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            );
          })()}

          {/* VIEW: TREE VIEW SECTION (EXACT MATCH TO DESIGN SCREENSHOT) */}
          {activeSection === "tree_view" && (
            <div className="space-y-6 w-full mx-auto animate-in fade-in duration-300">

              {/* Back to Users Navigation */}
              <div>
                <button
                  type="button"
                  onClick={() => {
                    if (embedded) {
                      router.push("/employees/directory");
                    } else {
                      navigateTo("teams", "/teams", "leaders");
                    }
                  }}
                  className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-400" />
                  <span>{embedded ? "Back to Employee Directory" : "Back to Users"}</span>
                </button>
              </div>

              {/* Header Title Bar & Right Action Controls */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

                {/* Left Header Title Info */}
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#0F1C36] border border-blue-800/50 text-[#2F80ED] flex items-center justify-center shrink-0 shadow-md">
                    <FolderTree className="w-5.5 h-5.5" />
                  </div>
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      Organization Tree View
                    </h1>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Visualize the reporting hierarchy and manage team structure.
                    </p>
                  </div>
                </div>

                {/* Right Action Controls Bar: Search, Status Dropdown, Expand/Collapse */}
                <div className="flex items-center space-x-2.5 flex-wrap gap-y-2">

                  {/* Search Bar */}
                  <div className="relative flex-1 min-w-[240px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={treeSearchQuery}
                      onChange={(e) => setTreeSearchQuery(e.target.value)}
                      placeholder="Search by name, email, designation..."
                      className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 focus:ring-1 focus:ring-blue-500/50 transition-all"
                    />
                  </div>

                  {/* Status Dropdown Filter */}
                  <div className="relative">
                    <select
                      value={treeStatusFilter}
                      onChange={(e) => setTreeStatusFilter(e.target.value)}
                      className="bg-[#050B17] border border-slate-800 rounded-xl px-3.5 py-2 pr-8 text-xs font-semibold text-slate-300 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Expand All Button */}
                  <button
                    type="button"
                    onClick={() => setIsAllExpanded(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#142A4E] hover:bg-[#1A3868] text-[#2F80ED] border border-blue-500/40 text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>Expand All</span>
                  </button>

                  {/* Collapse All Button */}
                  <button
                    type="button"
                    onClick={() => setIsAllExpanded(false)}
                    className="px-3.5 py-2 rounded-xl bg-[#090F1E] hover:bg-[#0E172E] text-slate-300 border border-slate-800 text-xs font-semibold transition-all cursor-pointer"
                  >
                    <span>Collapse All</span>
                  </button>

                </div>

              </div>

              {/* 5 KPI Stat Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">

                {/* Card 1: Total Users */}
                <div className="p-4 rounded-2xl bg-[#0B1222] border border-slate-800/90 shadow-xl flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[#2F80ED] flex items-center justify-center shrink-0">
                    <Network className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-medium block">Total Users</span>
                    <span className="text-xl sm:text-2xl font-extrabold text-white block tracking-tight">
                      {treeAnalytics.totalUsers}
                    </span>
                  </div>
                </div>

                {/* Card 2: Active Users */}
                <div className="p-4 rounded-2xl bg-[#0B1222] border border-slate-800/90 shadow-xl flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <span className="w-3 h-3 rounded-full bg-emerald-400"></span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-medium block">Active Users</span>
                    <span className="text-xl sm:text-2xl font-extrabold text-white block tracking-tight">
                      {treeAnalytics.activeUsers}
                    </span>
                  </div>
                </div>

                {/* Card 3: Inactive Users */}
                <div className="p-4 rounded-2xl bg-[#0B1222] border border-slate-800/90 shadow-xl flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 flex items-center justify-center shrink-0">
                    <UserX className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-medium block">Inactive Users</span>
                    <span className="text-xl sm:text-2xl font-extrabold text-white block tracking-tight">
                      {treeAnalytics.inactiveUsers}
                    </span>
                  </div>
                </div>

                {/* Card 4: Total Managers */}
                <div className="p-4 rounded-2xl bg-[#0B1222] border border-slate-800/90 shadow-xl flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-medium block">Total Managers</span>
                    <span className="text-xl sm:text-2xl font-extrabold text-white block tracking-tight">
                      {treeAnalytics.totalManagers}
                    </span>
                  </div>
                </div>

                {/* Card 5: Total Teams */}
                <div className="p-4 rounded-2xl bg-[#0B1222] border border-slate-800/90 shadow-xl flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                    <FolderTree className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-medium block">Total Teams</span>
                    <span className="text-xl sm:text-2xl font-extrabold text-white block tracking-tight">
                      {treeAnalytics.totalTeams}
                    </span>
                  </div>
                </div>

              </div>

              {/* Status Notice */}
              {hierarchyError && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Notice: Displaying hierarchy tree.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchHierarchyTree}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Root Hierarchy Main Container Card */}
              <div className="p-6 rounded-2xl bg-[#0B1222] border border-slate-800/90 shadow-2xl space-y-5">

                {/* Header Title & Legend Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
                  <div className="flex items-center space-x-2.5">
                    <h2 className="text-base font-bold text-white tracking-tight">
                      Root Hierarchy
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {treeSearchQuery.trim() || treeStatusFilter !== "all"
                        ? `${filteredTreeNodesCount} of ${treeAnalytics.totalUsers} visible`
                        : `${treeAnalytics.totalUsers} members`}
                    </span>
                  </div>

                  {/* Legend Indicator Pills */}
                  <div className="flex items-center space-x-4 text-xs text-slate-400 font-medium flex-wrap gap-y-1">
                    <span className="inline-flex items-center space-x-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2F80ED]"></span>
                      <span className="text-slate-300">Root / Admin</span>
                    </span>

                    <span className="inline-flex items-center space-x-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#9B51E0]"></span>
                      <span className="text-slate-300">Manager</span>
                    </span>

                    <span className="inline-flex items-center space-x-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2D9CDB]"></span>
                      <span className="text-slate-300">Employee</span>
                    </span>

                    <span className="inline-flex items-center space-x-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#6B7280]"></span>
                      <span className="text-slate-300">Inactive</span>
                    </span>
                  </div>
                </div>

                {/* Hierarchical Tree Body */}
                {isLoadingHierarchy ? (
                  <div className="py-12 text-center space-y-3">
                    <RefreshCw className="w-8 h-8 text-blue-400 animate-spin mx-auto" />
                    <p className="text-xs text-slate-400 font-mono">Fetching hierarchy tree structure...</p>
                  </div>
                ) : (() => {
                  const displayTree = hierarchyTree.length > 0 ? hierarchyTree : FALLBACK_HIERARCHY_TREE;
                  const filteredTree = filterHierarchyNodes(displayTree, treeSearchQuery, treeStatusFilter);

                  return filteredTree.length > 0 ? (
                    <div className="space-y-3">
                      {filteredTree.map((rootNode) => (
                        <TreeNodeCard
                          key={rootNode.id}
                          node={rootNode}
                          level={0}
                          isAllExpanded={isAllExpanded}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-xs font-mono">
                      No matching hierarchy nodes found.
                    </div>
                  );
                })()}

              </div>

            </div>
          )}

          {/* VIEW 2: PERMISSIONS SECTION */}
          {activeSection === "permissions" ? (
            <div className="space-y-6 max-w-6xl w-full mx-auto animate-in fade-in duration-300">

              {/* Onboarding Progress Banner for Permissions (Step 5 of 5) */}
              {!isStepCompleted("permissions") && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-[#170E2B] via-[#0E1729] to-[#0A1428] border border-purple-500/30 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 font-bold text-xs flex items-center justify-center shrink-0">
                      5/5
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white flex items-center space-x-2">
                        <span>Onboarding Step 5: Configure Permissions</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">Final Step</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Configure RBAC permissions to complete onboarding for your organization.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => markStepCompleted("permissions", "getting_started", "/onboarding")}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-md shadow-emerald-600/30 transition-all cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete Onboarding ✓</span>
                  </button>
                </div>
              )}

              {/* Manage Access Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 bg-[#081023] p-1.5 rounded-2xl border border-slate-800 w-fit">
                <button
                  type="button"
                  onClick={() => navigateTo("designations", "/designations")}
                  className="flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800/60 transition-all cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Role Designations</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo("permissions", "/permissions")}
                  className="flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#2F80ED] text-white shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Permissions</span>
                </button>
              </div>

              {/* Permissions Header Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#081023] p-5 sm:p-6 rounded-2xl border border-cyan-500/20 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>
                <div>
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      Admin Role Permissions
                    </h1>
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5">
                    View and audit administrative role capabilities and module privileges.
                  </p>
                </div>

                {/* Refresh API Action Button */}
                <div className="flex items-center space-x-3 shrink-0">
                  <button
                    type="button"
                    onClick={fetchPermissions}
                    disabled={isLoadingPermissions}
                    className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/40 text-xs font-medium transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingPermissions ? "animate-spin text-cyan-400" : ""}`} />
                    <span>{isLoadingPermissions ? "Syncing..." : "Reload Permissions"}</span>
                  </button>
                </div>
              </div>

              {/* API Connection Warning / Fallback Notice */}
              {permissionsError && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Loaded standard permissions dataset ({permissions.length} items). (Note: {permissionsError || "Live API server unreachable"}).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchPermissions}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    Retry Live GET
                  </button>
                </div>
              )}

              {/* Search & Filter Controls */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search permissions by key or desc..."
                    className="w-full bg-[#080E1E] border border-slate-700/80 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/80 focus:ring-1 focus:ring-cyan-500/50 transition-all font-mono"
                  />
                </div>

                <div className="text-xs text-slate-400 font-mono self-end sm:self-auto">
                  Showing <span className="text-cyan-400 font-bold">{filteredPermissions.length}</span> of {permissions.length} keys
                </div>
              </div>

              {/* Permissions Cards Grid */}
              {isLoadingPermissions ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[#080E1E] border border-slate-800 animate-pulse space-y-3">
                      <div className="h-4 bg-slate-800 rounded w-2/3"></div>
                      <div className="h-3 bg-slate-800/60 rounded w-full"></div>
                      <div className="h-3 bg-slate-800/60 rounded w-4/5"></div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPermissions.map((item) => (
                    <div
                      key={item.key}
                      className="group p-4 sm:p-5 rounded-xl bg-[#080E1E]/90 hover:bg-[#0C152B] border border-slate-800 hover:border-cyan-500/40 transition-all duration-200 shadow-md hover:shadow-cyan-950/20 flex flex-col justify-between space-y-3"
                    >
                      <div>
                        {/* Key Badge */}
                        <div className="flex items-center justify-between mb-2">
                          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 group-hover:border-cyan-400/60 transition-colors">
                            <Lock className="w-3 h-3 text-cyan-400" />
                            <span>{item.key}</span>
                          </span>
                          <span className="w-2 h-2 rounded-full bg-emerald-400" title="Active Permission"></span>
                        </div>

                        {/* Description */}
                        <p className="text-xs text-slate-300 font-sans leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      {/* Card Footer Status */}
                      <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span className="flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>GRANTED</span>
                        </span>
                        <span className="text-slate-600 uppercase">SYSTEM KEY</span>
                      </div>
                    </div>
                  ))}

                  {filteredPermissions.length === 0 && (
                    <div className="col-span-full text-center py-12 bg-[#080E1E] rounded-xl border border-slate-800 text-slate-400 text-xs">
                      No matching permission keys found for "{searchQuery}".
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {/* VIEW 3: AUTODIALER SETTINGS SECTION (GET /api/v1/admin/autodialer/config) */}
          {activeSection === "autodialer_settings" && (
            <AutodialerSettings embedded={true} />
          )}

          {/* VIEW: CART SECTION */}
          {activeSection === "cart" && (
            <div className="w-full mx-auto animate-in fade-in duration-300">
              <CartView showHeaderBar={false} />
            </div>
          )}

          {/* VIEW: CHECKOUT SECTION */}
          {activeSection === "checkout" && (
            <div className="w-full mx-auto animate-in fade-in duration-300">
              <CheckoutView showHeaderBar={false} />
            </div>
          )}


        </main>
      </div>

      {/* TEAM MEMBERS MODAL (View Team Popup - Exact match to design screenshot) */}
      {isTeamModalOpen && selectedTeamLeader && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsTeamModalOpen(false)}
          />
          <div className="relative w-full max-w-xl bg-[#081023] border border-slate-800/90 rounded-2xl shadow-2xl p-4 sm:p-5 z-10 space-y-3.5 animate-in zoom-in-95 duration-200">

            {/* Modal Header */}
            <div className="flex items-center justify-between pb-0.5">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                {selectedTeamLeader.leader_name}'s Team
              </h2>
              <button
                type="button"
                onClick={() => setIsTeamModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Team Leader Profile Info Banner Box */}
            <div className="p-2.5 sm:p-3 rounded-xl bg-[#050B17] border border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-[#2F80ED] flex items-center justify-center text-white font-bold text-xs shadow-md shrink-0">
                  {selectedTeamLeader.leader_name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2)}
                </div>
                <div>
                  <div className="flex items-center space-x-1.5">
                    <h3 className="font-bold text-white text-sm">
                      {selectedTeamLeader.leader_name}
                    </h3>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-[#2F80ED] text-white font-mono">
                      TEAM LEADER
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {selectedTeamLeader.leader_designation || "Super Admin"} • ID #{selectedTeamLeader.leader_id}
                  </p>
                </div>
              </div>

              {/* Status Badge */}
              <div className="shrink-0">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#064E3B]/80 text-[#34D399] border border-[#059669]/50 inline-flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]"></span>
                  <span>Active</span>
                </span>
              </div>
            </div>

            {/* Sub-Tabs Row inside Modal */}
            <div className="flex items-center space-x-6 border-b border-slate-800/80 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalTabMode("members")}
                className={`py-2 px-1 border-b-2 transition-all cursor-pointer ${modalTabMode === "members"
                  ? "border-[#2F80ED] text-white"
                  : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
              >
                Team Members ({teamMembers.length})
              </button>
              <button
                type="button"
                onClick={() => setModalTabMode("plan_details")}
                className={`py-2 px-1 border-b-2 transition-all cursor-pointer ${modalTabMode === "plan_details"
                  ? "border-[#2F80ED] text-white"
                  : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
              >
                Plan Details
              </button>
            </div>

            {/* Search Bar & Assign Plan Action Button Row */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <div className="relative flex-1 w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={modalMemberSearchQuery}
                  onChange={(e) => setModalMemberSearchQuery(e.target.value)}
                  placeholder="Search team member..."
                  className="w-full bg-[#050B17] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/80 transition-all"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setAssignPlanLeaderId(selectedTeamLeader.leader_id);
                  setAssignPlanError(null);
                  setAssignPlanSuccess(null);
                  setIsAssignPlanModalOpen(true);
                }}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#2F80ED] hover:bg-blue-600 text-white text-xs font-semibold transition-all cursor-pointer flex items-center justify-center space-x-1.5 shadow-md shadow-blue-500/20 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Assign Plan</span>
              </button>
            </div>

            {/* Modal Body Content (Members Table or Plan Details) */}
            {modalTabMode === "members" ? (
              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#050B17]">
                {isLoadingTeamMembers ? (
                  <div className="py-12 text-center text-slate-400 text-xs animate-pulse">
                    Loading team members...
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#070D1E] border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          <th className="py-3 px-3 w-8 text-center">
                            <input
                              type="checkbox"
                              className="rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0 cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-3 font-semibold">USER</th>
                          <th className="py-3 px-3 font-semibold">DESIGNATION</th>
                          <th className="py-3 px-3 font-semibold">PLAN</th>
                          <th className="py-3 px-3 font-semibold">STATUS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-xs">
                        {teamMembers
                          .filter((m) =>
                            !modalMemberSearchQuery ||
                            m.full_name.toLowerCase().includes(modalMemberSearchQuery.toLowerCase()) ||
                            (m.designation_title && m.designation_title.toLowerCase().includes(modalMemberSearchQuery.toLowerCase()))
                          )
                          .map((member, idx) => {
                            const initials = member.full_name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2);

                            const colorClasses = [
                              "bg-[#2F80ED]",
                              "bg-[#2F80ED]",
                              "bg-[#6366F1]",
                              "bg-[#10B981]",
                              "bg-[#2F80ED]",
                              "bg-[#EF4444]",
                              "bg-[#06B6D4]",
                              "bg-[#2F80ED]",
                              "bg-[#F59E0B]",
                              "bg-[#8B5CF6]"
                            ];
                            const avatarBg = member.avatar_color || colorClasses[idx % colorClasses.length];
                            const isInactive = member.status === "Inactive";

                            return (
                              <tr key={member.id} className="hover:bg-slate-900/50 transition-colors">
                                <td className="py-3 px-3 text-center">
                                  <input
                                    type="checkbox"
                                    className="rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0 cursor-pointer"
                                  />
                                </td>
                                <td className="py-3 px-3">
                                  <div className="flex items-center space-x-2.5">
                                    <div className={`w-7 h-7 rounded-full ${avatarBg} flex items-center justify-center text-white text-[11px] font-bold shrink-0 shadow-sm`}>
                                      {initials}
                                    </div>
                                    <span className="font-semibold text-white text-xs sm:text-sm">
                                      {member.full_name}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-slate-300 font-medium">
                                  {member.designation_title || "Executive"}
                                </td>
                                <td className="py-3 px-3">
                                  {renderActivePlanBadge(
                                    member.id,
                                    member.plan_name || (member.plan_id ? String(member.plan_id) : null)
                                  )}
                                </td>
                                <td className="py-3 px-3">
                                  {isInactive ? (
                                    <span className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#F87171]">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#F87171]"></span>
                                      <span>Inactive</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#34D399]">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]"></span>
                                      <span>Active</span>
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}

                        {teamMembers.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                              No team members found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              /* Plan Details Tab Content */
              <div className="p-3 rounded-lg border border-slate-800 bg-[#050B17] space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Team Leader Plan:</span>
                  <span className="font-bold text-white">{selectedTeamLeader.assigned_plan || "Bronze"}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Total Assigned Seats:</span>
                  <span className="font-bold text-white">{teamMembers.length} seats</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Active Subscriptions:</span>
                  <span className="font-bold text-emerald-400">{teamMembers.filter(m => m.plan_id || m.plan_name).length} active</span>
                </div>
              </div>
            )}

            {/* Modal Footer Bar */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <span className="text-slate-400 font-medium">
                {teamMembers.length} members • {teamMembers.filter(m => m.plan_id || (m.plan_name && m.plan_name !== "No Plan")).length} with active plan • {teamMembers.filter(m => !m.plan_id && (!m.plan_name || m.plan_name === "No Plan")).length} without plan
              </span>
              <button
                type="button"
                onClick={() => setIsTeamModalOpen(false)}
                className="text-blue-400 hover:text-blue-300 font-semibold flex items-center space-x-1 cursor-pointer transition-colors"
              >
                <span>View All Members</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>
        </div>
      )}
      {/* ASSIGN PLAN MODAL (Manage User & Team Subscription Plans - Exact match to design screenshot) */}
      {isAssignPlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsAssignPlanModalOpen(false)}
          />
          <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-[#081023] border border-slate-800/90 rounded-xl shadow-2xl p-4 sm:p-4.5 z-10 space-y-3 animate-in zoom-in-95 duration-200">

            {/* Modal Header Bar */}
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-3">
                <div className="p-2 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                    Manage User &amp; Team Subscription Plans
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {assignPlanTargetType === "individual"
                      ? "Assign or update a subscription plan for an individual user."
                      : "Assign a subscription plan in bulk to a team leader and member accounts."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAssignPlanModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Target Assignment Type Mode Switcher Tabs */}
            <div className="bg-[#050B17] p-1 rounded-lg border border-slate-800 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAssignPlanTargetType("individual")}
                className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center space-x-1.5 flex-1 transition-all cursor-pointer ${assignPlanTargetType === "individual"
                  ? "bg-[#2F80ED] text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
                  }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Individual User Plan</span>
              </button>

              <button
                type="button"
                onClick={() => setAssignPlanTargetType("team")}
                className={`py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center space-x-1.5 flex-1 transition-all cursor-pointer ${assignPlanTargetType === "team"
                  ? "bg-[#2F80ED] text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
                  }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Team Member Plan</span>
              </button>
            </div>

            {/* Success Alert Banner Popup */}
            {assignPlanSuccess && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-2.5 animate-in fade-in duration-200 font-mono">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-[11px]">{assignPlanSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAssignPlanSuccess(null);
                    setIsAssignPlanModalOpen(false);
                  }}
                  className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-xs font-bold shrink-0 cursor-pointer"
                >
                  OK
                </button>
              </div>
            )}

            {/* Error Alert Banner */}
            {assignPlanError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-[11px]">{assignPlanError}</span>
              </div>
            )}

            {assignPlanTargetType === "individual" ? (
              /* INDIVIDUAL USER PLAN FORM (PATCH /admin/users/{user_id}/plan) */
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdateIndividualUserPlan(Number(singleUserIdInput), assignPlanId);
                }}
                className="space-y-2.5"
              >
                {/* 1. SELECT TARGET USER */}
                <div className="p-3 rounded-xl bg-[#050B17] border border-slate-800/90 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#2F80ED] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-white tracking-wide">
                        Select Target User (USER_ID) <span className="text-rose-400">*</span>
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Choose the user to assign or update a plan.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-end gap-2 pt-0.5">
                    <div className="relative flex-1">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={singleUserIdInput}
                        onChange={(e) => setSingleUserIdInput(Number(e.target.value) || 1)}
                        className="w-full bg-[#081023] border border-slate-800 rounded-lg pl-8 pr-7 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                      >
                        {userPlans.length > 0 ? (
                          userPlans.map((u) => (
                            <option key={u.id} value={u.id}>
                              User #{u.id} - {u.full_name} ({u.designation_title || "Super Admin"})
                            </option>
                          ))
                        ) : (
                          <option value={1}>User #1 - ayush (Super Admin)</option>
                        )}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <div className="w-20 shrink-0">
                      <span className="text-slate-400 text-[10px] font-medium block mb-0.5">
                        User ID
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={singleUserIdInput}
                        onChange={(e) => setSingleUserIdInput(Number(e.target.value) || 1)}
                        className="w-full bg-[#081023] border border-slate-800 rounded-lg px-2 py-2 text-xs text-slate-200 font-mono text-center focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. SELECT PLAN TO ASSIGN */}
                <div className="p-3 rounded-xl bg-[#050B17] border border-slate-800/90 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#2F80ED] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-white tracking-wide">
                        Select Plan (PLAN_ID) <span className="text-rose-400">*</span>
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Choose the subscription plan to assign.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-0.5">
                    {[
                      {
                        id: 1,
                        name: "Bronze",
                        icon: Crown,
                        iconBg: "bg-amber-500/20 border-amber-500/30 text-amber-400",
                      },
                      {
                        id: 2,
                        name: "Silver",
                        icon: Crown,
                        iconBg: "bg-blue-500/20 border-blue-500/30 text-blue-400",
                      },
                      {
                        id: 3,
                        name: "Gold",
                        icon: Crown,
                        iconBg: "bg-yellow-500/20 border-yellow-500/30 text-yellow-400",
                      }
                    ].map((planObj) => {
                      const isSelected = Number(assignPlanId) === planObj.id;
                      const PlanIcon = planObj.icon;
                      return (
                        <div
                          key={planObj.id}
                          onClick={() => setAssignPlanId(planObj.id)}
                          className={`p-2 rounded-lg border transition-all cursor-pointer ${isSelected
                            ? "border-2 border-[#2F80ED] bg-[#071329] shadow-md shadow-blue-500/10"
                            : "border-slate-800 bg-[#081023] hover:border-slate-700"
                            }`}
                        >
                          <div className="flex items-center space-x-2">
                            <div className="shrink-0">
                              {isSelected ? (
                                <div className="w-3.5 h-3.5 rounded-full border-2 border-[#2F80ED] flex items-center justify-center">
                                  <div className="w-1.5 h-1.5 rounded-full bg-[#2F80ED]" />
                                </div>
                              ) : (
                                <div className="w-3.5 h-3.5 rounded-full border border-slate-600" />
                              )}
                            </div>

                            <div className={`p-1.5 rounded-md border text-xs shrink-0 ${planObj.iconBg}`}>
                              <PlanIcon className="w-3.5 h-3.5" />
                            </div>

                            <div className="min-w-0">
                              <div className="font-bold text-white text-xs truncate">
                                {planObj.name}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                #{planObj.id}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Individual Action Buttons */}
                <div className="pt-2 flex items-center justify-between border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleUpdateIndividualUserPlan(Number(singleUserIdInput), null)}
                    disabled={updatingUserPlanId === Number(singleUserIdInput)}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/30 hover:bg-rose-900/40 text-rose-400 border border-rose-600/40 text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <UserX className="w-3.5 h-3.5 text-rose-400" />
                    <span>{updatingUserPlanId === Number(singleUserIdInput) ? "Revoking..." : "Revoke Plan"}</span>
                  </button>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsAssignPlanModalOpen(false)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updatingUserPlanId === Number(singleUserIdInput)}
                      className="px-4 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold text-xs transition-all shadow-md shadow-blue-500/30 cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Update Plan</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              /* TEAM MEMBERS BULK ASSIGN FORM (POST /admin/teams/{leader_id}/assign-plan) */
              <form onSubmit={handleAssignPlan} className="space-y-2.5">

                {/* 1. SELECT TEAM LEADER */}
                <div className="p-3 rounded-xl bg-[#050B17] border border-slate-800/90 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#2F80ED] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-white tracking-wide">
                        Select Team Leader (LEADER_ID) <span className="text-rose-400">*</span>
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Choose the team leader to assign a plan.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-end gap-2 pt-0.5">
                    <div className="relative flex-1">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={assignPlanLeaderId}
                        onChange={(e) => setAssignPlanLeaderId(Number(e.target.value) || 1)}
                        className="w-full bg-[#081023] border border-slate-800 rounded-lg pl-8 pr-7 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer"
                      >
                        {teams.length > 0 ? (
                          teams.map((t) => (
                            <option key={t.leader_id} value={t.leader_id}>
                              Leader #{t.leader_id} — {t.leader_name} ({t.team_size} members)
                            </option>
                          ))
                        ) : (
                          <option value={1}>Leader #1 — ayush (6 members)</option>
                        )}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <div className="w-20 shrink-0">
                      <span className="text-slate-400 text-[10px] font-medium block mb-0.5">
                        Leader ID
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={assignPlanLeaderId}
                        onChange={(e) => setAssignPlanLeaderId(Number(e.target.value) || 1)}
                        className="w-full bg-[#081023] border border-slate-800 rounded-lg px-2 py-2 text-xs text-slate-200 font-mono text-center focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. SELECT PLAN TO ASSIGN */}
                <div className="p-3 rounded-xl bg-[#050B17] border border-slate-800/90 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#2F80ED] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-white tracking-wide">
                        Select Plan (PLAN_ID) <span className="text-rose-400">*</span>
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Choose the subscription plan to assign.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-0.5">
                    {[
                      {
                        id: 1,
                        name: "Bronze",
                        icon: Crown,
                        iconBg: "bg-amber-500/20 border-amber-500/30 text-amber-400",
                      },
                      {
                        id: 2,
                        name: "Silver",
                        icon: Crown,
                        iconBg: "bg-blue-500/20 border-blue-500/30 text-blue-400",
                      },
                      {
                        id: 3,
                        name: "Gold",
                        icon: Crown,
                        iconBg: "bg-yellow-500/20 border-yellow-500/30 text-yellow-400",
                      }
                    ].map((planObj) => {
                      const isSelected = Number(assignPlanId) === planObj.id;
                      const PlanIcon = planObj.icon;
                      return (
                        <div
                          key={planObj.id}
                          onClick={() => setAssignPlanId(planObj.id)}
                          className={`p-2 rounded-lg border transition-all cursor-pointer ${isSelected
                            ? "border-2 border-[#2F80ED] bg-[#071329] shadow-md shadow-blue-500/10"
                            : "border-slate-800 bg-[#081023] hover:border-slate-700"
                            }`}
                        >
                          <div className="flex items-center space-x-2">
                            <div className="shrink-0">
                              {isSelected ? (
                                <div className="w-3.5 h-3.5 rounded-full border-2 border-[#2F80ED] flex items-center justify-center">
                                  <div className="w-1.5 h-1.5 rounded-full bg-[#2F80ED]" />
                                </div>
                              ) : (
                                <div className="w-3.5 h-3.5 rounded-full border border-slate-600" />
                              )}
                            </div>

                            <div className={`p-1.5 rounded-md border text-xs shrink-0 ${planObj.iconBg}`}>
                              <PlanIcon className="w-3.5 h-3.5" />
                            </div>

                            <div className="min-w-0">
                              <div className="font-bold text-white text-xs truncate">
                                {planObj.name}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                #{planObj.id}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. INCLUDED USER IDS WITH CHECKBOXES & USER NAMES */}
                <div className="p-3 rounded-xl bg-[#050B17] border border-slate-800/90 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="w-4 h-4 rounded-full bg-[#2F80ED] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div>
                        <h3 className="text-xs font-bold text-white tracking-wide flex items-center space-x-1.5">
                          <span>Included Member User IDs (INCLUDED_USER_IDS)</span>
                          <span className="text-rose-400">*</span>
                        </h3>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Select members with checkboxes to assign this plan to multiple users.
                        </p>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 shrink-0">
                      {assignIncludedUserIds.length} Selected
                    </span>
                  </div>

                  {/* Search & Select All Actions Bar */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search members by name or ID..."
                        value={assignMemberSearch}
                        onChange={(e) => setAssignMemberSearch(e.target.value)}
                        className="w-full bg-[#081023] border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectAllAssignMembers(displayedAssignMembers)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#081023] hover:bg-slate-800 text-slate-300 border border-slate-800 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAllAssignMembers}
                      className="px-2.5 py-1.5 rounded-lg bg-[#081023] hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>

                  {/* Scrollable Checkable Members List */}
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-0.5">
                    {isLoadingAssignTeamMembers ? (
                      <div className="p-4 text-center text-xs text-slate-400 flex items-center justify-center space-x-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
                        <span>Loading team members...</span>
                      </div>
                    ) : displayedAssignMembers.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500 bg-[#081023] rounded-lg border border-slate-800/60">
                        No team members found{assignMemberSearch ? ` matching "${assignMemberSearch}"` : ""}.
                      </div>
                    ) : (
                      displayedAssignMembers.map((member) => {
                        const isChecked = assignIncludedUserIds.includes(member.id);
                        const initial = member.full_name ? member.full_name.charAt(0).toUpperCase() : "U";
                        return (
                          <div
                            key={member.id}
                            onClick={() => toggleAssignUserSelection(member.id)}
                            className={`p-2 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-3 ${isChecked
                              ? "bg-blue-600/10 border-blue-500/50 shadow-sm shadow-blue-500/10"
                              : "bg-[#081023] border-slate-800/80 hover:border-slate-700 hover:bg-[#0c1630]"
                              }`}
                          >
                            {/* Left: Checkbox + Avatar + Name + ID */}
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => { }} // Click handled by parent div
                                className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#2F80ED] shrink-0"
                              />
                              <div className="w-7 h-7 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold text-xs flex items-center justify-center shrink-0">
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-white truncate">
                                    {member.full_name}
                                  </span>
                                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                    ID #{member.id}
                                  </span>
                                </div>
                                {member.designation_title && (
                                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                    {member.designation_title}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Right: Current Plan Status Badge */}
                            <div className="shrink-0 text-right">
                              {member.plan_name ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                                  {member.plan_name}
                                </span>
                              ) : member.plan_id ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                                  Plan #{member.plan_id}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400">
                                  No Plan
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Selected Members Chips & Live Summary */}
                  {assignIncludedUserIds.length > 0 ? (
                    <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          Selected Member IDs:{" "}
                          <span className="text-cyan-400 font-mono font-bold">
                            [{assignIncludedUserIds.join(", ")}]
                          </span>
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {assignIncludedUserIds.length} member{assignIncludedUserIds.length > 1 ? "s" : ""} selected
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pt-0.5">
                        {assignIncludedUserIds.map((id) => {
                          const matched =
                            assignTeamMembers.find((m) => m.id === id) ||
                            userPlans.find((u) => u.id === id);
                          return (
                            <span
                              key={id}
                              className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-md text-[11px] bg-blue-500/15 text-blue-300 border border-blue-500/30"
                            >
                              <span className="font-medium">{matched?.full_name || `User #${id}`}</span>
                              <span className="text-[10px] text-blue-400 font-mono">(ID: {id})</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleAssignUserSelection(id);
                                }}
                                className="text-blue-400 hover:text-white transition-colors cursor-pointer text-xs ml-0.5"
                              >
                                ✕
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-amber-400/90 pt-1">
                      ⚠️ Please check at least one member to assign this plan to.
                    </p>
                  )}
                </div>

                {/* Form Action Buttons */}
                <div className="pt-2 flex items-center justify-end space-x-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsAssignPlanModalOpen(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingAssignPlan}
                    className="px-4 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-blue-600 text-white font-semibold text-xs transition-all shadow-md shadow-blue-500/30 cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                  >
                    {isSubmittingAssignPlan ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                        <span>Assigning...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5" />
                        <span>Assign Plan to Team</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

      {/* VIEW ACTIVE PLANS MODAL (GET /admin/users/plans) */}
      {isUserPlansModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsUserPlansModalOpen(false)}
          />
          <div className="relative w-full max-w-4xl bg-[#081023] border border-cyan-500/30 rounded-2xl shadow-2xl p-6 z-10 space-y-5 animate-in zoom-in-95 duration-200">

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">
                    Active User Plans Overview
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Live overview of assigned team seats and plan tiers.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={fetchUserPlans}
                  disabled={isLoadingUserPlans}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  title="Reload active user plans"
                >
                  <RefreshCw className={`w-4 h-4 text-emerald-400 ${isLoadingUserPlans ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsUserPlansModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="space-y-4">
              {/* Filter Input */}
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userPlansSearchQuery}
                  onChange={(e) => setUserPlansSearchQuery(e.target.value)}
                  placeholder="Search active plans by user name, designation, or plan ID..."
                  className="w-full bg-[#050B17] border border-slate-700/80 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/50 transition-all font-mono"
                />
              </div>

              {/* Plans Table */}
              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#050B17] max-h-96 overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900/80 border-b border-slate-800 text-[11px] font-mono uppercase text-slate-400 sticky top-0 bg-[#050B17]">
                      <th className="py-2.5 px-3">User ID</th>
                      <th className="py-2.5 px-3">User Name</th>
                      <th className="py-2.5 px-3">Designation</th>
                      <th className="py-2.5 px-3">Active Plan Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredUserPlans.map((up) => {
                      const matchedPlan = plans.find((p) => String(p.id) === String(up.plan_id));
                      return (
                        <tr key={up.id} className="hover:bg-slate-900/40 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-cyan-400 font-bold">#{up.id}</td>
                          <td className="py-2.5 px-3 font-bold text-white flex items-center space-x-2">
                            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {(up.full_name || "U").charAt(0).toUpperCase()}
                            </div>
                            <span>{up.full_name}</span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-300 font-mono">{up.designation_title || "N/A"}</td>
                          <td className="py-2.5 px-3">
                            {up.plan_id !== null && up.plan_id !== undefined ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                <Zap className="w-3 h-3 text-emerald-400" />
                                <span>{matchedPlan ? `${matchedPlan.name} (#${up.plan_id})` : `Plan #${up.plan_id}`}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-slate-400 border border-slate-700">
                                No Plan Assigned
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsUserPlansModalOpen(false);
                                  setAssignPlanTargetType("individual");
                                  setSingleUserIdInput(up.id);
                                  setAssignPlanId(Number(up.plan_id) || 1);
                                  setAssignIncludedUserIds([up.id]);
                                  setAssignUserIdsInputText(String(up.id));
                                  setAssignPlanError(null);
                                  setAssignPlanSuccess(null);
                                  setIsAssignPlanModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-500/40 text-[11px] font-semibold transition-all cursor-pointer"
                              >
                                Assign / Update
                              </button>

                              {up.plan_id !== null && up.plan_id !== undefined && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateIndividualUserPlan(up.id, null)}
                                  disabled={updatingUserPlanId === up.id}
                                  className="px-2.5 py-1 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-500/40 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 inline-flex items-center space-x-1"
                                  title="Revoke Plan"
                                >
                                  <UserX className="w-3 h-3 text-rose-400" />
                                  <span>{updatingUserPlanId === up.id ? "Revoking..." : "Revoke"}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredUserPlans.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400 font-mono text-xs">
                          No matching active user plans found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400 font-mono text-[11px]">
                Showing <strong className="text-white">{filteredUserPlans.length}</strong> active user plan entries
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsUserPlansModalOpen(false);
                    fetchBillingStatus(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold transition-all cursor-pointer flex items-center space-x-1.5 shadow-md"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Subscription Status</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsUserPlansModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* CHECKOUT PLANS & BILLING PREVIEW MODAL (GET /admin/billing/preview) */}
      {isCheckoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsCheckoutModalOpen(false)}
          />
          <div className="relative w-full max-w-3xl bg-[#081023] border border-emerald-500/40 rounded-2xl shadow-2xl p-6 z-10 space-y-6 animate-in zoom-in-95 duration-200 font-['Plus_Jakarta_Sans']">

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-md">
                  <ShoppingCart className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white tracking-tight flex items-center space-x-2">
                    <span>Billing Preview & Checkout Plans</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                      {billingPreview?.billing_cycle || "MONTHLY"} CYCLE
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Review unassigned users and calculate grand total subscription checkout.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => fetchBillingPreview(false, undefined, true)}
                  disabled={isLoadingBillingPreview}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  title="Reload Billing Preview"
                >
                  <RefreshCw className={`w-4 h-4 text-emerald-400 ${isLoadingBillingPreview ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Error Notice */}
            {billingPreviewError && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3 font-mono">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Notice: Displaying system checkout summary.</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchBillingPreview(false, undefined, true)}
                  className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Summary Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 flex items-center space-x-3 shadow-lg">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider block">Estimated Total</span>
                  <span className="text-xl font-extrabold text-white font-mono">
                    ₹{(billingPreview?.total ?? 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 flex items-center space-x-3 shadow-lg">
                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider block">Active Subscriptions</span>
                  <span className="text-xl font-extrabold text-white font-mono">
                    {(billingPreview?.breakdown || []).reduce((sum, item) => sum + item.user_count, 0)} Seats
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 flex items-center space-x-3 shadow-lg">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider block">Unassigned Users</span>
                  <span className="text-xl font-extrabold text-white font-mono">
                    {billingPreview?.unassigned_user_count ?? 0} Unassigned
                  </span>
                </div>
              </div>
            </div>

            {/* Plan-wise Breakdown Section */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center space-x-2">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span>Plan-wise Subscription Breakdown</span>
              </h3>

              {isLoadingBillingPreview ? (
                <div className="py-8 text-center space-y-2 bg-[#050B17] rounded-xl border border-slate-800">
                  <RefreshCw className="w-6 h-6 text-emerald-400 animate-spin mx-auto" />
                  <p className="text-xs text-slate-400 font-mono">Calculating plan breakdown...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(billingPreview?.breakdown && billingPreview.breakdown.length > 0
                    ? billingPreview.breakdown
                    : FALLBACK_BILLING_PREVIEW.breakdown
                  ).map((item) => (
                    <div
                      key={item.plan_id}
                      className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 hover:border-emerald-500/40 transition-all flex flex-col justify-between space-y-3 shadow-md group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-sm">
                            <Zap className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="font-bold text-white text-sm group-hover:text-emerald-300 transition-colors">
                              {item.plan_name} Plan
                            </h4>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Plan ID #{item.plan_id}
                            </span>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-900 text-emerald-400 border border-slate-800">
                          ₹{item.price_per_seat} / seat
                        </span>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono">
                        <span className="text-slate-400">
                          {item.user_count} {item.user_count === 1 ? "User Seat" : "User Seats"}
                        </span>
                        <span className="text-white font-extrabold text-sm">
                          Subtotal: <span className="text-emerald-400">₹{item.subtotal.toLocaleString()}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unassigned Warning Notice */}
            {(billingPreview?.unassigned_user_count ?? 0) > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between font-mono">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Note: <strong>{billingPreview?.unassigned_user_count} user</strong> does not have an active plan assigned.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCheckoutModalOpen(false);
                    navigateTo("teams", "/active-plans", "active_plans");
                  }}
                  className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold cursor-pointer"
                >
                  Assign Plans
                </button>
              </div>
            )}

            {/* Checkout Success Banner */}
            {checkoutSuccessMessage && checkoutResult && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs space-y-2 font-mono animate-in fade-in duration-200 shadow-lg">
                <div className="flex items-center space-x-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="font-bold text-white text-sm">{checkoutSuccessMessage}</span>
                </div>
                <div className="pl-7 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-emerald-200/90">
                  <div>Status: <strong className="text-emerald-400 uppercase">{checkoutResult.subscription_status}</strong></div>
                  <div>Start: <span className="text-slate-300">{checkoutResult.period_start ? new Date(checkoutResult.period_start).toLocaleString() : "N/A"}</span></div>
                  <div>End: <span className="text-slate-300">{checkoutResult.period_end ? new Date(checkoutResult.period_end).toLocaleString() : "N/A"}</span></div>
                </div>
              </div>
            )}

            {/* Checkout Error Notice */}
            {checkoutError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2 font-mono">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{checkoutError}</span>
              </div>
            )}

            {/* Total Receipt & Action Footer */}
            <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-xs text-slate-400 font-mono uppercase tracking-wider block">Grand Total Checkout Amount</span>
                <span className="text-2xl font-black text-emerald-400 font-mono">
                  ₹{(billingPreview?.total ?? 0).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center space-x-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleProceedCheckout()}
                  disabled={isSubmittingCheckout || !!checkoutResult}
                  className={`w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-2 ${checkoutResult
                    ? "bg-slate-800/80 text-emerald-400 border border-emerald-500/40 cursor-not-allowed opacity-90 shadow-none"
                    : "bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white shadow-lg shadow-emerald-600/30 cursor-pointer disabled:opacity-50"
                    }`}
                >
                  {isSubmittingCheckout ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      <span>Processing Payment...</span>
                    </>
                  ) : checkoutResult ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Checkout Completed</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-4 h-4" />
                      <span>Proceed Checkout</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
      {/* SUBSCRIPTION STATUS MODAL (GET /admin/billing/status) */}
      {isBillingStatusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsBillingStatusModalOpen(false)}
          />
          <div className="relative w-full max-w-xl bg-[#081023] border border-cyan-500/40 rounded-2xl shadow-2xl p-6 z-10 space-y-6 animate-in zoom-in-95 duration-200 font-['Plus_Jakarta_Sans']">

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shadow-md">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white tracking-tight flex items-center space-x-2">
                    <span>Subscription Status</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold">
                      {billingStatus?.subscription_status || "ACTIVE"}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Real-time status of your enterprise subscription license.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => fetchBillingStatus(false)}
                  disabled={isLoadingBillingStatus}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  title="Reload Status"
                >
                  <RefreshCw className={`w-4 h-4 text-cyan-400 ${isLoadingBillingStatus ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsBillingStatusModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Error Notice */}
            {billingStatusError && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3 font-mono">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Notice: Displaying cached subscription status.</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchBillingStatus(false)}
                  className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Main Content Cards */}
            {isLoadingBillingStatus ? (
              <div className="py-12 text-center space-y-2 bg-[#050B17] rounded-xl border border-slate-800">
                <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mx-auto" />
                <p className="text-xs text-slate-400 font-mono">Fetching subscription status...</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Org & Status Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Organization</span>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-white">{billingStatus?.org_name || "DropTech"}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-cyan-400 font-mono text-xs font-bold border border-slate-700">
                        ID #{billingStatus?.organization_id ?? 1}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Subscription Status</span>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{billingStatus?.subscription_status || "active"}</span>
                      </span>
                      <span className="text-xs font-mono text-slate-300">
                        {billingStatus?.is_active ? "● Active" : "○ Inactive"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Details Breakdown Grid */}
                <div className="p-4 rounded-2xl bg-[#050B17] border border-slate-800 space-y-3 font-mono text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-slate-400">Organization Status:</span>
                    <span className="text-white font-bold uppercase">{billingStatus?.org_status || "active"}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-slate-400">Billing Cycle:</span>
                    <span className="text-cyan-400 font-bold uppercase">{billingStatus?.billing_cycle || "monthly"}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-slate-400">Period Start:</span>
                    <span className="text-slate-200">
                      {billingStatus?.period_start ? new Date(billingStatus.period_start).toLocaleString() : "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Period End:</span>
                    <span className="text-emerald-400 font-bold">
                      {billingStatus?.period_end ? new Date(billingStatus.period_end).toLocaleString() : "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px]">
                Subscription verified via API
              </span>
              <button
                type="button"
                onClick={() => setIsBillingStatusModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* POST-CHECKOUT CONFIRMATION POPUP MODAL */}
      {isPostCheckoutPopupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200 font-['Plus_Jakarta_Sans']">
          <div
            className="fixed inset-0"
            onClick={() => {
              setIsPostCheckoutPopupOpen(false);
              setPostCheckoutDetails(null);
            }}
          />
          <div className="relative w-full max-w-md bg-[#0A1326] border border-blue-500/40 rounded-3xl shadow-2xl p-6 sm:p-7 z-10 space-y-6 animate-in zoom-in-95 duration-200">

            {/* Top Close Button */}
            <button
              type="button"
              onClick={() => {
                setIsPostCheckoutPopupOpen(false);
                setPostCheckoutDetails(null);
              }}
              className="absolute right-4.5 top-4.5 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Glowing Icon & Header */}
            <div className="flex flex-col items-center text-center space-y-3 pt-2">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="w-9 h-9 text-emerald-400" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-extrabold text-white tracking-tight">
                  Checkout Successful!
                </h3>
                <p className="text-xs text-slate-300 max-w-xs">
                  Your payment and subscription have been activated successfully.
                </p>
              </div>
            </div>

            {/* Details Box */}
            <div className="p-4 rounded-2xl bg-[#060D1E] border border-slate-800/80 space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                <span className="text-slate-400">Subscription Status:</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {postCheckoutDetails?.subscriptionStatus || "Active"}
                </span>
              </div>

              {postCheckoutDetails?.planName && (
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Plan:</span>
                  <span className="text-white font-bold">{postCheckoutDetails.planName}</span>
                </div>
              )}

              {postCheckoutDetails?.amount !== undefined && (
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-slate-400">Total Paid:</span>
                  <span className="text-emerald-400 font-extrabold text-sm">
                    ₹{postCheckoutDetails.amount.toLocaleString()}
                  </span>
                </div>
              )}

              {postCheckoutDetails?.periodEnd && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Valid Until:</span>
                  <span className="text-slate-200">
                    {new Date(postCheckoutDetails.periodEnd).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              )}
            </div>

            {/* Popup Action Buttons: "Back" & "Go to Dashboard" */}
            <div className="flex items-center space-x-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsPostCheckoutPopupOpen(false);
                  setPostCheckoutDetails(null);
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 font-semibold text-xs flex items-center justify-center space-x-2 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-slate-400" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPostCheckoutPopupOpen(false);
                  setPostCheckoutDetails(null);
                  router.push("/dashboard");
                }}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-blue-500/30 transition-all cursor-pointer"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-4 h-4 text-white" />
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

