import React from 'react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toUpperCase();

  let bgClass = 'bg-slate-800/80 text-slate-300 border-slate-700/60';
  let dotClass = 'bg-slate-400';

  if (normalized === 'APPROVED' || normalized === 'COMPLETED' || normalized === 'SUCCESS') {
    bgClass = 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30 shadow-xs shadow-emerald-950/40';
    dotClass = 'bg-emerald-400';
  } else if (normalized === 'PENDING' || normalized === 'IN_PROGRESS' || normalized === 'SENDING') {
    bgClass = 'bg-amber-950/60 text-amber-400 border-amber-500/30 shadow-xs shadow-amber-950/40';
    dotClass = 'bg-amber-400';
  } else if (normalized === 'SCHEDULED') {
    bgClass = 'bg-cyan-950/60 text-cyan-400 border-cyan-500/30 shadow-xs shadow-cyan-950/40';
    dotClass = 'bg-cyan-400';
  } else if (normalized === 'REJECTED' || normalized === 'FAILED' || normalized === 'CANCELLED') {
    bgClass = 'bg-rose-950/60 text-rose-400 border-rose-500/30 shadow-xs shadow-rose-950/40';
    dotClass = 'bg-rose-400';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${bgClass}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass} animate-pulse`} />
      {status}
    </span>
  );
}
