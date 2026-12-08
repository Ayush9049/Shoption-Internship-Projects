"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  Copy,
  Check,
  Layers,
  Key,
  Users,
  AlertCircle,
  SlidersHorizontal,
  ChevronRight,
  ChevronDown,
  X,
  GitBranch,
  LayoutGrid,
  CornerDownRight,
  User,
  UserCheck,
  Eye,
  Lock,
  RotateCcw,
} from "lucide-react";
import { AppShell } from "@/components/AppShell/AppShell";
import { useSession } from "@/lib/session";
import {
  getPermissions,
  getDesignations,
  getDesignationPermissions,
  updateDesignationPermissions,
  getHierarchyTree,
  getUserPermissions,
  updateUserPermissions,
  resetUserPermissions,
} from "@/lib/api";
import {
  PermissionItem,
  DesignationItem,
  DesignationWatchUserItem,
  PermissionWithScope,
  PermissionScope,
  OrgTreeNode,
  OrgTreePermission,
  OrgTreeDesignation,
  UserEffectivePermissionsResponse,
} from "@/types/api";
import {
  CATEGORY_MAP,
  DEFAULT_CATEGORY,
  ROLE_BADGES,
  SCOPE_BADGES,
  SCOPE_RANK,
} from "@/components/Permissions/permissionMeta";
import {
  PermissionsEditorModal,
  WatchUserCandidate,
} from "@/components/Permissions/PermissionsEditorModal";

// Flattened user with hierarchy lineage info
interface FlatUserNode {
  id: number;
  full_name: string;
  email: string;
  role: string;
  status: string;
  designation: OrgTreeDesignation | null;
  reports_to_user_id: number | null;
  manager_name: string | null;
  depth: number;
  permissions: OrgTreePermission[];
  direct_reports_count: number;
  rawNode: OrgTreeNode;
}

function flattenOrgTree(
  nodes: OrgTreeNode[],
  managerName: string | null = null,
  depth: number = 0
): FlatUserNode[] {
  let list: FlatUserNode[] = [];
  for (const node of nodes) {
    const permissions = node.designation?.permissions || [];
    list.push({
      id: node.id,
      full_name: node.full_name,
      email: node.email,
      role: node.role,
      status: node.status,
      designation: node.designation,
      reports_to_user_id: node.reports_to_user_id,
      manager_name: managerName,
      depth,
      permissions,
      direct_reports_count: node.children ? node.children.length : 0,
      rawNode: node,
    });
    if (node.children && node.children.length > 0) {
      list = list.concat(flattenOrgTree(node.children, node.full_name, depth + 1));
    }
  }
  return list;
}

