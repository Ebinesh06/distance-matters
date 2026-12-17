import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertTriangle,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react'
import { useSupplierPerformanceReport } from '@/hooks/useSuppliers'
import { useShipments } from '@/hooks/useShipments'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { SpotlightCard } from '@/components/ui/SpotlightCard'
import { TiltCard } from '@/components/ui/TiltCard'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

export function SuppliersPage() {
  const navigate = useNavigate()
  const {
    data: report,
    isLoading,
    isError,
    error,
    refetch,
  } = useSupplierPerformanceReport()
  const { data: shipments = [] } = useShipments()

  const suppliers = report?.suppliers ?? []

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'WITH_DELAYS' | 'ON_TRACK'>('ALL')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return suppliers.filter((s) => {
      const matchesFilter =
        statusFilter === 'ALL' ||
        (statusFilter === 'WITH_DELAYS' && s.delayedShipments > 0) ||
        (statusFilter === 'ON_TRACK' && s.delayedShipments === 0)

      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.origins.some((o) => o.toLowerCase().includes(q)) ||
        s.productsSupplied.some((p) => p.toLowerCase().includes(q))
      return matchesFilter && matchesQuery
    })
  }, [suppliers, query, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <KineticHeading
            text="Supplier Network"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
          />
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Real-time reliability and delivery metrics derived from persisted shipment records ({suppliers.length} suppliers).
          </p>
        </div>
      </div>

      {report?.methodology && (
        <div className="rounded-xl p-3.5 bg-white border border-[#E4E8EC] text-[11px] text-[#66717E]">
          <strong className="text-[#202630] font-mono">METHODOLOGY:</strong>{' '}
          {report.methodology}
        </div>
      )}

      <div className="surface-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#66717E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search supplier name, ID, origin, or product..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'ALL', label: 'ALL' },
              { key: 'ON_TRACK', label: 'NO DELAYS' },
              { key: 'WITH_DELAYS', label: 'HAS DELAYS' },
            ] as const
          ).map((f) => (
            <MagneticButton
              key={f.key}
              variant={statusFilter === f.key ? 'danger' : 'ghost'}
              size="xs"
              strength={0.14}
              onClick={() => setStatusFilter(f.key)}
              className="font-mono text-[10px]"
            >
              {f.label}
            </MagneticButton>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : isError ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-3 border border-[#F47732]/30">
          <AlertTriangle className="w-8 h-8 text-[#F47732] mx-auto" />
          <p className="text-sm font-semibold text-[#202630]">
            Failed to load supplier performance
          </p>
          <p className="text-xs text-[#66717E]">
            {error instanceof Error ? error.message : 'Backend error.'}
          </p>
          <MagneticButton variant="secondary" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </MagneticButton>
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center text-xs text-[#66717E]">
          No suppliers match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((sup, idx) => {
            const supShipments = shipments.filter(
              (s) => s.supplierName === sup.name || s.supplierId === sup.id
            )
            return (
              <motion.div
                key={sup.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.04, 0.3) }}
              >
                <TiltCard maxTilt={3}>
                  <SpotlightCard className="rounded-2xl p-5 flex flex-col justify-between gap-4 h-full">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-semibold text-[#202630]">
                              {sup.name}
                            </h3>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F3F5F7] text-[#66717E] border border-[#E4E8EC]">
                              {sup.id}
                            </span>
                          </div>
                          {sup.origins.length > 0 && (
                            <p className="text-xs text-[#66717E] flex items-center gap-1.5 mt-1">
                              <MapPin className="w-3.5 h-3.5 text-[#AAB7C5]" />
                              {sup.origins.join(' • ')}
                            </p>
                          )}
                        </div>
                        <span
                          className={cn(
                            'text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0',
                            sup.delayedShipments === 0
                              ? 'bg-[#202630] text-white border-[#202630]'
                              : 'bg-[#F47732]/12 text-[#B44A12] border-[#F47732]/30'
                          )}
                        >
                          {sup.delayedShipments > 0
                            ? `${sup.delayedShipments} DELAYED`
                            : 'ON TRACK'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-3 pt-1">
                        <div>
                          <span className="text-[11px] text-[#66717E]">
                            On-Time Rate
                          </span>
                          <p className="text-lg font-semibold text-[#F47732] mt-0.5 font-mono">
                            {sup.onTimeDeliveryRate !== null
                              ? `${sup.onTimeDeliveryRate}%`
                              : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] text-[#66717E]">
                            Reliability
                          </span>
                          <p className="text-lg font-semibold text-[#202630] mt-0.5 font-mono">
                            {sup.reliabilityScore !== null
                              ? `${sup.reliabilityScore}/100`
                              : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] text-[#66717E]">
                            Avg Delay
                          </span>
                          <p className="text-lg font-semibold text-[#202630] mt-0.5 font-mono">
                            {sup.averageDelayDays !== null
                              ? `${sup.averageDelayDays}d`
                              : 'N/A'}
                          </p>
                        </div>
                      </div>

                      {sup.productsSupplied.length > 0 && (
                        <div>
                          <p className="text-[11px] font-mono uppercase text-[#66717E] mb-2">
                            Products Supplied
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {sup.productsSupplied.map((prod) => (
                              <span
                                key={prod}
                                className="px-2.5 py-0.5 rounded-md text-xs bg-[#F3F5F7] border border-[#E4E8EC] text-[#202630]"
                              >
                                {prod}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#E4E8EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="text-[#66717E] font-mono text-[11px]">
                        {sup.totalShipments} total • {sup.deliveredShipments} delivered •{' '}
                        {sup.activeShipments} active
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {supShipments.slice(0, 2).map((sh) => (
                          <MagneticButton
                            key={sh.id}
                            variant="secondary"
                            size="xs"
                            onClick={() => navigate(`/shipments/${sh.id}`)}
                            className="font-mono"
                          >
                            {sh.id}
                          </MagneticButton>
                        ))}
                      </div>
                    </div>
                  </SpotlightCard>
                </TiltCard>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
