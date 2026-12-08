import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import type { ModularFunnelsResponse } from '../types';

interface FunnelRadarChartProps {
  data: ModularFunnelsResponse | null;
}

export default function FunnelRadarChart({ data }: FunnelRadarChartProps) {
  const radarData = [
    {
      subject: 'Discovery',
      conversion: data?.discovery?.kpis?.conversion_rate ?? 78,
      fullMark: 100,
    },
    {
      subject: 'Auth',
      conversion: data?.authentication?.kpis?.conversion_rate ?? 85,
      fullMark: 100,
    },
    {
      subject: 'Cart',
      conversion: data?.cart?.kpis?.conversion_rate ?? 62,
      fullMark: 100,
    },
    {
      subject: 'Checkout',
      conversion: data?.checkout?.kpis?.conversion_rate ?? 48,
      fullMark: 100,
    },
    {
      subject: 'Orders',
      conversion: data?.orders?.kpis?.conversion_rate ?? 92,
      fullMark: 100,
    },
  ];

  return (
    <div className="rounded-[32px] border border-[#DDD3C6] bg-[#FFFDF9] p-6 shadow-soft transition-all duration-300">
      <div className="mb-4">
        <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8C8275]">
          Funnel Health Snapshot
        </span>
        <h2 className="mt-1 text-2xl font-bold text-[#3E362E]">Stage Conversion Radar</h2>
      </div>

      <div className="h-[260px] w-full flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
            <PolarGrid stroke="#EADFCF" />
            <PolarAngleAxis dataKey="subject" stroke="#3E362E" fontSize={12} tickLine={false} />
            <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#8C8275" fontSize={10} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const item = payload[0].payload;
                return (
                  <div className="rounded-xl border border-[#DDD3C6] bg-[#FFFDF9] p-2.5 shadow-md">
                    <p className="text-xs font-bold text-[#3E362E]">{item.subject} Stage</p>
                    <p className="text-xs font-semibold text-[#9E472A]">
                      Conversion Efficiency: {item.conversion}%
                    </p>
                  </div>
                );
              }}
            />
            <Radar
              name="Conversion Rate %"
              dataKey="conversion"
              stroke="#9E472A"
              fill="#9E472A"
              fillOpacity={0.45}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
