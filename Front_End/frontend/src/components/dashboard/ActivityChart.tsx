import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Skeleton } from '@/components/ui/Skeleton'
import type { BackendDailyTrendItem } from '@/types'

interface ActivityChartProps {
  dailyTrends?: BackendDailyTrendItem[]
  isLoading?: boolean
  errorMessage?: string | null
}

function formatDayLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return isoDate
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  })
}

export function ActivityChart({
  dailyTrends = [],
  isLoading = false,
  errorMessage,
}: ActivityChartProps) {
  const series = dailyTrends.map((item) => ({
    day: formatDayLabel(item.date),
    total: item.total,
    delivered: item.delivered,
    delayed: item.delayed,
    in_transit: item.in_transit,
  }))

  return (
    <div className="surface-card rounded-2xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#202630]">
            Logistics Flow
          </h2>
          <p className="text-xs text-[#66717E] mt-0.5">
            Daily shipment volume vs. deliveries from backend database
          </p>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-[#202630]">
            <span className="w-2 h-2 rounded-full bg-[#F47732]" />
            Total
          </span>
          <span className="flex items-center gap-1.5 text-[#202630]">
            <span className="w-2 h-2 rounded-full bg-[#202630]" />
            Delivered
          </span>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-60 w-full" />
      ) : errorMessage ? (
        <div className="h-60 flex items-center justify-center text-xs text-[#B44A12] bg-[#F47732]/5 rounded-xl border border-[#F47732]/25 px-4 text-center">
          Unable to load daily trends: {errorMessage}
        </div>
      ) : series.length === 0 ? (
        <div className="h-60 flex items-center justify-center text-xs text-[#66717E] bg-[#F3F5F7] rounded-xl">
          No daily shipment trend records available yet.
        </div>
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={series}
              margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
            >
              <defs>
                <linearGradient id="gradDispatched" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F47732" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#F47732" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="gradDelivered" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#202630" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#202630" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E4E8EC"
                vertical={false}
              />
              <XAxis
                dataKey="day"
                stroke="#66717E"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                allowDecimals={false}
                stroke="#66717E"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E4E8EC',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#202630',
                  boxShadow: '0 8px 20px -4px rgba(32, 38, 48, 0.08)',
                }}
                itemStyle={{ color: '#202630' }}
              />
              <Area
                type="monotone"
                dataKey="total"
                name="Total Shipments"
                stroke="#F47732"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gradDispatched)"
              />
              <Area
                type="monotone"
                dataKey="delivered"
                name="Delivered"
                stroke="#202630"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gradDelivered)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
