import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { useDashboardStats } from '@/hooks/useDashboard'
import { useShipments } from '@/hooks/useShipments'
import { cn } from '@/lib/utils'

export function ActivityTicker() {
  const navigate = useNavigate()
  const { data: stats } = useDashboardStats()
  const { data: shipments = [] } = useShipments()
  const [paused, setPaused] = useState(false)
  const [slow, setSlow] = useState(false)

  const recentUpdates = stats?.recent_updates ?? []

  const tickerItems =
    recentUpdates.length > 0
      ? recentUpdates.map((u) => ({
          id: `${u.shipment_id}-${u.id}`,
          shipmentId: u.shipment_id,
          status: u.status,
          label: `${u.status.replaceAll('_', ' ')} / ${u.shipment_id} / ${
            u.location || u.remarks || 'Checkpoint updated'
          }`,
        }))
      : shipments.slice(0, 7).map((s) => ({
          id: s.id,
          shipmentId: s.id,
          status: s.status,
          label:
            s.status === 'DELAYED'
              ? `DELAY ALERT / ${s.id} / ${s.destination}`
              : s.status === 'DELIVERED'
                ? `DELIVERY CONFIRMED / ${s.id} / ${s.destination}`
                : `${s.status.replaceAll('_', ' ')} / ${s.id} / ${s.product}`,
        }))

  const doubled =
    tickerItems.length > 0 ? [...tickerItems, ...tickerItems] : []

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="surface-card rounded-xl px-3 py-2 flex items-center gap-3 overflow-hidden"
    >
      <div className="flex items-center gap-2 shrink-0 pr-2.5 border-r border-[#E4E8EC]">
        <span className="w-2 h-2 rounded-full bg-[#F47732] animate-pulse" />
        <span className="text-[10px] font-mono font-semibold tracking-wider uppercase text-[#202630]">
          RECENT UPDATES
        </span>
      </div>

      <div className="flex-1 overflow-hidden relative">
        {doubled.length === 0 ? (
          <p className="text-[11px] font-mono text-[#66717E]">
            No recent shipment events recorded.
          </p>
        ) : (
          <div
            className="flex items-center gap-6 whitespace-nowrap will-change-transform"
            style={{
              animation: `km-marquee ${slow ? '48s' : '28s'} linear infinite`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          >
            {doubled.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => navigate(`/shipments/${item.shipmentId}`)}
                className="inline-flex items-center gap-2 text-[11px] font-mono text-[#66717E] hover:text-[#202630] cursor-pointer"
              >
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full',
                    item.status === 'DELAYED'
                      ? 'bg-[#F47732]'
                      : item.status === 'DELIVERED'
                        ? 'bg-[#202630]'
                        : 'bg-[#AAB7C5]'
                  )}
                />
                <span>{item.label}</span>
                <span className="text-[#E4E8EC]">/</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0 pl-2 border-l border-[#E4E8EC]">
        <button
          type="button"
          onClick={() => setSlow((s) => !s)}
          className="px-2 py-0.5 rounded text-[10px] font-mono text-[#66717E] hover:bg-[#F3F5F7] cursor-pointer"
          title="Toggle ticker speed"
        >
          {slow ? '0.5x' : '1x'}
        </button>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Resume activity ticker' : 'Pause activity ticker'}
          className="p-1 rounded text-[#66717E] hover:bg-[#F3F5F7] cursor-pointer"
        >
          {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
        </button>
      </div>

      <style>{`
        @keyframes km-marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  )
}
