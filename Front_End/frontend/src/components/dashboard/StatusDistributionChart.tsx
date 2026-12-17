import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { BackendStatusDistributionItem, Shipment } from '@/types'

const STATUS_LABELS: Record<string, string> = {
  DELIVERED: 'Delivered',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Del.',
  DISPATCHED: 'Dispatched',
  DELAYED: 'Delayed',
  CREATED: 'Created',
  CANCELLED: 'Cancelled',
}

const STATUS_COLORS: Record<string, string> = {
  Delivered: '#202630',
  'In Transit': '#F47732',
  'Out for Del.': '#F47732',
  Dispatched: '#AAB7C5',
  Delayed: '#202630',
  Created: '#E4E8EC',
  Cancelled: '#CBD5E1',
}

export function StatusDistributionChart({
  shipments,
  statusDistribution,
}: {
  shipments: Shipment[]
  statusDistribution?: BackendStatusDistributionItem[]
}) {
  const data =
    statusDistribution && statusDistribution.length > 0
      ? statusDistribution.map((item) => ({
          name: STATUS_LABELS[item.status] || item.status,
          count: item.count,
        }))
      : [
          {
            name: 'Delivered',
            count: shipments.filter((s) => s.status === 'DELIVERED').length,
          },
          {
            name: 'In Transit',
            count: shipments.filter((s) => s.status === 'IN_TRANSIT').length,
          },
          {
            name: 'Out for Del.',
            count: shipments.filter((s) => s.status === 'OUT_FOR_DELIVERY').length,
          },
          {
            name: 'Dispatched',
            count: shipments.filter((s) => s.status === 'DISPATCHED').length,
          },
          {
            name: 'Delayed',
            count: shipments.filter((s) => s.status === 'DELAYED').length,
          },
          {
            name: 'Created',
            count: shipments.filter((s) => s.status === 'CREATED').length,
          },
        ]

  const totalCount = data.reduce((sum, item) => sum + item.count, 0)

  return (
    <div className="surface-card rounded-2xl p-5 flex flex-col h-full">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-[#202630]">
          Status Distribution
        </h2>
        <p className="text-xs text-[#66717E] mt-0.5">
          Volume distribution across {totalCount} tracked shipments
        </p>
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
          >
            <XAxis
              type="number"
              allowDecimals={false}
              stroke="#66717E"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              stroke="#202630"
              fontSize={11}
              width={82}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(32, 38, 48, 0.04)' }}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E4E8EC',
                borderRadius: '10px',
                fontSize: '12px',
                color: '#202630',
              }}
            />
            <Bar dataKey="count" name="Shipments" radius={[0, 6, 6, 0]} barSize={16}>
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={STATUS_COLORS[entry.name] || '#F47732'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
