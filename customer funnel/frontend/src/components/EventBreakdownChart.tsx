import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import type { EventItem } from '../types';

interface EventBreakdownChartProps {
  events: EventItem[];
}

export default function EventBreakdownChart({ events }: EventBreakdownChartProps) {
  const counts: Record<string, number> = {};
  events.forEach((e) => {
    const name = e.event_name || 'unknown';
    counts[name] = (counts[name] || 0) + 1;
  });

  const colorPalette = ['#9E472A', '#2563EB', '#16A34A', '#F97316', '#8C6D43', '#6F665E'];

  const chartData = Object.entries(counts).map(([name, value], idx) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    value,
    color: colorPalette[idx % colorPalette.length],
  }));

  const total = chartData.reduce((acc, item) => acc + item.value, 0);

  return (
    <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft transition-all duration-300">
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
            Event Breakdown
          </span>
          <span className="rounded-full bg-[#F8F4ED] border border-[#DDD3C6] px-2.5 py-0.5 text-[11px] font-bold text-[#3E362E]">
            {total} Total Events
          </span>
        </div>
        <h2 className="mt-1 text-2xl font-bold text-[#3E362E]">Distribution by Event Type</h2>
      </div>

      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={85}
              paddingAngle={3}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const item = payload[0].payload;
                const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : 0;
                return (
                  <div className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] p-2.5 shadow-md">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <p className="text-xs font-bold text-[#3E362E]">{item.name}</p>
                    </div>
                    <p className="mt-1 text-xs text-[#6F665E] font-semibold">
                      {item.value.toLocaleString()} events ({pct}%)
                    </p>
                  </div>
                );
              }}
            />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: '11px', color: '#3E362E', fontWeight: 600 }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
