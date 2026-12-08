'use client';

import React from 'react';
import { CompanyRegistration } from '@/types/registration';
import { Building2, Clock, CheckCircle2, XCircle, TrendingUp } from 'lucide-react';

interface StatsCardsProps {
  registrations: CompanyRegistration[];
}

// Mini Bar Chart graphic for top right of each analytics card
const MiniBarChart = ({ activeColor }: { activeColor: string }) => {
  return (
    <div className="flex items-end space-x-1 h-5">
      <div className={`w-1 h-1.5 rounded-[1px] ${activeColor} opacity-40`} />
      <div className={`w-1 h-2.5 rounded-[1px] ${activeColor} opacity-65`} />
      <div className={`w-1 h-4 rounded-[1px] ${activeColor} opacity-85`} />
      <div className={`w-1 h-5 rounded-[1px] ${activeColor}`} />
    </div>
  );
};

export const StatsCards: React.FC<StatsCardsProps> = ({ registrations = [] }) => {
  // 100% Realtime dynamic calculation from registrations data
  const totalCount = registrations.length;

  const pendingCount = registrations.filter((reg) => {
    const s = (reg.status || '').toString().toLowerCase().trim();
    return s === 'new' || s === 'pending' || s === 'reviewed' || !s;
  }).length;

  const approvedCount = registrations.filter((reg) => {
    const s = (reg.status || '').toString().toLowerCase().trim();
    return s === 'approved' || s.includes('approve');
  }).length;

  const rejectedCount = registrations.filter((reg) => {
    const s = (reg.status || '').toString().toLowerCase().trim();
    return s === 'rejected' || s.includes('reject');
  }).length;

  // Calculate real-time new registrations in the last 30 days
  const newThisMonth = React.useMemo(() => {
    // eslint-disable-next-line react-hooks/purity
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return registrations.filter(
      (reg) => new Date(reg.registeredAt).getTime() >= thirtyDaysAgo
    ).length;
  }, [registrations]);

  // Format single digit counts to double digit (e.g. 1 -> 01, 8 -> 08, 0 -> 00)
  const formatValue = (num: number) => (num < 10 ? `0${num}` : `${num}`);

  // Real-time approval & rejection rates
  const approvalRate = totalCount > 0 ? ((approvedCount / totalCount) * 100).toFixed(1) : '0.0';
  const rejectionRate = totalCount > 0 ? ((rejectedCount / totalCount) * 100).toFixed(1) : '0.0';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {/* Card 1: Total Organizations */}
      <div className="bg-[#0B1220] border border-slate-800/90 rounded-2xl p-4 sm:p-4.5 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-slate-700/80 transition-all duration-200">
        <div className="flex items-start justify-between">
          <div className="p-2 rounded-xl bg-[#0E2442] border border-blue-900/50 text-[#38BDF8]">
            <Building2 className="w-4 h-4" />
          </div>
          <MiniBarChart activeColor="bg-[#38BDF8]" />
        </div>

        <div className="mt-3 space-y-0.5">
          <div className="text-[11px] font-medium text-slate-400">Total Organizations</div>
          <div className="text-2xl font-black text-white font-sans tracking-tight">
            {formatValue(totalCount)}
          </div>
        </div>

        <div className="mt-2.5 flex items-center space-x-1 text-[11px] font-semibold text-emerald-400">
          <TrendingUp className="w-3 h-3 text-emerald-400" />
          <span>+{newThisMonth} this month</span>
        </div>
      </div>

      {/* Card 2: Pending Review */}
      <div className="bg-[#0B1220] border border-slate-800/90 rounded-2xl p-4 sm:p-4.5 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-slate-700/80 transition-all duration-200">
        <div className="flex items-start justify-between">
          <div className="p-2 rounded-xl bg-[#281A08] border border-amber-900/50 text-[#F59E0B]">
            <Clock className="w-4 h-4" />
          </div>
          <MiniBarChart activeColor="bg-[#F59E0B]" />
        </div>

        <div className="mt-3 space-y-0.5">
          <div className="text-[11px] font-medium text-slate-400">Pending Review</div>
          <div className="text-2xl font-black text-[#F59E0B] font-sans tracking-tight">
            {formatValue(pendingCount)}
          </div>
        </div>

        <div className="mt-2.5 text-[11px] font-semibold text-[#F59E0B]">
          Require your attention
        </div>
      </div>

      {/* Card 3: Approved */}
      <div className="bg-[#0B1220] border border-slate-800/90 rounded-2xl p-4 sm:p-4.5 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-slate-700/80 transition-all duration-200">
        <div className="flex items-start justify-between">
          <div className="p-2 rounded-xl bg-[#092B1B] border border-emerald-900/50 text-[#10B981]">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <MiniBarChart activeColor="bg-[#10B981]" />
        </div>

        <div className="mt-3 space-y-0.5">
          <div className="text-[11px] font-medium text-slate-400">Approved</div>
          <div className="text-2xl font-black text-white font-sans tracking-tight">
            {formatValue(approvedCount)}
          </div>
        </div>

        <div className="mt-2.5 text-[11px] font-semibold text-[#10B981]">
          {approvalRate}% <span className="text-slate-400 font-normal">approval rate</span>
        </div>
      </div>

      {/* Card 4: Rejected */}
      <div className="bg-[#0B1220] border border-slate-800/90 rounded-2xl p-4 sm:p-4.5 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-slate-700/80 transition-all duration-200">
        <div className="flex items-start justify-between">
          <div className="p-2 rounded-xl bg-[#360E18] border border-rose-900/50 text-[#F43F5E]">
            <XCircle className="w-4 h-4" />
          </div>
          <MiniBarChart activeColor="bg-[#F43F5E]" />
        </div>

        <div className="mt-3 space-y-0.5">
          <div className="text-[11px] font-medium text-slate-400">Rejected</div>
          <div className="text-2xl font-black text-white font-sans tracking-tight">
            {formatValue(rejectedCount)}
          </div>
        </div>

        <div className="mt-2.5 text-[11px] font-semibold text-[#F43F5E]">
          {rejectionRate}% <span className="text-slate-400 font-normal">of registrations</span>
        </div>
      </div>
    </div>
  );
};
