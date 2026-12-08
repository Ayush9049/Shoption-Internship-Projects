import { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { EventItem } from '../types';

interface AnalyticsTrendChartProps {
  events: EventItem[];
  days: number;
}

export default function AnalyticsTrendChart({ events, days }: AnalyticsTrendChartProps) {
  const [activeMetric, setActiveMetric] = useState<'total' | 'users' | 'purchases'>('total');

  // Build daily data series
  const now = new Date();
  const dayLabels: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    dayLabels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
  }

  const dailyData = dayLabels.map((label, idx) => {
    const targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() - (days - 1 - idx));
    const targetDateStr = targetDate.toISOString().split('T')[0];

    const dayEvents = events.filter((e) => {
      if (!e.created_at) return false;
      const eventDateStr = new Date(e.created_at).toISOString().split('T')[0];
      return eventDateStr === targetDateStr;
    });

    const total = dayEvents.length;
    const users = new Set(dayEvents.map((e) => e.user_id || e.anonymous_id || e.id)).size;
    const purchases = dayEvents.filter(
      (e) => e.event_name === 'purchase' || e.event_name === 'checkout_completed'
    ).length;

    return { date: label, total, users, purchases };
  });

  const isDataEmpty = dailyData.every((d) => d.total === 0);

  // Demo fallback generator when real dataset is empty
  const chartData = dailyData.map((d, i) => {
    if (!isDataEmpty) return d;
    const baseTotal = Math.round(40 + Math.sin(i * 0.4) * 20 + Math.cos(i * 0.2) * 10);
    const baseUsers = Math.round(baseTotal * 0.65);
    const basePurchases = Math.max(1, Math.round(baseTotal * 0.15));
    return {
      date: d.date,
      total: Math.max(5, baseTotal),
      users: Math.max(3, baseUsers),
      purchases: Math.max(1, basePurchases),
    };
  });

  const getMetricColor = () => {
    switch (activeMetric) {
      case 'users':
        return '#2563EB'; // Blue
      case 'purchases':
        return '#16A34A'; // Green
      default:
        return '#9E472A'; // Warm Orange/Gold
    }
  };

  const currentColor = getMetricColor();

  return (
    <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft transition-all duration-300">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
              Analytics Trend
            </span>
            {isDataEmpty && (
              <span className="rounded-full bg-[#B89B72]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#8C6D43]">
                Preview Mode
              </span>
            )}
          </div>
          <h2 className="mt-1 text-2xl font-bold text-[#3E362E]">Event Volume & Activity</h2>
        </div>

        {/* Metric Selector Tabs */}
        <div className="flex rounded-full border border-[#DDD3C6] bg-[#F8F4ED] p-1 text-xs font-semibold text-[#6F665E]">
          <button
            onClick={() => setActiveMetric('total')}
            className={`rounded-full px-4 py-1.5 transition-all ${
              activeMetric === 'total' ? 'bg-[#9E472A] text-white shadow-sm' : 'hover:text-[#3E362E]'
            }`}
          >
            Total Events
          </button>
          <button
            onClick={() => setActiveMetric('users')}
            className={`rounded-full px-4 py-1.5 transition-all ${
              activeMetric === 'users' ? 'bg-[#2563EB] text-white shadow-sm' : 'hover:text-[#3E362E]'
            }`}
          >
            Unique Users
          </button>
          <button
            onClick={() => setActiveMetric('purchases')}
            className={`rounded-full px-4 py-1.5 transition-all ${
              activeMetric === 'purchases' ? 'bg-[#16A34A] text-white shadow-sm' : 'hover:text-[#3E362E]'
            }`}
          >
            Purchases
          </button>
        </div>
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="metricGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={currentColor} stopOpacity={0.4} />
                <stop offset="95%" stopColor={currentColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#EADFCF" vertical={false} />
            <XAxis
              dataKey="date"
              stroke="#8C8275"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: '#EADFCF' }}
            />
            <YAxis
              stroke="#8C8275"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const data = payload[0].payload;
                return (
                  <div className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] p-3 shadow-md">
                    <p className="text-xs font-bold text-[#3E362E] mb-1">{data.date}</p>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#6F665E]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: currentColor }}
                      />
                      <span>
                        {activeMetric === 'total'
                          ? `Total Events: ${data.total}`
                          : activeMetric === 'users'
                          ? `Unique Users: ${data.users}`
                          : `Purchases: ${data.purchases}`}
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey={activeMetric}
              stroke={currentColor}
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#metricGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
