"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Eye,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  DesignationWatchUserItem,
  PermissionItem,
  PermissionScope,
  PermissionWithScope,
} from "@/types/api";
import { CATEGORY_MAP, DEFAULT_CATEGORY } from "./permissionMeta";

export interface WatchUserCandidate {
  id: number;
  full_name: string;
  email: string;
  role: string;
  designationTitle?: string | null;
}

export interface PermissionsEditorModalProps {
  isOpen: boolean;
  mode: "designation" | "user";
  targetId: number;
  title: string;
  subtitle?: string;
  badgeText?: string;
  isLoading?: boolean;
  permissionsCatalog: PermissionItem[];
  allUsers: WatchUserCandidate[];
  initialPermissions: PermissionWithScope[];
  baselinePermissions?: PermissionWithScope[];
  initialWatchUsers: DesignationWatchUserItem[];
  hasCustomPermissions?: boolean;
  hasCustomWatchUsers?: boolean;
  isSaving: boolean;
  isResetting?: boolean;
  canTogglePermission?: (permKey: string) => boolean;
  canSelectScope?: (permKey: string, scope: PermissionScope) => boolean;
  onClose: () => void;
  onSave: (
    permissions: PermissionWithScope[],
    watchUsers: DesignationWatchUserItem[] | null
  ) => Promise<void> | void;
  onReset?: () => Promise<void> | void;
}

/**
 * Shared modal for configuring either designation-level or user-level permissions and watch users.
 */
