import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronRight,
  Package,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react'
import {
  useShipments,
  useUpdateShipmentStatus,
} from '@/hooks/useShipments'
import { useAppState } from '@/hooks/useAppState'
import { CreateShipmentModal } from '@/components/shipments/CreateShipmentModal'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn, formatDateTime } from '@/lib/utils'
import type { ShipmentStatus } from '@/types'

const ALL_STATUSES: ('ALL' | ShipmentStatus)[] = [
  'ALL',
  'CREATED',
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELAYED',
  'CANCELLED',
]

type SortKey = 'updated' | 'eta' | 'progress' | 'quantity'

export function ShipmentsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { globalSearch, setGlobalSearch } = useAppState()
  const {
    data: shipments = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useShipments()
  const updateStatus = useUpdateShipmentStatus()

  const [statusFilter, setStatusFilter] = useState<'ALL' | ShipmentStatus>('ALL')
  const [sortBy, setSortBy] = useState<SortKey>('updated')
  const [modalOpen, setModalOpen] = useState(false)

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setModalOpen(true)
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    return shipments
      .filter((s) => {
        const matchesStatus =
          statusFilter === 'ALL' || s.status === statusFilter
        const matchesSearch =
          !q ||
          s.id.toLowerCase().includes(q) ||
          s.product.toLowerCase().includes(q) ||
          s.supplierName.toLowerCase().includes(q) ||
          s.origin.toLowerCase().includes(q) ||
          s.destination.toLowerCase().includes(q)
        return matchesStatus && matchesSearch
      })
      .sort((a, b) => {
        if (sortBy === 'eta') {
          return (
            new Date(a.expectedDelivery).getTime() -
            new Date(b.expectedDelivery).getTime()
          )
        }
        if (sortBy === 'progress') return b.progress - a.progress
        if (sortBy === 'quantity') return b.quantity - a.quantity
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })
  }, [shipments, statusFilter, globalSearch, sortBy])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <KineticHeading
            text="Shipment Management"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
          />
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Track, filter, create, and update supply shipments persisted in SQLite.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <MagneticButton
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
            Refresh
          </MagneticButton>
          <MagneticButton
            variant="primary"
            size="sm"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" />
            Create Shipment
          </MagneticButton>
        </div>
      </div>

      <div className="surface-card rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#66717E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Filter by ID (KM-1024), product, supplier, destination..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#66717E]" />
            <span className="text-xs text-[#66717E]">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] focus:outline-none focus:border-[#F47732]"
            >
              <option value="updated">Recently Updated</option>
              <option value="eta">Earliest ETA</option>
              <option value="progress">Highest Progress</option>
              <option value="quantity">Highest Quantity</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALL_STATUSES.map((st) => {
            const active = statusFilter === st
            const count =
              st === 'ALL'
                ? shipments.length
                : shipments.filter((s) => s.status === st).length
            return (
              <MagneticButton
                key={st}
                variant={active ? 'danger' : 'ghost'}
                size="xs"
                strength={0.14}
                onClick={() => setStatusFilter(st)}
                className="font-mono text-[10px]"
              >
                {st.replaceAll('_', ' ')} ({count})
              </MagneticButton>
            )
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : isError ? (
        <div className="surface-card rounded-2xl p-8 text-center space-y-3 border border-[#F47732]/30">
          <AlertTriangle className="w-8 h-8 text-[#F47732] mx-auto" />
          <p className="text-sm font-semibold text-[#202630]">
            Failed to load shipments from backend
          </p>
          <p className="text-xs text-[#66717E]">
            {error instanceof Error ? error.message : 'Unable to fetch shipments.'}
          </p>
          <MagneticButton variant="secondary" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </MagneticButton>
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center">
          <Package className="w-8 h-8 text-[#66717E] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#202630]">
            No matching shipments found
          </p>
          <p className="text-xs text-[#66717E] mt-1">
            Try clearing your search filter or create a new shipment.
          </p>
        </div>
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8EC] text-[11px] font-mono uppercase text-[#66717E] bg-[#F3F5F7]">
                  <th className="py-3 px-4">Shipment ID</th>
                  <th className="py-3 px-4">Product &amp; Qty</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4">Quick Update</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E8EC] text-xs">
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-[#F3F5F7]/70 transition-colors group"
                  >
                    <td
                      onClick={() => navigate(`/shipments/${s.id}`)}
                      data-cursor-label="VIEW"
                      className="py-3.5 px-4 font-mono font-semibold text-[#F47732] cursor-pointer whitespace-nowrap"
                    >
                      {s.id}
                    </td>
                    <td
                      onClick={() => navigate(`/shipments/${s.id}`)}
                      data-cursor-label="VIEW"
                      className="py-3.5 px-4 cursor-pointer"
                    >
                      <p className="font-medium text-[#202630]">{s.product}</p>
                      <p className="text-[11px] text-[#66717E]">
                        Qty: {s.quantity.toLocaleString('en-IN')}
                        {s.transportMode ? ` • ${s.transportMode}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#66717E]">
                      {s.supplierName}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#202630] truncate max-w-[200px]">
                        {s.destination}
                      </p>
                      <p className="text-[11px] text-[#66717E]">
                        ETA {formatDateTime(s.expectedDelivery)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="py-3.5 px-4 w-32">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[#E4E8EC] overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-500',
                              s.status === 'DELIVERED'
                                ? 'bg-[#202630]'
                                : s.status === 'CANCELLED'
                                  ? 'bg-[#AAB7C5]'
                                  : 'bg-[#F47732]'
                            )}
                            style={{ width: `${s.progress}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-[#66717E] w-7 text-right">
                          {s.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Update status for ${s.id}`}
                        value={s.status}
                        disabled={updateStatus.isPending}
                        onChange={(e) =>
                          updateStatus.mutate({
                            id: s.id,
                            status: e.target.value as ShipmentStatus,
                          })
                        }
                        className="h-7 px-2 rounded-md bg-[#F3F5F7] border border-[#E4E8EC] text-[11px] text-[#202630] focus:outline-none focus:border-[#F47732] cursor-pointer"
                      >
                        {ALL_STATUSES.filter((x) => x !== 'ALL').map((st) => (
                          <option key={st} value={st}>
                            {st.replaceAll('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <MagneticButton
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/shipments/${s.id}`)}
                        aria-label={`Inspect ${s.id}`}
                        className="p-1.5"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </MagneticButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-[#E4E8EC]">
            {filtered.map((s) => (
              <div key={s.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/shipments/${s.id}`)}
                    className="font-mono text-xs font-semibold text-[#F47732]"
                  >
                    {s.id}
                  </button>
                  <StatusBadge status={s.status} />
                </div>
                <div
                  onClick={() => navigate(`/shipments/${s.id}`)}
                  className="cursor-pointer"
                >
                  <p className="text-sm font-medium text-[#202630]">{s.product}</p>
                  <p className="text-xs text-[#66717E] mt-0.5">
                    {s.supplierName} → {s.destination}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <select
                    aria-label={`Update status for ${s.id}`}
                    value={s.status}
                    disabled={updateStatus.isPending}
                    onChange={(e) =>
                      updateStatus.mutate({
                        id: s.id,
                        status: e.target.value as ShipmentStatus,
                      })
                    }
                    className="h-8 px-2.5 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
                  >
                    {ALL_STATUSES.filter((x) => x !== 'ALL').map((st) => (
                      <option key={st} value={st}>
                        {st.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                  <MagneticButton
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/shipments/${s.id}`)}
                  >
                    Details
                  </MagneticButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <CreateShipmentModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
