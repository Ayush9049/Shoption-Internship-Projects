import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import type { EventItem } from '../types';

interface UserTypeBreakdownChartProps {
  events: EventItem[];
}

export default function UserTypeBreakdownChart({ events }: UserTypeBreakdownChartProps) {
  // Group events by key stages and split into Registered vs Anonymous
  const stages = [
    { key: 'login', label: 'Login' },
    { key: 'product_view', label: 'Product View' },
    { key: 'add_to_cart', label: 'Add to Cart' },
    { key: 'checkout_started', label: 'Checkout' },
    { key: 'purchase', label: 'Purchase' },
  ];

  const chartData = stages.map((stage) => {
    const stageEvents = events.filter((e) => e.event_name === stage.key);
    const registered = stageEvents.filter((e) => !!e.user_id).length;
    const anonymous = stageEvents.filter((e) => !e.user_id).length;

    return {
      stage: stage.label,
      Registered: registered,
      Anonymous: anonymous,
    };
  });

  const totalEventsInStages = chartData.reduce((acc, curr) => acc + curr.Registered + curr.Anonymous, 0);

  return (
    <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft transition-all duration-300">
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
            User Segmentation
          </span>
          <span className="rounded-full bg-[#F8F4ED] border border-[#DDD3C6] px-2.5 py-0.5 text-[11px] font-bold text-[#3E362E]">
            {totalEventsInStages} Stage Events
          </span>
        </div>
        <h2 className="mt-1 text-2xl font-bold text-[#3E362E]">Registered vs Anonymous Traffic</h2>
      </div>

      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EADFCF" vertical={false} />
            <XAxis dataKey="stage" stroke="#8C8275" fontSize={11} tickLine={false} axisLine={{ stroke: '#EADFCF' }} />
            <YAxis stroke="#8C8275" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const item = payload[0].payload;
                return (
                  <div className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] p-2.5 shadow-md">
                    <p className="text-xs font-bold text-[#3E362E] mb-1">{item.stage} Stage</p>
                    <p className="text-xs font-semibold text-[#9E472A]">
                      Registered Users: {item.Registered}
                    </p>
                    <p className="text-xs font-semibold text-[#2563EB]">
                      Anonymous Guests: {item.Anonymous}
                    </p>
                  </div>
                );
              }}
            />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', fontWeight: 600, color: '#3E362E' }} />
            <Bar dataKey="Registered" stackId="a" fill="#9E472A" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Anonymous" stackId="a" fill="#2563EB" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