export function PermissionsEditorModal({
  isOpen,
  mode,
  targetId,
  title,
  subtitle,
  badgeText,
  isLoading = false,
  permissionsCatalog,
  allUsers,
  initialPermissions,
  baselinePermissions = [],
  initialWatchUsers,
  hasCustomPermissions = false,
  hasCustomWatchUsers = false,
  isSaving,
  isResetting = false,
  canTogglePermission,
  canSelectScope,
  onClose,
  onSave,
  onReset,
}: PermissionsEditorModalProps) {
  const [editPermissionsMap, setEditPermissionsMap] = useState<
    Record<string, PermissionScope>
  >({});
  const [editWatchUsers, setEditWatchUsers] = useState<DesignationWatchUserItem[]>([]);
  const [watchMode, setWatchMode] = useState<"inherit" | "custom">("inherit");
  const [defaultWatchSync, setDefaultWatchSync] = useState<boolean>(true);
  const [defaultWatchAutodialer, setDefaultWatchAutodialer] = useState<boolean>(false);
  const [selectedWatchUserId, setSelectedWatchUserId] = useState<number>(0);
  const [watchUserDropOpen, setWatchUserDropOpen] = useState<boolean>(false);
  const [modalSearch, setModalSearch] = useState<string>("");

  const watchUserDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const map: Record<string, PermissionScope> = {};
    initialPermissions.forEach((p) => {
      map[p.permission_key] = p.scope;
    });
    setEditPermissionsMap(map);

    setEditWatchUsers(
      initialWatchUsers.map((w) => ({
        user_id: w.user_id,
        user_name: w.user_name || undefined,
        email: w.email || undefined,
        designation_title: w.designation_title || undefined,
        can_view_call_sync: w.can_view_call_sync ?? true,
        can_view_autodialer: w.can_view_autodialer ?? false,
      }))
    );

    if (mode === "designation") {
      setWatchMode("custom");
    } else {
      setWatchMode(hasCustomWatchUsers ? "custom" : "inherit");
    }
    setSelectedWatchUserId(0);
    setWatchUserDropOpen(false);
  }, [isOpen, mode, targetId, initialPermissions, initialWatchUsers, hasCustomWatchUsers]);

  useEffect(() => {
    if (!isOpen) setModalSearch("");
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        watchUserDropRef.current &&
        !watchUserDropRef.current.contains(e.target as Node)
      ) {
        setWatchUserDropOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const baselineMap = useMemo(() => {
    const map: Record<string, PermissionScope> = {};
    baselinePermissions.forEach((p) => {
      map[p.permission_key] = p.scope;
    });
    return map;
  }, [baselinePermissions]);

  const filteredPermissions = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    if (!q) return permissionsCatalog;
    return permissionsCatalog.filter((p) => {
      const meta = CATEGORY_MAP[p.key] || DEFAULT_CATEGORY;
      return (
        p.key.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        meta.category.toLowerCase().includes(q)
      );
    });
  }, [permissionsCatalog, modalSearch]);

  if (!isOpen) return null;

  const isPermToggleAllowed = (key: string): boolean => {
    if (!canTogglePermission) return true;
    return canTogglePermission(key);
  };

  const isScopeAllowed = (key: string, scope: PermissionScope): boolean => {
    if (!canSelectScope) return true;
    return canSelectScope(key, scope);
  };

  const getDefaultScopeForToggle = (key: string): PermissionScope => {
    const baseline = baselineMap[key];
    if (baseline && isScopeAllowed(key, baseline)) return baseline;
    if (isScopeAllowed(key, "own")) return "own";
    if (isScopeAllowed(key, "team")) return "team";
    return "all";
  };

  const handleTogglePerm = (key: string) => {
    if (!isPermToggleAllowed(key)) return;
    setEditPermissionsMap((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = getDefaultScopeForToggle(key);
      }
      return next;
    });
  };

  const handleChangeScope = (key: string, scope: PermissionScope) => {
    if (!isScopeAllowed(key, scope)) return;
    setEditPermissionsMap((prev) => ({
      ...prev,
      [key]: scope,
    }));
  };

  const handleToggleWatchOption = (
    userId: number,
    field: "can_view_call_sync" | "can_view_autodialer"
  ) => {
    setWatchMode("custom");
    setEditWatchUsers((prev) =>
      prev.map((w) => (w.user_id === userId ? { ...w, [field]: !w[field] } : w))
    );
  };

  const handleAddWatchUser = (userId: number) => {
    if (!userId || userId === 0) return;
    const target = allUsers.find((u) => u.id === userId);
    setWatchMode("custom");
    setEditWatchUsers((prev) => {
      if (prev.some((w) => w.user_id === userId)) return prev;
      return [
        ...prev,
        {
          user_id: userId,
          user_name: target?.full_name || `User #${userId}`,
          email: target?.email,
          designation_title: target?.designationTitle || undefined,
          can_view_call_sync: defaultWatchSync,
          can_view_autodialer: defaultWatchAutodialer,
        },
      ];
    });
    setSelectedWatchUserId(0);
  };

  const handleRemoveWatchUser = (userId: number) => {
    setWatchMode("custom");
    setEditWatchUsers((prev) => prev.filter((w) => w.user_id !== userId));
  };

  const handleSaveClick = async () => {
    const payloadPermissions: PermissionWithScope[] = Object.entries(
      editPermissionsMap
    ).map(([permission_key, scope]) => ({
      permission_key,
      scope,
    }));

    const isWatchAnalyticsEnabled = Boolean(editPermissionsMap["watch_analytics"]);

    let payloadWatchUsers: DesignationWatchUserItem[] | null;
    if (mode === "designation") {
      payloadWatchUsers = isWatchAnalyticsEnabled
        ? editWatchUsers.map((w) => ({
            user_id: w.user_id,
            can_view_call_sync: Boolean(w.can_view_call_sync),
            can_view_autodialer: Boolean(w.can_view_autodialer),
          }))
        : [];
    } else if (watchMode === "inherit" && !hasCustomWatchUsers) {
      // Keep inheriting designation watch users unless explicitly customized
      payloadWatchUsers = null;
    } else {
      payloadWatchUsers = isWatchAnalyticsEnabled
        ? editWatchUsers.map((w) => ({
            user_id: w.user_id,
            can_view_call_sync: Boolean(w.can_view_call_sync),
            can_view_autodialer: Boolean(w.can_view_autodialer),
          }))
        : [];
    }

    await onSave(payloadPermissions, payloadWatchUsers);
  };

  const handleRevokeAll = () => {
    setEditPermissionsMap((prev) => {
      const next: Record<string, PermissionScope> = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (!isPermToggleAllowed(k)) {
          next[k] = v;
        }
      });
      return next;
    });
  };

  const candidateUsers =
    mode === "user" ? allUsers.filter((u) => u.id !== targetId) : allUsers;

  const isCustomized = hasCustomPermissions || hasCustomWatchUsers;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#080E1E] border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-3 bg-[#0B1324]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
              <h3 className="text-base font-bold text-white truncate">
                {mode === "designation"
                  ? `Configure Role Permissions: ${title}`
                  : `Configure User Permissions: ${title}`}
              </h3>
              {badgeText && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {badgeText}
                </span>
              )}
              {mode === "user" && isCustomized && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Custom Overrides Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {subtitle ||
                (mode === "designation"
                  ? "Select allowed permissions and specify access scope level for each."
                  : "Changes are auto-diffed against this user's designation. Unchecking a role permission revokes it for this user only.")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Quick Action Bar */}
        <div className="px-6 py-3 border-b border-slate-800/80 bg-[#080E1E] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={modalSearch}
              onChange={(e) => setModalSearch(e.target.value)}
              placeholder="Filter permissions by key or category..."
              className="w-full bg-[#0B1324] border border-slate-800 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
            {modalSearch && (
              <button
                type="button"
                onClick={() => setModalSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {mode === "user" && (
            <button
              type="button"
              onClick={handleRevokeAll}
              disabled={isSaving || isResetting}
              title="Uncheck all permissions in draft (saves empty list via PATCH)"
              className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              Clear All
            </button>
          )}
        </div>

        {/* Permissions Checkbox & Scope Selector List */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-400" />
              <span className="text-xs">Loading effective permissions...</span>
            </div>
          ) : (
            filteredPermissions.map((perm) => {
              const isSelected = Boolean(editPermissionsMap[perm.key]);
              const currentScope: PermissionScope = editPermissionsMap[perm.key] || "own";
              const meta = CATEGORY_MAP[perm.key] || DEFAULT_CATEGORY;
              const toggleAllowed = isPermToggleAllowed(perm.key);
              const baseScope = baselineMap[perm.key];

              let diffBadge: { label: string; cls: string } | null = null;
              if (mode === "user") {
                if (isSelected && !baseScope) {
                  diffBadge = {
                    label: "Custom Added",
                    cls: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
                  };
                } else if (isSelected && baseScope && baseScope !== currentScope) {
                  diffBadge = {
                    label: `Role: ${baseScope.toUpperCase()} -> ${currentScope.toUpperCase()}`,
                    cls: "bg-amber-500/10 text-amber-300 border-amber-500/30",
                  };
                } else if (isSelected && baseScope === currentScope) {
                  diffBadge = {
                    label: "Role Default",
                    cls: "bg-slate-800/80 text-slate-400 border-slate-700/60",
                  };
                } else if (!isSelected && baseScope) {
                  diffBadge = {
                    label: "Revoked from Role",
                    cls: "bg-rose-500/10 text-rose-300 border-rose-500/30",
                  };
                }
              }

              return (
                <div
                  key={perm.key}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isSelected
                      ? "bg-[#0B1324] border-blue-500/40"
                      : !isSelected && baseScope && mode === "user"
                      ? "bg-rose-950/10 border-rose-500/25"
                      : "bg-[#0B1324]/40 border-slate-800/80 hover:border-slate-700/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* Checkbox & Description */}
                    <label
                      className={`flex items-start space-x-3 flex-1 ${
                        toggleAllowed ? "cursor-pointer" : "cursor-not-allowed opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={!toggleAllowed}
                        onChange={() => handleTogglePerm(perm.key)}
                        className="mt-0.5 rounded border-slate-700 text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer w-4 h-4 disabled:cursor-not-allowed"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-mono font-bold text-slate-100">
                            {perm.key}
                          </span>
                          <span
                            className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${meta.badgeClass}`}
                          >
                            {meta.category}
                          </span>
                          {diffBadge && (
                            <span
                              className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${diffBadge.cls}`}
                            >
                              {diffBadge.label}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {perm.description}
                        </p>
                      </div>
                    </label>

                    {/* Scope Selector */}
                    {isSelected && (
                      <div className="shrink-0 flex items-center space-x-1 bg-[#080E1E] p-1 rounded-lg border border-slate-800">
                        {(["own", "team", "all"] as PermissionScope[]).map((scopeOption) => {
                          const allowed = isScopeAllowed(perm.key, scopeOption);
                          return (
                            <button
                              key={scopeOption}
                              type="button"
                              disabled={!allowed}
                              title={
                                allowed
                                  ? `Set scope to ${scopeOption}`
                                  : "Scope exceeds your own access level"
                              }
                              onClick={() => handleChangeScope(perm.key, scopeOption)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                                currentScope === scopeOption
                                  ? "bg-blue-600 text-white"
                                  : allowed
                                  ? "text-slate-400 hover:text-white cursor-pointer"
                                  : "text-slate-600 opacity-40 cursor-not-allowed"
                              }`}
                            >
                              {scopeOption}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* WATCH ANALYTICS CONFIGURATION */}
                  {perm.key === "watch_analytics" && isSelected && (
                    <div className="mt-3.5 pt-3.5 border-t border-purple-900/40 space-y-3.5 bg-[#070D1A]/90 p-4 rounded-xl border">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2">
                          <Eye className="w-4 h-4 text-purple-400" />
                          <span className="text-xs font-bold text-white">
                            Watch Analytics Access Configuration
                          </span>
                        </div>
                        <span className="text-[10px] text-purple-300 font-mono font-semibold bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                          {mode === "user" && watchMode === "inherit" && !hasCustomWatchUsers
                            ? `Inherited (${editWatchUsers.length})`
                            : `${editWatchUsers.length} user${
                                editWatchUsers.length === 1 ? "" : "s"
                              } watched`}
                        </span>
                      </div>

                      {mode === "user" && !hasCustomWatchUsers && (
                        <div className="bg-[#091122] border border-slate-800 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-300">
                            {watchMode === "inherit"
                              ? "Currently inheriting watch targets from the user's designation."
                              : "Customizing watch targets for this user only (overrides designation)."}
                          </span>
                          <div className="flex items-center space-x-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setWatchMode("inherit");
                                setEditWatchUsers(initialWatchUsers);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                                watchMode === "inherit"
                                  ? "bg-blue-600 text-white"
                                  : "bg-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              Inherit Role
                            </button>
                            <button
                              type="button"
                              onClick={() => setWatchMode("custom")}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                                watchMode === "custom"
                                  ? "bg-purple-600 text-white"
                                  : "bg-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              Customize
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Grant delegated visibility to watch cross-team or specific team members. Choose user(s) to watch and configure visibility flags:
                      </p>

                      {/* User Dropdown Selector */}
                      <div className="bg-[#091122] border border-slate-800 p-3 rounded-xl space-y-3">
                        <div className="text-[11px] font-semibold text-slate-300">
                          Add a user to watch:
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <div ref={watchUserDropRef} className="relative flex-1">
                            <button
                              type="button"
                              onClick={() => setWatchUserDropOpen((o) => !o)}
                              className="w-full flex items-center justify-between gap-2 bg-[#050B17] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none cursor-pointer"
                            >
                              <span
                                className={
                                  selectedWatchUserId === 0
                                    ? "text-slate-400"
                                    : "text-slate-200"
                                }
                              >
                                {selectedWatchUserId === 0
                                  ? "Choose a user to watch analytics for..."
                                  : (() => {
                                      const u = candidateUsers.find(
                                        (x) => x.id === selectedWatchUserId
                                      );
                                      return u
                                        ? `${u.full_name} (${
                                            u.designationTitle || u.role
                                          }) - ID #${u.id}`
                                        : "Choose a user...";
                                    })()}
                              </span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
                                  watchUserDropOpen ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                            {watchUserDropOpen && (
                              <div className="absolute top-full left-0 right-0 mt-1 bg-[#050B17] border border-slate-700/60 rounded-xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedWatchUserId(0);
                                    setWatchUserDropOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${
                                    selectedWatchUserId === 0
                                      ? "bg-blue-600/20 text-blue-300"
                                      : "text-slate-400 hover:bg-slate-800/60"
                                  }`}
                                >
                                  <span>Choose a user to watch analytics for...</span>
                                  {selectedWatchUserId === 0 && (
                                    <Check className="w-3 h-3" />
                                  )}
                                </button>
                                {candidateUsers
                                  .filter(
                                    (u) => !editWatchUsers.some((w) => w.user_id === u.id)
                                  )
                                  .map((u) => (
                                    <button
                                      key={u.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedWatchUserId(u.id);
                                        setWatchUserDropOpen(false);
                                      }}
                                      className={`w-full flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors ${
                                        selectedWatchUserId === u.id
                                          ? "bg-blue-600/20 text-blue-300"
                                          : "text-slate-200 hover:bg-slate-800/60"
                                      }`}
                                    >
                                      <span>
                                        {u.full_name} ({u.designationTitle || u.role}) - ID #
                                        {u.id}
                                      </span>
                                      {selectedWatchUserId === u.id && (
                                        <Check className="w-3 h-3" />
                                      )}
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={selectedWatchUserId === 0}
                            onClick={() => handleAddWatchUser(selectedWatchUserId)}
                            className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white rounded-xl text-xs font-semibold inline-flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shrink-0 shadow-sm shadow-purple-500/20"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Watch User</span>
                          </button>
                        </div>

                        {/* Default Checkbox flags */}
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                          <span className="text-[10px] uppercase font-mono text-slate-400 font-bold">
                            Default Permissions:
                          </span>

                          <label className="flex items-center space-x-2 cursor-pointer select-none text-slate-300 hover:text-white">
                            <input
                              type="checkbox"
                              checked={defaultWatchSync}
                              onChange={(e) => setDefaultWatchSync(e.target.checked)}
                              className="rounded border-slate-700 text-purple-600 focus:ring-0 focus:ring-offset-0 cursor-pointer w-4 h-4"
                            />
                            <span className="text-xs font-mono font-medium text-slate-200">
                              &quot;can_view_call_sync&quot;:{" "}
                              {defaultWatchSync ? "true" : "false"}
                            </span>
                          </label>

                          <label className="flex items-center space-x-2 cursor-pointer select-none text-slate-300 hover:text-white">
                            <input
                              type="checkbox"
                              checked={defaultWatchAutodialer}
                              onChange={(e) =>
                                setDefaultWatchAutodialer(e.target.checked)
                              }
                              className="rounded border-slate-700 text-purple-600 focus:ring-0 focus:ring-offset-0 cursor-pointer w-4 h-4"
                            />
                            <span className="text-xs font-mono font-medium text-slate-200">
                              &quot;can_view_autodialer&quot;:{" "}
                              {defaultWatchAutodialer ? "true" : "false"}
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Configured Watch Users List */}
                      {editWatchUsers.length > 0 ? (
                        <div className="space-y-2 mt-2">
                          <div className="text-[11px] font-semibold text-slate-400">
                            Configured Watch Users:
                          </div>
                          {editWatchUsers.map((watch) => (
                            <div
                              key={watch.user_id}
                              className="bg-[#0B1426] border border-slate-800 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center space-x-2">
                                  <span className="text-xs font-bold text-slate-100 truncate">
                                    {watch.user_name || `User ID #${watch.user_id}`}
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-[#172554] text-[#60A5FA] border border-[#1E40AF]">
                                    ID #{watch.user_id}
                                  </span>
                                  {watch.designation_title && (
                                    <span className="text-[10px] text-cyan-400">
                                      • {watch.designation_title}
                                    </span>
                                  )}
                                </div>
                                {watch.email && (
                                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {watch.email}
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 shrink-0 bg-[#050B17] px-3 py-1.5 rounded-lg border border-slate-800">
                                <label className="flex items-center space-x-1.5 cursor-pointer select-none text-slate-300 hover:text-white">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(watch.can_view_call_sync)}
                                    onChange={() =>
                                      handleToggleWatchOption(
                                        watch.user_id,
                                        "can_view_call_sync"
                                      )
                                    }
                                    className="rounded border-slate-700 text-purple-600 focus:ring-0 focus:ring-offset-0 cursor-pointer w-3.5 h-3.5"
                                  />
                                  <span className="text-[11px] font-mono">
                                    call_sync:{" "}
                                    <strong
                                      className={
                                        watch.can_view_call_sync
                                          ? "text-emerald-400"
                                          : "text-slate-500"
                                      }
                                    >
                                      {watch.can_view_call_sync ? "true" : "false"}
                                    </strong>
                                  </span>
                                </label>

                                <label className="flex items-center space-x-1.5 cursor-pointer select-none text-slate-300 hover:text-white">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(watch.can_view_autodialer)}
                                    onChange={() =>
                                      handleToggleWatchOption(
                                        watch.user_id,
                                        "can_view_autodialer"
                                      )
                                    }
                                    className="rounded border-slate-700 text-purple-600 focus:ring-0 focus:ring-offset-0 cursor-pointer w-3.5 h-3.5"
                                  />
                                  <span className="text-[11px] font-mono">
                                    autodialer:{" "}
                                    <strong
                                      className={
                                        watch.can_view_autodialer
                                          ? "text-emerald-400"
                                          : "text-slate-500"
                                      }
                                    >
                                      {watch.can_view_autodialer ? "true" : "false"}
                                    </strong>
                                  </span>
                                </label>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveWatchUser(watch.user_id)}
                                  className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors cursor-pointer"
                                  title="Remove watch access"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500 italic bg-[#050B17]/60 p-2.5 rounded-lg border border-slate-800/60 text-center">
                          No watched users assigned yet. Choose a user from the dropdown above to grant delegated analytics access.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-[#0B1324] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <span className="text-xs text-slate-400">
              <strong className="text-white">
                {Object.keys(editPermissionsMap).length}
              </strong>{" "}
              permissions enabled
            </span>
            {mode === "user" && isCustomized && onReset && (
              <button
                type="button"
                disabled={isSaving || isResetting || isLoading}
                onClick={onReset}
                className="px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isResetting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Revoke Custom (Reset to Role)</span>
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:text-white hover:bg-slate-800 font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving || isResetting || isLoading}
              onClick={handleSaveClick}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer shadow-md shadow-blue-500/20 disabled:opacity-50"
            >
              {isSaving ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Save Permissions</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