// User Initials generator
function getInitials(name: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export default function PermissionsPage() {
  const {
    session,
    addToast,
    can,
    scopeOf,
    isSuperAdmin,
    currentUserId,
    refetchSession,
  } = useSession();

  // Tab State: "users" | "matrix" | "catalog"
  const [activeTab, setActiveTab] = useState<"users" | "matrix" | "catalog">("users");

  // User Permissions View Mode: "grid" | "tree"
  const [userViewMode, setUserViewMode] = useState<"grid" | "tree">("grid");

  // Data States
  const [hierarchyTree, setHierarchyTree] = useState<OrgTreeNode[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [designations, setDesignations] = useState<DesignationItem[]>([]);
  const [userEffectiveMap, setUserEffectiveMap] = useState<
    Record<number, UserEffectivePermissionsResponse>
  >({});
  const [loadingUserMap, setLoadingUserMap] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [permissionFilter, setPermissionFilter] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Inspected User Modal (detail view of a user's live permissions)
  const [inspectedUser, setInspectedUser] = useState<FlatUserNode | null>(null);
  const [isLoadingInspect, setIsLoadingInspect] = useState<boolean>(false);

  // Shared Editor Modal State (Designation or User mode)
  const [editingDesignation, setEditingDesignation] = useState<DesignationItem | null>(null);
  const [editingUser, setEditingUser] = useState<FlatUserNode | null>(null);
  const [isLoadingEditorModal, setIsLoadingEditorModal] = useState<boolean>(false);
  const [isSavingPermissions, setIsSavingPermissions] = useState<boolean>(false);
  const [isResettingPermissions, setIsResettingPermissions] = useState<boolean>(false);
  const [confirmRevokeUser, setConfirmRevokeUser] = useState<FlatUserNode | null>(null);

  // Role Matrix collapsed user lists (default expanded)
  const [collapsedRoleUsers, setCollapsedRoleUsers] = useState<Record<number, boolean>>({});

  // Dropdown open states
  const [roleDropOpen, setRoleDropOpen] = useState(false);
  const [permDropOpen, setPermDropOpen] = useState(false);
  const roleDropRef = useRef<HTMLDivElement>(null);
  const permDropRef = useRef<HTMLDivElement>(null);

  // Collapsed branches in tree view
  const [collapsedNodes, setCollapsedNodes] = useState<Record<number, boolean>>({});

  const toggleNodeCollapse = (nodeId: number) => {
    setCollapsedNodes((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const toggleRoleUsersCollapse = (desigId: number) => {
    setCollapsedRoleUsers((prev) => ({ ...prev, [desigId]: !prev[desigId] }));
  };

  // Caller permission & guardrail flags matching PATCH /admin/users/{id}/permissions
  const canManageDesignations = isSuperAdmin || can("manage_designations");
  const callerRole =
    (session?.user as { role?: string } | undefined)?.role?.toLowerCase() || "";
  const isPrivilegedEditor =
    isSuperAdmin ||
    callerRole === "admin" ||
    Boolean(session?.user?.designation?.is_system);
  const isTeamScopedEditor =
    !isPrivilegedEditor && scopeOf("manage_designations") === "team";

  const canEditTargetUser = useCallback(
    (target: { id: number; role: string }): { allowed: boolean; reason?: string } => {
      if (!canManageDesignations) {
        return {
          allowed: false,
          reason: "Requires manage_designations permission",
        };
      }
      if (target.role?.toLowerCase() === "super_admin") {
        return {
          allowed: false,
          reason: "Super Admin permissions are protected",
        };
      }
      if (isTeamScopedEditor && target.id === currentUserId) {
        return {
          allowed: false,
          reason: "Team-scoped managers cannot edit their own permissions",
        };
      }
      return { allowed: true };
    },
    [canManageDesignations, isTeamScopedEditor, currentUserId]
  );

  const canTogglePermInUserMode = useCallback(
    (permKey: string): boolean => {
      if (!isTeamScopedEditor) return true;
      return can(permKey);
    },
    [isTeamScopedEditor, can]
  );

  const canSelectScopeInUserMode = useCallback(
    (permKey: string, desiredScope: PermissionScope): boolean => {
      if (!isTeamScopedEditor) return true;
      const held = scopeOf(permKey);
      if (!held) return false;
      return (SCOPE_RANK[desiredScope] || 0) <= (SCOPE_RANK[held] || 0);
    },
    [isTeamScopedEditor, scopeOf]
  );

  // Hydrate GET /admin/users/{id}/permissions in batches so Role Matrix & User Cards show live effective permissions
  const hydrateUserEffectivePermissions = useCallback(async (userIds: number[]) => {
    if (userIds.length === 0) return;
    setLoadingUserMap((prev) => {
      const next = { ...prev };
      userIds.forEach((id) => {
        next[id] = true;
      });
      return next;
    });

    const chunkSize = 6;
    for (let i = 0; i < userIds.length; i += chunkSize) {
      const chunk = userIds.slice(i, i + chunkSize);
      const results = await Promise.allSettled(
        chunk.map((uid) => getUserPermissions(uid))
      );
      setUserEffectiveMap((prev) => {
        const next = { ...prev };
        results.forEach((res) => {
          if (res.status === "fulfilled" && res.value) {
            next[res.value.user_id] = res.value;
          }
        });
        return next;
      });
      setLoadingUserMap((prev) => {
        const next = { ...prev };
        chunk.forEach((id) => {
          next[id] = false;
        });
        return next;
      });
    }
  }, []);

  // Fetch Permissions, Designations, and Hierarchy Tree
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [permData, desigData, treeData] = await Promise.all([
        getPermissions(),
        getDesignations().catch(() => [] as DesignationItem[]),
        getHierarchyTree().catch(() => [] as OrgTreeNode[]),
      ]);

      // Ensure watch_analytics is included in permissions list
      const hasWatch = permData.some((p) => p.key === "watch_analytics");
      const fullPerms = hasWatch
        ? permData
        : [
            ...permData,
            {
              key: "watch_analytics",
              description: "Watch analytics of other team members and cross-team members",
            },
          ];

      setPermissions(fullPerms);
      setDesignations(desigData);
      setHierarchyTree(treeData);

      const flat = flattenOrgTree(treeData);
      hydrateUserEffectivePermissions(flat.map((u) => u.id));
    } catch (err: any) {
      setError(err?.message || "Failed to load permissions and organizational hierarchy");
    } finally {
      setLoading(false);
    }
  }, [hydrateUserEffectivePermissions]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (roleDropRef.current && !roleDropRef.current.contains(t)) setRoleDropOpen(false);
      if (permDropRef.current && !permDropRef.current.contains(t)) setPermDropOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Flattened users list from hierarchy tree
  const flattenedUsers = useMemo(() => {
    return flattenOrgTree(hierarchyTree);
  }, [hierarchyTree]);

  const watchUserCandidates: WatchUserCandidate[] = useMemo(() => {
    return flattenedUsers.map((u) => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      role: u.role,
      designationTitle: u.designation?.title,
    }));
  }, [flattenedUsers]);

  // Helpers to read live effective permissions & watch_users (with designation fallback before hydration finishes)
  const getEffectivePermissionsForUser = useCallback(
    (user: { id: number; designation: OrgTreeDesignation | null }): PermissionWithScope[] => {
      const effective = userEffectiveMap[user.id];
      if (effective) return effective.permissions;
      return (user.designation?.permissions || [])
        .filter((p) => p.scope !== "none")
        .map((p) => ({
          permission_key: p.permission_key,
          scope: p.scope as PermissionScope,
        }));
    },
    [userEffectiveMap]
  );

  const getEffectiveWatchUsersForUser = useCallback(
    (user: { id: number; designation: OrgTreeDesignation | null }): DesignationWatchUserItem[] => {
      const effective = userEffectiveMap[user.id];
      if (effective) return effective.watch_users || [];
      const userDesig = designations.find((d) => d.id === user.designation?.id);
      return userDesig?.watch_users || user.designation?.watch_users || [];
    },
    [userEffectiveMap, designations]
  );

  // Filtered users for "User Permissions" tab
  const filteredUsers = useMemo(() => {
    return flattenedUsers.filter((u) => {
      if (roleFilter !== "all" && u.role.toLowerCase() !== roleFilter.toLowerCase()) {
        return false;
      }

      const effectivePerms = getEffectivePermissionsForUser(u);

      if (permissionFilter !== "all") {
        const hasPerm = effectivePerms.some((p) => p.permission_key === permissionFilter);
        if (!hasPerm) return false;
      }

      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;

      const matchesName = u.full_name.toLowerCase().includes(q);
      const matchesEmail = u.email.toLowerCase().includes(q);
      const matchesDesig = u.designation?.title?.toLowerCase().includes(q);
      const matchesPerm = effectivePerms.some((p) => p.permission_key.toLowerCase().includes(q));

      return matchesName || matchesEmail || matchesDesig || matchesPerm;
    });
  }, [flattenedUsers, roleFilter, permissionFilter, searchQuery, getEffectivePermissionsForUser]);

  // Group users by designation ID for Role Matrix tab
  const usersByDesignationId = useMemo(() => {
    const grouped: Record<number, FlatUserNode[]> = {};
    flattenedUsers.forEach((u) => {
      const desigId = u.designation?.id;
      if (desigId) {
        if (!grouped[desigId]) grouped[desigId] = [];
        grouped[desigId].push(u);
      }
    });
    return grouped;
  }, [flattenedUsers]);

  // Extract unique categories for catalog
  const categories = useMemo(() => {
    const set = new Set<string>();
    permissions.forEach((p) => {
      const meta = CATEGORY_MAP[p.key] || DEFAULT_CATEGORY;
      set.add(meta.category);
    });
    return Array.from(set);
  }, [permissions]);

  // Filtered permissions list for "Permission Catalog" tab
  const filteredCatalogPermissions = useMemo(() => {
    return permissions.filter((p) => {
      const meta = CATEGORY_MAP[p.key] || DEFAULT_CATEGORY;
      const matchesCategory =
        selectedCategory === "all" || meta.category === selectedCategory;
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        p.key.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        meta.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [permissions, selectedCategory, searchQuery]);

  // Copy permission key helper
  const handleCopyKey = (key: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(key);
      setCopiedKey(key);
      addToast(`Copied "${key}" to clipboard`, "info");
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  // Open Inspect User modal and fetch fresh GET /admin/users/{id}/permissions
  const handleInspectUser = async (user: FlatUserNode) => {
    setInspectedUser(user);
    setIsLoadingInspect(true);
    try {
      const fresh = await getUserPermissions(user.id);
      setUserEffectiveMap((prev) => ({ ...prev, [user.id]: fresh }));
    } catch {
      // Keep existing cached / designation fallback data
    } finally {
      setIsLoadingInspect(false);
    }
  };

  // Open modal to configure permissions for a designation
  const handleOpenEdit = async (desig: DesignationItem) => {
    setEditingUser(null);
    setEditingDesignation(desig);
    setIsLoadingEditorModal(true);
    try {
      const fresh = await getDesignationPermissions(desig.id);
      setEditingDesignation(fresh);
      setDesignations((prev) =>
        prev.map((d) => (d.id === fresh.id ? { ...d, ...fresh } : d))
      );
    } catch {
      // Continue with desig passed in
    } finally {
      setIsLoadingEditorModal(false);
    }
  };

  // Open modal to configure custom permissions for a specific user via GET /admin/users/{id}/permissions
  const handleOpenEditUser = async (user: FlatUserNode) => {
    const check = canEditTargetUser(user);
    if (!check.allowed) {
      addToast(check.reason || "You cannot edit this user's permissions", "warning");
      return;
    }

    setEditingDesignation(null);
    setEditingUser(user);
    setIsLoadingEditorModal(true);
    try {
      const fresh = await getUserPermissions(user.id);
      setUserEffectiveMap((prev) => ({ ...prev, [user.id]: fresh }));
    } catch (err: any) {
      addToast(err?.message || "Failed to load user effective permissions", "error");
    } finally {
      setIsLoadingEditorModal(false);
    }
  };

  // Save handler for either Designation or User mode
  const handleSaveEditorModal = async (
    payloadPermissions: PermissionWithScope[],
    payloadWatchUsers: DesignationWatchUserItem[] | null
  ) => {
    if (editingDesignation) {
      setIsSavingPermissions(true);
      try {
        const isWatchAnalyticsEnabled = payloadPermissions.some(
          (p) => p.permission_key === "watch_analytics"
        );
        const updated = await updateDesignationPermissions(editingDesignation.id, {
          permissions: payloadPermissions,
          watch_users: isWatchAnalyticsEnabled ? payloadWatchUsers || [] : [],
        });

        setDesignations((prev) =>
          prev.map((d) =>
            d.id === updated.id
              ? { ...d, permissions: updated.permissions, watch_users: updated.watch_users }
              : d
          )
        );
        addToast(
          `Permissions updated for "${editingDesignation.title}" (${payloadPermissions.length} enabled${
            isWatchAnalyticsEnabled
              ? `, ${payloadWatchUsers?.length || 0} watch users configured`
              : ""
          })`,
          "success"
        );
        const affectedIds = (usersByDesignationId[editingDesignation.id] || []).map(
          (u) => u.id
        );
        setEditingDesignation(null);
        getHierarchyTree().then(setHierarchyTree).catch(() => {});
        if (affectedIds.length > 0) {
          hydrateUserEffectivePermissions(affectedIds);
        }
      } catch (err: any) {
        addToast(err?.message || "Failed to update designation permissions", "error");
      } finally {
        setIsSavingPermissions(false);
      }
      return;
    }

    if (editingUser) {
      setIsSavingPermissions(true);
      try {
        const updated = await updateUserPermissions(editingUser.id, {
          permissions: payloadPermissions,
          watch_users: payloadWatchUsers,
        });
        setUserEffectiveMap((prev) => ({ ...prev, [editingUser.id]: updated }));
        addToast(
          `Custom permissions updated for "${editingUser.full_name}" (${updated.permissions.length} active)`,
          "success"
        );
        if (editingUser.id === currentUserId) {
          refetchSession().catch(() => {});
        }
        setEditingUser(null);
      } catch (err: any) {
        addToast(err?.message || "Failed to update user permissions", "error");
      } finally {
        setIsSavingPermissions(false);
      }
    }
  };

  // Reset / Revoke custom user overrides back to designation defaults via DELETE /admin/users/{id}/permissions
  const executeRevokeUserOverrides = async (targetUser: {
    id: number;
    full_name: string;
  }) => {
    setIsResettingPermissions(true);
    try {
      const reverted = await resetUserPermissions(targetUser.id);
      setUserEffectiveMap((prev) => ({ ...prev, [targetUser.id]: reverted }));
      addToast(
        `Revoked custom overrides for "${targetUser.full_name}" — restored "${
          reverted.designation_title || "Designation"
        }" defaults (${reverted.permissions.length} permissions, ${
          reverted.watch_users.length
        } watch users)`,
        "success"
      );
      if (targetUser.id === currentUserId) {
        refetchSession().catch(() => {});
      }
      setConfirmRevokeUser(null);
      setEditingUser((prev) => (prev?.id === targetUser.id ? null : prev));
    } catch (err: any) {
      addToast(err?.message || "Failed to revoke custom user permissions", "error");
    } finally {
      setIsResettingPermissions(false);
    }
  };

  const handleResetEditingUser = async () => {
    if (!editingUser) return;
    await executeRevokeUserOverrides(editingUser);
  };

  // Recursive Tree Node Renderer
  const renderTreeNode = (node: OrgTreeNode, depth: number = 0) => {
    const isCollapsed = Boolean(collapsedNodes[node.id]);
    const hasChildren = node.children && node.children.length > 0;
    const effective = userEffectiveMap[node.id];
    const effectivePerms = getEffectivePermissionsForUser(node);
    const nodeWatches = getEffectiveWatchUsersForUser(node);
    const isCustomized = Boolean(
      effective?.has_custom_permissions || effective?.has_custom_watch_users
    );
    const editAccess = canEditTargetUser({ id: node.id, role: node.role });

    const flatUserObj: FlatUserNode = {
      id: node.id,
      full_name: node.full_name,
      email: node.email,
      role: node.role,
      status: node.status,
      designation: node.designation,
      reports_to_user_id: node.reports_to_user_id,
      manager_name: null,
      depth,
      permissions: node.designation?.permissions || [],
      direct_reports_count: node.children ? node.children.length : 0,
      rawNode: node,
    };

    const roleBadge = ROLE_BADGES[node.role] || {
      label: node.role,
      badgeClass:
        "bg-slate-800 text-slate-300 border-slate-700",
    };

    return (
      <div key={node.id} className="relative space-y-2">
        <div
          className={`bg-[#0B1324] border border-slate-800/90 rounded-2xl p-4 transition-all duration-150 hover:border-slate-700 shadow-sm ${
            depth > 0 ? "ml-4 sm:ml-8" : ""
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleNodeCollapse(node.id)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-blue-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              ) : (
                <span className="w-4 h-4 inline-block text-slate-600 text-center font-mono text-xs">
                  •
                </span>
              )}

              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold flex items-center justify-center shrink-0 shadow-sm text-xs">
                {getInitials(node.full_name)}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-white">{node.full_name}</h4>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleBadge.badgeClass}`}
                  >
                    {roleBadge.label}
                  </span>
                  {node.designation && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/60">
                      {node.designation.title} (L{node.designation.level})
                    </span>
                  )}
                  {isCustomized && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Custom Override
                    </span>
                  )}
                  {nodeWatches.length > 0 && (
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center space-x-1"
                      title={`Watching analytics of ${nodeWatches.length} users`}
                    >
                      <Eye className="w-3 h-3 text-purple-400" />
                      <span>
                        Watching {nodeWatches.length} user
                        {nodeWatches.length === 1 ? "" : "s"}
                      </span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{node.email}</p>
              </div>
            </div>

            {/* Granted permissions pill + inspect & edit actions */}
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto pl-7 sm:pl-0">
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                {effectivePerms.length} Granted Permissions
              </span>
              <button
                type="button"
                onClick={() => handleInspectUser(flatUserObj)}
                className="px-3 py-1.5 rounded-xl border border-slate-700 bg-[#080E1E] hover:bg-slate-800 text-xs text-slate-200 hover:text-white font-medium inline-flex items-center space-x-1 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-blue-400" />
                <span>Inspect</span>
              </button>
              {editAccess.allowed && (
                <button
                  type="button"
                  onClick={() => handleOpenEditUser(flatUserObj)}
                  className="px-3 py-1.5 rounded-xl bg-blue-600/90 hover:bg-blue-500 text-xs text-white font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}
              {isCustomized && editAccess.allowed && (
                <button
                  type="button"
                  onClick={() => setConfirmRevokeUser(flatUserObj)}
                  title="Revoke custom overrides & restore designation defaults"
                  className="px-2.5 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-xs text-amber-300 font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline Effective Permissions Tags Preview */}
          {effectivePerms.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-800/60 flex flex-wrap items-center gap-1.5">
              {effectivePerms.slice(0, 6).map((p) => {
                const scopeInfo = SCOPE_BADGES[p.scope] || {
                  label: p.scope,
                  badgeClass: "bg-slate-800 text-slate-400 border-slate-700",
                };
                return (
                  <span
                    key={p.permission_key}
                    className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#080E1E] text-slate-300 border border-slate-800 inline-flex items-center space-x-1"
                  >
                    <span>{p.permission_key}</span>
                    <span
                      className={`text-[9px] font-bold px-1 rounded border ${scopeInfo.badgeClass}`}
                    >
                      {scopeInfo.label}
                    </span>
                  </span>
                );
              })}
              {effectivePerms.length > 6 && (
                <span className="text-[10px] text-slate-500 font-semibold px-1.5 py-0.5">
                  +{effectivePerms.length - 6} more
                </span>
              )}
            </div>
          )}
        </div>

        {/* Render Children (Subtree) if not collapsed */}
        {!isCollapsed && hasChildren && (
          <div className="space-y-2 relative border-l border-slate-800/80 ml-4 sm:ml-6 pl-2 sm:pl-3">
            {node.children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <AppShell
      title="Permissions & Access Control"
      subtitle="Explore and manage system-wide RBAC permissions, role entitlements, and user-specific access scopes."
      onRefreshAll={fetchData}
    >
      <div className="space-y-6">
        {/* Top KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Users in Hierarchy */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400">Onboarded Users</p>
              <h3 className="text-2xl font-extrabold text-white mt-1">
                {loading ? "…" : flattenedUsers.length}
              </h3>
              <p className="text-[11px] text-blue-400 mt-0.5">Loaded from /admin/hierarchy/tree</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          {/* Card 2: Privileged Access */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400">Privileged Roles</p>
              <h3 className="text-2xl font-extrabold text-white mt-1">
                {loading
                  ? "…"
                  : flattenedUsers.filter((u) => u.role === "super_admin" || u.role === "manager").length}
              </h3>
              <p className="text-[11px] text-purple-400 mt-0.5">Super Admins & Team Leads</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          {/* Card 3: Total System Permissions */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400">System Permissions</p>
              <h3 className="text-2xl font-extrabold text-white mt-1">
                {loading ? "…" : permissions.length}
              </h3>
              <p className="text-[11px] text-cyan-400 mt-0.5">Fixed catalog from /admin/permissions</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          {/* Card 4: Access Scope Levels */}
          <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400">Access Scope Tiers</p>
              <h3 className="text-2xl font-extrabold text-white mt-1">3 Tiers</h3>
              <p className="text-[11px] text-emerald-400 mt-0.5">ALL · TEAM · OWN Scopes</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Key className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#080E1E] border border-slate-800/90 rounded-2xl p-2 shadow-sm">
          <div className="inline-flex items-center space-x-1 bg-[#0B1324] p-1 rounded-xl border border-slate-800">
            {/* Tab 1: User Permissions (Requested Main Feature) */}
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center space-x-2 cursor-pointer ${
                activeTab === "users"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>User Permissions</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-blue-900/60 text-blue-200">
                {flattenedUsers.length}
              </span>
            </button>

            {/* Tab 2: Role Permissions Matrix */}
            <button
              type="button"
              onClick={() => setActiveTab("matrix")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center space-x-2 cursor-pointer ${
                activeTab === "matrix"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Role Matrix</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
                {designations.length}
              </span>
            </button>

            {/* Tab 3: System Permission Catalog */}
            <button
              type="button"
              onClick={() => setActiveTab("catalog")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center space-x-2 cursor-pointer ${
                activeTab === "catalog"
                  ? "bg-[#1D68FE] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Permission Catalog</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
                {permissions.length}
              </span>
            </button>
          </div>

          {/* Quick Refresh Button */}
          <div className="flex items-center space-x-2 pr-1">
            <button
              onClick={fetchData}
              title="Refresh hierarchy and permissions catalog"
              className="px-3 py-2 rounded-xl border border-slate-800 bg-[#0B1324] hover:bg-slate-800/80 text-slate-300 hover:text-white text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-between text-xs text-red-300">
            <div className="flex items-center space-x-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={fetchData}
              className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/30 text-white rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* TAB 1: USER PERMISSIONS (MAIN USER REQUEST) */}
        {activeTab === "users" && (
          <div className="space-y-5 animate-in fade-in duration-150">
            {/* Filter and View Mode Toolbar */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                {/* Search Bar */}
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by user, email, designation, or permission key..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#0B1324] border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Role Filter Selector */}
                <div className="relative" ref={roleDropRef}>
                  <button
                    type="button"
                    onClick={() => { setRoleDropOpen(!roleDropOpen); setPermDropOpen(false); }}
                    className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      roleFilter !== "all" ? "bg-[#11203B] text-blue-300 border-blue-500/40" : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                    }`}
                  >
                    <span>{roleFilter === "all" ? "All Roles" : roleFilter === "super_admin" ? "Super Admins" : roleFilter === "manager" ? "Managers / Leads" : "Employees"}</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${roleDropOpen ? "rotate-180" : ""}`} />
                  </button>
                  {roleDropOpen && (
                    <div className="absolute left-0 top-full mt-1.5 w-48 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                      <div className="space-y-0.5">
                        {[
                          { value: "all", label: "All Roles" },
                          { value: "super_admin", label: "Super Admins" },
                          { value: "manager", label: "Managers / Leads" },
                          { value: "employee", label: "Employees" },
                        ].map((opt) => {
                          const isSelected = roleFilter === opt.value;
                          return (
                            <button key={opt.value} type="button"
                              onClick={() => { setRoleFilter(opt.value); setRoleDropOpen(false); }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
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

                {/* Permission Filter Selector */}
                <div className="relative" ref={permDropRef}>
                  <button
                    type="button"
                    onClick={() => { setPermDropOpen(!permDropOpen); setRoleDropOpen(false); }}
                    className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      permissionFilter !== "all" ? "bg-[#11203B] text-blue-300 border-blue-500/40" : "bg-[#090F1E] text-slate-300 border-slate-700/60 hover:bg-[#0E172C]"
                    }`}
                  >
                    <span className="truncate max-w-[140px]">{permissionFilter === "all" ? "All Permissions" : permissionFilter}</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${permDropOpen ? "rotate-180" : ""}`} />
                  </button>
                  {permDropOpen && (
                    <div className="absolute left-0 top-full mt-1.5 w-56 bg-[#0B1324] border border-slate-700/90 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                      <div className="max-h-60 overflow-y-auto space-y-0.5">
                        <button type="button"
                          onClick={() => { setPermissionFilter("all"); setPermDropOpen(false); }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${permissionFilter === "all" ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
                        >
                          <span>All Permissions</span>
                          {permissionFilter === "all" && <Check className="w-3.5 h-3.5" />}
                        </button>
                        {permissions.map((p) => {
                          const isSelected = permissionFilter === p.key;
                          return (
                            <button key={p.key} type="button"
                              onClick={() => { setPermissionFilter(p.key); setPermDropOpen(false); }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${isSelected ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-[#121E36]"}`}
                            >
                              <span className="truncate">{p.key}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* View Switch: Grid vs Tree */}
              <div className="flex items-center space-x-2 self-start lg:self-auto">
                <span className="text-xs text-slate-400 font-medium">
                  Showing <strong>{filteredUsers.length}</strong> users
                </span>
                <div className="bg-[#0B1324] p-1 rounded-xl border border-slate-800 inline-flex items-center space-x-1">
                  <button
                    type="button"
                    onClick={() => setUserViewMode("grid")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all inline-flex items-center space-x-1.5 cursor-pointer ${
                      userViewMode === "grid" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>User Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserViewMode("tree")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all inline-flex items-center space-x-1.5 cursor-pointer ${
                      userViewMode === "tree" ? "bg-[#1D68FE] text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>Hierarchy Tree</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Empty State */}
            {filteredUsers.length === 0 && !loading && (
              <div className="p-10 bg-[#080E1E] border border-slate-800 rounded-2xl text-center space-y-3">
                <UserCheck className="w-9 h-9 text-slate-500 mx-auto" />
                <h3 className="text-sm font-bold text-slate-200">No users match your filter criteria</h3>
                <p className="text-xs text-slate-400">
                  Try adjusting your search query, role filter, or permission filter.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setRoleFilter("all");
                    setPermissionFilter("all");
                  }}
                  className="px-3.5 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-500 transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            )}

            {/* Mode 1: USER CARDS GRID VIEW */}
            {userViewMode === "grid" && filteredUsers.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredUsers.map((user) => {
                  const roleBadge = ROLE_BADGES[user.role] || {
                    label: user.role,
                    badgeClass: "bg-slate-800 text-slate-300 border-slate-700",
                  };
                  const effective = userEffectiveMap[user.id];
                  const effectivePerms = getEffectivePermissionsForUser(user);
                  const watchedUsers = getEffectiveWatchUsersForUser(user);
                  const isCustomized = Boolean(
                    effective?.has_custom_permissions || effective?.has_custom_watch_users
                  );
                  const editAccess = canEditTargetUser(user);

                  return (
                    <div
                      key={user.id}
                      className="bg-[#080E1E] border border-slate-800/80 hover:border-slate-700 rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 shadow-sm hover:shadow-md hover:bg-[#091124] group"
                    >
                      <div>
                        {/* User Header */}
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold flex items-center justify-center shrink-0 shadow-sm text-xs">
                              {getInitials(user.full_name)}
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">
                                {user.full_name}
                              </h4>
                              <p className="text-xs text-slate-400">{user.email}</p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleBadge.badgeClass}`}
                            >
                              {roleBadge.label}
                            </span>
                            {isCustomized && (
                              <span className="text-[9px] font-bold px-2 py-0.2 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                Custom
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Designation & Hierarchy lineage */}
                        <div className="mb-3 space-y-1 bg-[#0B1324] p-2.5 rounded-xl border border-slate-800/80 text-xs">
                          <div className="flex items-center justify-between text-slate-300">
                            <span className="text-slate-400 text-[11px]">Designation:</span>
                            <span className="font-semibold text-slate-200">
                              {user.designation?.title || "No Designation"} (L
                              {user.designation?.level || 1})
                            </span>
                          </div>
                          {user.manager_name && (
                            <div className="flex items-center justify-between text-slate-300">
                              <span className="text-slate-400 text-[11px]">Reports to:</span>
                              <span className="font-medium text-slate-300 flex items-center space-x-1">
                                <CornerDownRight className="w-3 h-3 text-slate-500" />
                                <span>{user.manager_name}</span>
                              </span>
                            </div>
                          )}
                          {watchedUsers.length > 0 && (
                            <div className="flex items-center justify-between text-purple-300 pt-1.5 border-t border-slate-800/60">
                              <span className="text-purple-400 text-[11px] flex items-center space-x-1">
                                <Eye className="w-3 h-3" />
                                <span>Watched Analytics:</span>
                              </span>
                              <span className="font-semibold text-[10px] px-1.5 py-0.5 bg-purple-500/15 border border-purple-500/30 rounded text-purple-300">
                                {watchedUsers.length} member
                                {watchedUsers.length === 1 ? "" : "s"}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Granted Permissions List Preview */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="text-[11px] font-semibold text-slate-400">
                              Effective Permissions
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                              {loadingUserMap[user.id] && !effective
                                ? "Syncing..."
                                : `${effectivePerms.length} Access Rights`}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 min-h-[58px]">
                            {effectivePerms.length === 0 ? (
                              <span className="text-xs text-slate-500 italic">
                                No specific permissions assigned
                              </span>
                            ) : (
                              effectivePerms.slice(0, 4).map((p) => {
                                const scopeInfo = SCOPE_BADGES[p.scope] || {
                                  label: p.scope,
                                  badgeClass:
                                    "bg-slate-800 text-slate-400 border-slate-700",
                                };
                                return (
                                  <span
                                    key={p.permission_key}
                                    className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#0B1324] text-slate-300 border border-slate-800 inline-flex items-center space-x-1"
                                  >
                                    <span>{p.permission_key}</span>
                                    <span
                                      className={`text-[8px] font-bold px-1 rounded border ${scopeInfo.badgeClass}`}
                                    >
                                      {scopeInfo.label}
                                    </span>
                                  </span>
                                );
                              })
                            )}
                            {effectivePerms.length > 4 && (
                              <span className="text-[10px] text-slate-500 font-semibold px-1">
                                +{effectivePerms.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Inspect & Edit Actions Footer */}
                      <div className="pt-3 mt-3 border-t border-slate-800/60 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500 truncate">
                          {user.direct_reports_count > 0
                            ? `${user.direct_reports_count} direct reports`
                            : "Frontline Member"}
                        </span>
                        <div className="flex items-center space-x-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleInspectUser(user)}
                            className="px-2.5 py-1.5 bg-[#0B1324] hover:bg-slate-800 text-xs text-slate-200 hover:text-white rounded-xl border border-slate-800 font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-blue-400" />
                            <span>Inspect</span>
                          </button>
                          {editAccess.allowed && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditUser(user)}
                              className="px-2.5 py-1.5 bg-blue-600/90 hover:bg-blue-500 text-xs text-white rounded-xl font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                          {isCustomized && editAccess.allowed && (
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeUser(user)}
                              title="Revoke custom overrides & restore designation defaults"
                              className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-xs text-amber-300 rounded-xl font-semibold inline-flex items-center space-x-1 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Revoke</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Mode 2: HIERARCHY TREE VIEW */}
            {userViewMode === "tree" && (
              <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                      <GitBranch className="w-4 h-4 text-blue-400" />
                      <span>Organizational Hierarchy & User Permission Tree</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Hierarchical reporting line structure with direct reports and granted permission access scopes.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  {hierarchyTree.map((rootNode) => renderTreeNode(rootNode, 0))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ROLE PERMISSIONS MATRIX */}
        {activeTab === "matrix" && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <Users className="w-4 h-4 text-purple-400" />
                    <span>Role Designations & User Permission Overrides</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Configure default permissions per role or customize individual permissions for each user inside a role.
                  </p>
                </div>
              </div>

              {/* Designations Grid / List */}
              <div className="space-y-4">
                {designations.map((desig) => {
                  const assignedCount = desig.permissions?.length || 0;
                  const isSystem = desig.is_system;
                  const usersInRole = usersByDesignationId[desig.id] || [];
                  const isUsersCollapsed = Boolean(collapsedRoleUsers[desig.id]);

                  return (
                    <div
                      key={desig.id}
                      className="bg-[#0B1324] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4 transition-all"
                    >
                      {/* Role Top Header & Action */}
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-bold text-slate-100">
                              {desig.title}
                            </h4>
                            {isSystem ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                System Role (Full Access)
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                Custom Role
                              </span>
                            )}
                            <span className="text-[10px] text-slate-500">
                              Tier Level {desig.level}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/60">
                              {usersInRole.length} User{usersInRole.length === 1 ? "" : "s"}
                            </span>
                          </div>

                          <p className="text-xs text-slate-400">
                            {isSystem
                              ? "Possesses full organization super-admin permissions across all modules and scopes."
                              : `${assignedCount} default permission${
                                  assignedCount === 1 ? "" : "s"
                                } inherited by employees in this role unless customized per user.`}
                          </p>

                          {/* Default role permissions preview chips */}
                          {!isSystem && desig.permissions && desig.permissions.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {desig.permissions.map((p) => (
                                <span
                                  key={p.permission_key}
                                  className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60 inline-flex items-center space-x-1"
                                >
                                  <span>{p.permission_key}</span>
                                  <span className="text-blue-400 font-bold uppercase">
                                    ({p.scope})
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Watched Analytics Targets Preview */}
                          {!isSystem && desig.watch_users && desig.watch_users.length > 0 && (
                            <div className="pt-2 mt-2 border-t border-slate-800/80">
                              <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-purple-400 mb-1.5">
                                <Eye className="w-3.5 h-3.5" />
                                <span>
                                  Role Watched Analytics Targets ({desig.watch_users.length}{" "}
                                  members):
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {desig.watch_users.map((w) => (
                                  <div
                                    key={w.user_id}
                                    className="bg-purple-950/25 border border-purple-500/30 rounded-lg px-2.5 py-1 text-xs flex items-center space-x-2"
                                  >
                                    <span className="font-semibold text-purple-200">
                                      {w.user_name || `User #${w.user_id}`}
                                    </span>
                                    {w.designation_title && (
                                      <span className="text-[10px] text-slate-400">
                                        ({w.designation_title})
                                      </span>
                                    )}
                                    <div className="flex items-center space-x-1 text-[10px]">
                                      <span
                                        className={`px-1.5 py-0.2 rounded border font-mono ${
                                          w.can_view_call_sync
                                            ? "bg-blue-500/10 text-blue-300 border-blue-500/30"
                                            : "bg-slate-800/80 text-slate-500 border-slate-700/40 line-through"
                                        }`}
                                      >
                                        {w.can_view_call_sync ? "✓ Call Sync" : "✕ Call Sync"}
                                      </span>
                                      <span
                                        className={`px-1.5 py-0.2 rounded border font-mono ${
                                          w.can_view_autodialer
                                            ? "bg-cyan-500/10 text-cyan-300 border-cyan-500/30"
                                            : "bg-slate-800/80 text-slate-500 border-slate-700/40 line-through"
                                        }`}
                                      >
                                        {w.can_view_autodialer
                                          ? "✓ Auto Dialer"
                                          : "✕ Auto Dialer"}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Configure Role Permissions Button */}
                        <div className="shrink-0 flex items-center space-x-2">
                          {isSystem ? (
                            <span className="text-xs text-slate-500 italic px-3 py-1.5 inline-flex items-center space-x-1">
                              <Lock className="w-3.5 h-3.5" />
                              <span>System Protected</span>
                            </span>
                          ) : canManageDesignations ? (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(desig)}
                              className="px-3.5 py-2 bg-[#1D68FE] hover:bg-blue-600 text-white rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer shadow-sm shadow-blue-500/20"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>Configure Role Defaults</span>
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {/* Users in this Role (with live GET /admin/users/{id}/permissions + PATCH Edit) */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => toggleRoleUsersCollapse(desig.id)}
                            className="flex items-center space-x-2 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
                          >
                            {isUsersCollapsed ? (
                              <ChevronRight className="w-4 h-4 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-blue-400" />
                            )}
                            <span>
                              Users in {desig.title} ({usersInRole.length})
                            </span>
                          </button>

                          {usersInRole.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                hydrateUserEffectivePermissions(
                                  usersInRole.map((u) => u.id)
                                )
                              }
                              className="text-[11px] text-slate-400 hover:text-blue-400 inline-flex items-center space-x-1 transition-colors cursor-pointer"
                              title="Refresh effective permissions for users in this role"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Sync User Access</span>
                            </button>
                          )}
                        </div>

                        {!isUsersCollapsed && (
                          usersInRole.length === 0 ? (
                            <div className="text-xs text-slate-500 italic bg-[#070D1A]/70 border border-slate-800/70 rounded-xl px-3.5 py-2.5">
                              No users currently assigned to this role.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                              {usersInRole.map((member) => {
                                const effective = userEffectiveMap[member.id];
                                const effectivePerms =
                                  getEffectivePermissionsForUser(member);
                                const memberWatches =
                                  getEffectiveWatchUsersForUser(member);
                                const isCustomized = Boolean(
                                  effective?.has_custom_permissions ||
                                    effective?.has_custom_watch_users
                                );
                                const editAccess = canEditTargetUser(member);
                                const memberRoleBadge = ROLE_BADGES[member.role] || {
                                  label: member.role,
                                  badgeClass:
                                    "bg-slate-800 text-slate-300 border-slate-700",
                                };

                                return (
                                  <div
                                    key={member.id}
                                    className="bg-[#070D1A] border border-slate-800/90 hover:border-slate-700 rounded-xl p-3 space-y-2.5 transition-colors"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center space-x-2.5 min-w-0">
                                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                                          {getInitials(member.full_name)}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-xs font-bold text-white truncate">
                                              {member.full_name}
                                            </span>
                                            <span className="text-[9px] font-mono text-slate-400">
                                              #{member.id}
                                            </span>
                                            <span
                                              className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full border ${memberRoleBadge.badgeClass}`}
                                            >
                                              {memberRoleBadge.label}
                                            </span>
                                            {effective?.has_custom_permissions && (
                                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                                Custom Perms
                                              </span>
                                            )}
                                            {effective?.has_custom_watch_users && (
                                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                                Custom Watch
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-[11px] text-slate-400 truncate">
                                            {member.email}
                                          </p>
                                        </div>
                                      </div>

                                      {/* Per-user action buttons */}
                                      <div className="flex items-center space-x-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => handleInspectUser(member)}
                                          className="px-2 py-1 rounded-lg bg-[#0B1324] hover:bg-slate-800 border border-slate-700/80 text-[11px] font-semibold text-slate-300 hover:text-white inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                          title="Inspect user effective permissions"
                                        >
                                          <Eye className="w-3 h-3 text-blue-400" />
                                          <span>View</span>
                                        </button>
                                        {editAccess.allowed ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => handleOpenEditUser(member)}
                                              className="px-2.5 py-1 rounded-lg bg-blue-600/90 hover:bg-blue-500 text-[11px] font-semibold text-white inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                            >
                                              <SlidersHorizontal className="w-3 h-3" />
                                              <span>Edit</span>
                                            </button>
                                            {isCustomized && (
                                              <button
                                                type="button"
                                                onClick={() => setConfirmRevokeUser(member)}
                                                title="Revoke custom permissions & watch users (reset to designation defaults)"
                                                className="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-[11px] font-semibold text-amber-300 inline-flex items-center space-x-1 transition-colors cursor-pointer"
                                              >
                                                <RotateCcw className="w-3 h-3" />
                                                <span>Revoke</span>
                                              </button>
                                            )}
                                          </>
                                        ) : (
                                          <span
                                            title={editAccess.reason}
                                            className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-slate-500 inline-flex items-center space-x-1"
                                          >
                                            <Lock className="w-3 h-3" />
                                            <span>
                                              {member.role === "super_admin"
                                                ? "Protected"
                                                : "Locked"}
                                            </span>
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Effective permissions preview for this user */}
                                    <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-800/60">
                                      {loadingUserMap[member.id] && !effective ? (
                                        <span className="text-[10px] text-slate-500 inline-flex items-center space-x-1">
                                          <RefreshCw className="w-3 h-3 animate-spin" />
                                          <span>Loading permissions...</span>
                                        </span>
                                      ) : effectivePerms.length === 0 ? (
                                        <span className="text-[10px] text-rose-400/90 italic">
                                          All permissions revoked (0 active)
                                        </span>
                                      ) : (
                                        <>
                                          {effectivePerms.slice(0, 4).map((p) => {
                                            const scopeInfo = SCOPE_BADGES[p.scope] || {
                                              label: p.scope,
                                              badgeClass:
                                                "bg-slate-800 text-slate-400 border-slate-700",
                                            };
                                            return (
                                              <span
                                                key={p.permission_key}
                                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0B1324] text-slate-300 border border-slate-800 inline-flex items-center space-x-1"
                                              >
                                                <span>{p.permission_key}</span>
                                                <span
                                                  className={`text-[8px] font-bold px-1 rounded border ${scopeInfo.badgeClass}`}
                                                >
                                                  {scopeInfo.label}
                                                </span>
                                              </span>
                                            );
                                          })}
                                          {effectivePerms.length > 4 && (
                                            <span className="text-[10px] text-slate-500 font-semibold px-1">
                                              +{effectivePerms.length - 4} more
                                            </span>
                                          )}
                                        </>
                                      )}

                                      {memberWatches.length > 0 && (
                                        <span className="ml-auto text-[10px] text-purple-300 bg-purple-500/10 border border-purple-500/25 px-1.5 py-0.5 rounded inline-flex items-center space-x-1">
                                          <Eye className="w-2.5 h-2.5" />
                                          <span>{memberWatches.length} watched</span>
                                        </span>
                                      )}
                                      {!isCustomized && effective && (
                                        <span className="ml-auto text-[9px] text-slate-500">
                                          Inherited
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SYSTEM PERMISSION CATALOG */}
        {activeTab === "catalog" && (
          <div className="space-y-5 animate-in fade-in duration-150">
            {/* Search and Category Filter Toolbar */}
            <div className="bg-[#080E1E] border border-slate-800/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by key, description, or module..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#0B1324] border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === "all"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-[#0B1324] text-slate-400 hover:text-white border border-slate-800"
                  }`}
                >
                  All ({permissions.length})
                </button>
                {categories.map((cat) => {
                  const count = permissions.filter(
                    (p) => (CATEGORY_MAP[p.key] || DEFAULT_CATEGORY).category === cat
                  ).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-[#0B1324] text-slate-400 hover:text-white border border-slate-800"
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Permissions Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCatalogPermissions.map((item) => {
                const meta = CATEGORY_MAP[item.key] || DEFAULT_CATEGORY;
                const IconComponent = meta.icon;
                const isCopied = copiedKey === item.key;

                return (
                  <div
                    key={item.key}
                    className="bg-[#080E1E] border border-slate-800/80 hover:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 shadow-sm hover:shadow-md hover:bg-[#091124] group"
                  >
                    <div>
                      {/* Top Row: Category Pill & Copy Action */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center space-x-1.5 ${meta.badgeClass}`}
                        >
                          <IconComponent className="w-3 h-3" />
                          <span>{meta.category}</span>
                        </span>

                        <button
                          onClick={() => handleCopyKey(item.key)}
                          title="Copy permission key"
                          className="text-slate-500 hover:text-slate-300 p-1 rounded-md hover:bg-slate-800/60 transition-colors cursor-pointer"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Permission Key (Mono Pill) */}
                      <div className="mb-2">
                        <code className="text-xs font-mono font-bold text-slate-200 bg-[#0B1324] px-2 py-1 rounded-lg border border-slate-800 block truncate group-hover:text-blue-300 transition-colors">
                          {item.key}
                        </code>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-slate-400 leading-relaxed min-h-[38px]">
                        {item.description}
                      </p>
                    </div>

                    {/* Bottom Metadata: Scope Tiers & Status */}
                    <div className="pt-4 mt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px]">
                      <div className="flex items-center space-x-1 text-slate-400">
                        <span className="text-[10px] uppercase font-bold text-slate-500">Scopes:</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                          own
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                          team
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                          all
                        </span>
                      </div>

                      <span className="text-[10px] font-medium text-emerald-400 flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>Enforced</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* INSPECT USER PERMISSIONS MODAL */}
      {inspectedUser && (() => {
        const inspectedEffective = userEffectiveMap[inspectedUser.id];
        const inspectedPerms = getEffectivePermissionsForUser(inspectedUser);
        const inspectedWatches = getEffectiveWatchUsersForUser(inspectedUser);
        const inspectedEditAccess = canEditTargetUser(inspectedUser);
        const hasCustomPerms = Boolean(inspectedEffective?.has_custom_permissions);
        const hasCustomWatches = Boolean(inspectedEffective?.has_custom_watch_users);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#080E1E] border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-[#0B1324]">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 shadow-sm text-sm">
                    {getInitials(inspectedUser.full_name)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white">
                        {inspectedUser.full_name}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {inspectedEffective?.designation_title ||
                          inspectedUser.designation?.title ||
                          inspectedUser.role}
                      </span>
                      {hasCustomPerms ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Custom Permissions
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700/60">
                          Role Defaults
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{inspectedUser.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedUser(null)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* User Permissions Breakdown Body */}
              <div className="p-6 overflow-y-auto space-y-4 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-slate-800">
                  <span className="text-slate-400 flex items-center space-x-2">
                    <span>
                      Total Effective:{" "}
                      <strong className="text-white">{inspectedPerms.length}</strong>{" "}
                      permissions
                    </span>
                    {isLoadingInspect && (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
                    )}
                  </span>
                  {inspectedUser.manager_name && (
                    <span className="text-slate-400">
                      Reports to:{" "}
                      <strong className="text-blue-400">
                        {inspectedUser.manager_name}
                      </strong>
                    </span>
                  )}
                </div>

                {inspectedPerms.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    This user currently has no effective permissions granted.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {inspectedPerms.map((p) => {
                      const meta = CATEGORY_MAP[p.permission_key] || DEFAULT_CATEGORY;
                      const scopeInfo = SCOPE_BADGES[p.scope] || {
                        label: p.scope,
                        badgeClass: "bg-slate-800 text-slate-400 border-slate-700",
                      };
                      const IconComp = meta.icon;

                      return (
                        <div
                          key={p.permission_key}
                          className="bg-[#0B1324] border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-slate-800/80 flex items-center justify-center shrink-0 text-slate-300">
                              <IconComp className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <code className="text-xs font-mono font-bold text-slate-200">
                                  {p.permission_key}
                                </code>
                                <span
                                  className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${meta.badgeClass}`}
                                >
                                  {meta.category}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {permissions.find((x) => x.key === p.permission_key)
                                  ?.description || "Granted permission"}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 flex items-center space-x-1">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${scopeInfo.badgeClass}`}
                            >
                              SCOPE: {scopeInfo.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Cross-User Analytics Visibility (Watched Targets) Section */}
                {inspectedWatches.length > 0 && (
                  <div className="pt-4 border-t border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                          <Eye className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h4 className="text-xs font-bold text-slate-200">
                              Cross-User Analytics Visibility (Watched Targets)
                            </h4>
                            {hasCustomWatches && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                Custom User Watch List
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Granted authority to inspect analytics reports for{" "}
                            {inspectedWatches.length} team member
                            {inspectedWatches.length === 1 ? "" : "s"}:
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        {inspectedWatches.length} Monitored
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {inspectedWatches.map((target) => (
                        <div
                          key={target.user_id}
                          className="bg-[#0B1324] border border-purple-500/25 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-purple-500/40 transition-colors"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-indigo-700 text-white font-bold flex items-center justify-center shrink-0 text-xs">
                              {getInitials(target.user_name || `U${target.user_id}`)}
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <span className="text-xs font-bold text-slate-100">
                                  {target.user_name || `User #${target.user_id}`}
                                </span>
                                {target.designation_title && (
                                  <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                    {target.designation_title}
                                  </span>
                                )}
                              </div>
                              {target.email && (
                                <p className="text-[11px] text-slate-400">{target.email}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center space-x-2 shrink-0">
                            <span
                              className={`text-[10px] font-semibold px-2.5 py-1 rounded-md border inline-flex items-center space-x-1 ${
                                target.can_view_call_sync
                                  ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
                                  : "bg-slate-800/80 text-slate-500 border-slate-700/50 line-through"
                              }`}
                            >
                              <span>
                                {target.can_view_call_sync ? "✓ Call Sync" : "✕ Call Sync"}
                              </span>
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2.5 py-1 rounded-md border inline-flex items-center space-x-1 ${
                                target.can_view_autodialer
                                  ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                                  : "bg-slate-800/80 text-slate-500 border-slate-700/50 line-through"
                              }`}
                            >
                              <span>
                                {target.can_view_autodialer
                                  ? "✓ Auto Dialer"
                                  : "✕ Auto Dialer"}
                              </span>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3 border-t border-slate-800 bg-[#0B1324] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {inspectedEditAccess.allowed && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = inspectedUser;
                        setInspectedUser(null);
                        handleOpenEditUser(target);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#11203B] hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Customize User Permissions</span>
                    </button>
                  )}
                  {(hasCustomPerms || hasCustomWatches) && inspectedEditAccess.allowed && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = inspectedUser;
                        setInspectedUser(null);
                        setConfirmRevokeUser(target);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Revoke Custom Overrides</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedUser(null)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SHARED PERMISSIONS & WATCH USERS EDITOR MODAL (DESIGNATION OR USER) */}
      <PermissionsEditorModal
        isOpen={Boolean(editingDesignation || editingUser)}
        mode={editingUser ? "user" : "designation"}
        targetId={editingUser ? editingUser.id : editingDesignation?.id || 0}
        title={
          editingUser
            ? editingUser.full_name
            : editingDesignation?.title || "Designation"
        }
        subtitle={
          editingUser
            ? `${editingUser.email} • Role: ${
                userEffectiveMap[editingUser.id]?.designation_title ||
                editingUser.designation?.title ||
                editingUser.role
              }`
            : undefined
        }
        badgeText={
          editingUser
            ? userEffectiveMap[editingUser.id]?.designation_title ||
              editingUser.designation?.title ||
              editingUser.role
            : editingDesignation
            ? `Tier Level ${editingDesignation.level}`
            : undefined
        }
        isLoading={isLoadingEditorModal}
        permissionsCatalog={permissions}
        allUsers={watchUserCandidates}
        initialPermissions={
          editingUser
            ? getEffectivePermissionsForUser(editingUser)
            : editingDesignation?.permissions || []
        }
        baselinePermissions={
          editingUser
            ? (
                designations.find((d) => d.id === editingUser.designation?.id)
                  ?.permissions ||
                (editingUser.designation?.permissions || [])
                  .filter((p) => p.scope !== "none")
                  .map((p) => ({
                    permission_key: p.permission_key,
                    scope: p.scope as PermissionScope,
                  }))
              )
            : []
        }
        initialWatchUsers={
          editingUser
            ? getEffectiveWatchUsersForUser(editingUser)
            : editingDesignation?.watch_users || []
        }
        hasCustomPermissions={
          editingUser
            ? Boolean(userEffectiveMap[editingUser.id]?.has_custom_permissions)
            : false
        }
        hasCustomWatchUsers={
          editingUser
            ? Boolean(userEffectiveMap[editingUser.id]?.has_custom_watch_users)
            : false
        }
        isSaving={isSavingPermissions}
        isResetting={isResettingPermissions}
        canTogglePermission={editingUser ? canTogglePermInUserMode : undefined}
        canSelectScope={editingUser ? canSelectScopeInUserMode : undefined}
        onClose={() => {
          setEditingDesignation(null);
          setEditingUser(null);
        }}
        onSave={handleSaveEditorModal}
        onReset={editingUser ? handleResetEditingUser : undefined}
      />

      {/* CONFIRM REVOKE CUSTOM OVERRIDES (DELETE /admin/users/{id}/permissions) MODAL */}
      {confirmRevokeUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#0B1324] border border-slate-700/90 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Revoke Custom Permissions?
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Reset user permissions &amp; watch users to designation defaults
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#070D1A] border border-slate-800 space-y-1 text-xs">
              <div className="font-bold text-white">{confirmRevokeUser.full_name}</div>
              <div className="text-slate-400">{confirmRevokeUser.email}</div>
              <div className="text-blue-400 font-semibold">
                Designation:{" "}
                {userEffectiveMap[confirmRevokeUser.id]?.designation_title ||
                  confirmRevokeUser.designation?.title ||
                  confirmRevokeUser.role}
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              This will delete all per-user permission grants/revocations and custom watch users for{" "}
              <strong className="text-white">{confirmRevokeUser.full_name}</strong>, restoring their{" "}
              <strong className="text-amber-300">
                {userEffectiveMap[confirmRevokeUser.id]?.designation_title ||
                  confirmRevokeUser.designation?.title ||
                  "role"}
              </strong>{" "}
              default permissions and watch list.
            </p>

            <div className="flex items-center justify-end space-x-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={isResettingPermissions}
                onClick={() => setConfirmRevokeUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResettingPermissions}
                onClick={() => executeRevokeUserOverrides(confirmRevokeUser)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white inline-flex items-center space-x-1.5 transition-colors shadow-lg shadow-amber-600/25 disabled:opacity-50 cursor-pointer"
              >
                {isResettingPermissions ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>
                  {isResettingPermissions ? "Revoking..." : "Revoke & Reset to Defaults"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
