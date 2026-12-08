import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import type { EventItem } from '../types';

interface HourlyActivityChartProps {
  events: EventItem[];
}

export default function HourlyActivityChart({ events }: HourlyActivityChartProps) {
  // Aggregate event count by hour of day (0-23)
  const hourlyCounts = new Array(24).fill(0);

  events.forEach((event) => {
    if (!event.created_at) return;
    const date = new Date(event.created_at);
    const hour = date.getHours();
    if (hour >= 0 && hour < 24) {
      hourlyCounts[hour]++;
    }
  });

  const totalHourlyEvents = hourlyCounts.reduce((a, b) => a + b, 0);

  const chartData = hourlyCounts.map((count, hour) => {
    const formattedHour = hour === 0 ? '12 AM' : hour === 12 ? '12 PM' : hour > 12 ? `${hour - 12} PM` : `${hour} AM`;

    return {
      hour: formattedHour,
      events: count,
    };
  });

  const maxEvents = Math.max(...chartData.map((d) => d.events), 1);

  return (
    <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft transition-all duration-300">
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
            Peak Activity Hours
          </span>
          <span className="rounded-full bg-[#F8F4ED] border border-[#DDD3C6] px-2.5 py-0.5 text-[11px] font-bold text-[#3E362E]">
            {totalHourlyEvents} Recorded Events
          </span>
        </div>
        <h2 className="mt-1 text-2xl font-bold text-[#3E362E]">24-Hour Traffic Distribution</h2>
      </div>

      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EADFCF" vertical={false} />
            <XAxis dataKey="hour" stroke="#8C8275" fontSize={10} tickLine={false} axisLine={{ stroke: '#EADFCF' }} />
            <YAxis stroke="#8C8275" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const item = payload[0].payload;
                return (
                  <div className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] p-2.5 shadow-md">
                    <p className="text-xs font-bold text-[#3E362E]">{item.hour}</p>
                    <p className="mt-1 text-xs text-[#9E472A] font-semibold">
                      {item.events.toLocaleString()} Events Activity
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="events" radius={[6, 6, 0, 0]}>
              {chartData.map((entry, index) => {
                const isPeak = entry.events === maxEvents;
                return (
                  <Cell
                    key={`cell-${index}`}
                    fill={isPeak ? '#9E472A' : '#B89B72'}
                    fillOpacity={isPeak ? 1 : 0.7}
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
