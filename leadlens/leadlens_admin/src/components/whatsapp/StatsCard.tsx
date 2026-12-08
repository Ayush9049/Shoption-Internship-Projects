import React from 'react';
import * as Lucide from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  description?: string;
  iconName: keyof typeof Lucide;
  trend?: {
    value: string;
    type: 'positive' | 'negative' | 'neutral';
  };
}

export function StatsCard({ title, value, description, iconName, trend }: StatsCardProps) {
  // Dynamically resolve icon from Lucide package
  const IconComponent = (Lucide as any)[iconName] as React.ComponentType<{ className?: string }>;

  return (
    <div className="bg-[#080E1E] p-5 rounded-2xl border border-slate-800/80 shadow-lg hover:border-slate-700/80 transition-all duration-300">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-400 tracking-wide uppercase">{title}</span>
        <div className="p-2.5 bg-blue-600/20 text-cyan-400 border border-blue-500/30 rounded-xl">
          {IconComponent && <IconComponent className="h-4 w-4" />}
        </div>
      </div>
      
      <div className="mt-3">
        <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-100">{value}</h3>
        
        {(description || trend) && (
          <div className="mt-2 flex items-center gap-2 text-xs">
            {trend && (
              <span className={`font-semibold px-2 py-0.5 rounded-full text-[11px] ${
                trend.type === 'positive' ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/30' : 
                trend.type === 'negative' ? 'text-rose-400 bg-rose-500/10 border border-rose-500/30' : 
                'text-slate-400 bg-slate-800/60'
              }`}>
                {trend.value}
              </span>
            )}
            {description && <span className="text-slate-400 text-xs">{description}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
