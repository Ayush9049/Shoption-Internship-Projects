'use client';

import React from 'react';
import {
  X,
  SlidersHorizontal,
  ShieldCheck,
  Award,
  PlusCircle,
  UserPlus,
  GitFork,
  Users,
  Home,
} from 'lucide-react';

interface ControlCenterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeItem?: string;
  onSelectItem?: (itemId: string) => void;
}

export const ControlCenterDrawer: React.FC<ControlCenterDrawerProps> = ({
  isOpen,
  onClose,
  activeItem = 'add_user',
  onSelectItem,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] animate-in fade-in duration-200 select-none">
      {/* Backdrop overlay */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer Panel matching screenshot */}
      <div className="absolute top-0 bottom-0 left-0 w-80 max-w-[85vw] bg-[#070D18] border-r border-slate-800/90 text-white flex flex-col justify-between shadow-2xl z-10 animate-in slide-in-from-left duration-300">
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Header Row: Close Button, Title, and Version Tag */}
          <div className="p-4 sm:p-5 flex items-center justify-between border-b border-slate-800/80">
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-2xl bg-[#0D1829] border border-slate-700/60 flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
                title="Close Control Center"
              >
                <X className="w-5 h-5" />
              </button>
              <h3 className="text-lg font-bold text-white tracking-tight">
                LeadLens Control Center
              </h3>
            </div>

            <span className="bg-[#032238] border border-cyan-500/40 text-cyan-400 text-[10px] font-black px-2 py-0.5 rounded-md uppercase shrink-0">
              v1.0 E
            </span>
          </div>

          {/* Subheader Bar: ADMIN MENU */}
          <div className="border-b border-slate-800/80 px-5 py-3 flex items-center space-x-2.5 bg-[#091222]/90">
            <SlidersHorizontal className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="text-xs font-black tracking-wider uppercase text-white">
              ADMIN MENU
            </span>
          </div>

          {/* Menu Sections List */}
          <div className="py-4 space-y-6">
            {/* Section 1: PERMISSIONS SYSTEM */}
            <div className="space-y-1.5">
              <div className="px-5 text-[10.5px] font-extrabold text-slate-400 tracking-wider uppercase">
                PERMISSIONS SYSTEM
              </div>
              <div className="px-3">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('permissions');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'permissions'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <ShieldCheck className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold">Permissions</span>
                  </div>
                  <span className="w-6 h-6 rounded-full bg-[#05283E] text-cyan-400 text-[11px] font-bold flex items-center justify-center border border-cyan-500/30 shrink-0">
                    9
                  </span>
                </button>
              </div>
            </div>

            {/* Section 2: DESIGNATION */}
            <div className="space-y-1.5">
              <div className="px-5 text-[10.5px] font-extrabold text-slate-400 tracking-wider uppercase">
                DESIGNATION
              </div>
              <div className="px-3 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('list_designation');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'list_designation'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Award className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold">List Designation</span>
                  </div>
                  <span className="w-6 h-6 rounded-full bg-[#05283E] text-cyan-400 text-[11px] font-bold flex items-center justify-center border border-cyan-500/30 shrink-0">
                    1
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('add_designation');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'add_designation'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <PlusCircle className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold">Add Designation</span>
                  </div>
                  <span className="bg-emerald-950/90 border border-emerald-500/40 text-emerald-400 text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0">
                    POST
                  </span>
                </button>
              </div>
            </div>

            {/* Section 3: ONBOARDING */}
            <div className="space-y-1.5">
              <div className="px-5 text-[10.5px] font-extrabold text-slate-400 tracking-wider uppercase">
                ONBOARDING
              </div>
              <div className="px-3 space-y-1">
                {/* Active Item: Add User */}
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('add_user');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'add_user' || activeItem === 'registrations'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <UserPlus className="w-4.5 h-4.5 text-cyan-400 shrink-0" />
                    <span className="text-xs font-bold text-white">Add User</span>
                  </div>
                  <span className="bg-[#052B3A] border border-cyan-500/40 text-cyan-400 text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0">
                    POST
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('tree_view');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'tree_view'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <GitFork className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold">Tree View</span>
                  </div>
                  <span className="bg-cyan-950/90 border border-cyan-500/40 text-cyan-400 text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0">
                    GET
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('teams');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'teams'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Users className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold">Teams</span>
                  </div>
                  <span className="w-6 h-6 rounded-full bg-[#05283E] text-cyan-400 text-[11px] font-bold flex items-center justify-center border border-cyan-500/30 shrink-0">
                    2
                  </span>
                </button>
              </div>
            </div>

            {/* Section 4: ACCOUNT & SYSTEM */}
            <div className="space-y-1.5">
              <div className="px-5 text-[10.5px] font-extrabold text-slate-400 tracking-wider uppercase">
                ACCOUNT &amp; SYSTEM
              </div>
              <div className="px-3">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectItem) onSelectItem('settings');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer ${
                    activeItem === 'settings'
                      ? 'bg-[#0F2847] border border-cyan-500/40 text-white font-bold shadow-lg shadow-cyan-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/40 font-medium'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Home className="w-4.5 h-4.5 text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold">Overview &amp; Profile</span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
