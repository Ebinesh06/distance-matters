import { cn } from '@/lib/utils'
import type { ShipmentStatus } from '@/types'

const STATUS_STYLES: Record<
  ShipmentStatus,
  { label: string; dot: string; badge: string }
> = {
  CREATED: {
    label: 'Created',
    dot: 'bg-[#AAB7C5]',
    badge: 'bg-[#F3F5F7] text-[#66717E] border-[#E4E8EC]',
  },
  DISPATCHED: {
    label: 'Dispatched',
    dot: 'bg-[#202630]',
    badge: 'bg-[#F3F5F7] text-[#202630] border-[#E4E8EC]',
  },
  IN_TRANSIT: {
    label: 'In Transit',
    dot: 'bg-[#F47732] animate-pulse',
    badge: 'bg-[#F47732]/10 text-[#C25419] border-[#F47732]/25',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    dot: 'bg-[#F47732]',
    badge: 'bg-[#F47732]/15 text-[#B44A12] border-[#F47732]/30',
  },
  DELIVERED: {
    label: 'Delivered',
    dot: 'bg-[#202630]',
    badge: 'bg-[#202630] text-white border-[#202630]',
  },
  DELAYED: {
    label: 'Delayed',
    dot: 'bg-[#F47732] animate-pulse',
    badge: 'bg-[#F47732]/12 text-[#B44A12] border-[#F47732]/35',
  },
  CANCELLED: {
    label: 'Cancelled',
    dot: 'bg-[#66717E]',
    badge: 'bg-[#F3F5F7] text-[#66717E] border-[#E4E8EC]',
  },
}

export function StatusBadge({
  status,
  className,
}: {
  status: ShipmentStatus
  className?: string
}) {
  const cfg = STATUS_STYLES[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap',
        cfg.badge,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  )
}

export function DemoBadge({
  label = 'SIMULATED',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold tracking-wider uppercase bg-[#F3F5F7] text-[#66717E] border border-[#E4E8EC]',
        className
      )}
    >
      {label}
    </span>
  )
}
