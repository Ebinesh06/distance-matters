import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { useShipment, useUpdateShipmentStatus } from '@/hooks/useShipments'
import { useBlockchainTransactions } from '@/hooks/useBlockchain'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { SpotlightCard } from '@/components/ui/SpotlightCard'
import { DemoBadge, StatusBadge } from '@/components/ui/StatusBadge'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn, formatDateTime, truncateHash } from '@/lib/utils'
import type { ShipmentStatus } from '@/types'

const TIMELINE_STAGES: { status: ShipmentStatus; label: string }[] = [
  { status: 'CREATED', label: 'Manifest Created' },
  { status: 'DISPATCHED', label: 'Dispatched' },
  { status: 'IN_TRANSIT', label: 'In Transit' },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { status: 'DELIVERED', label: 'Delivered' },
]

function getStageIndex(status: ShipmentStatus): number {
  if (status === 'DELAYED') return 2
  if (status === 'CANCELLED') return -1
  return TIMELINE_STAGES.findIndex((s) => s.status === status)
}

export function ShipmentDetailsPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const {
    data: shipment,
    isLoading,
    isError,
    error,
    refetch,
  } = useShipment(id)
  const { data: allTxs = [] } = useBlockchainTransactions()
  const updateStatus = useUpdateShipmentStatus()

  const [nextStatus, setNextStatus] = useState<ShipmentStatus>('IN_TRANSIT')
  const [locationInput, setLocationInput] = useState('')
  const [noteInput, setNoteInput] = useState('')

  useEffect(() => {
    if (shipment) {
      setNextStatus(shipment.status)
    }
  }, [shipment])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-44" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center space-y-3 border border-[#F47732]/30">
        <AlertTriangle className="w-8 h-8 text-[#F47732] mx-auto" />
        <h2 className="text-base font-semibold text-[#202630]">
          Failed to Load Shipment
        </h2>
        <p className="text-xs text-[#66717E]">
          {error instanceof Error ? error.message : 'Unable to fetch shipment details.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-1">
          <MagneticButton variant="secondary" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </MagneticButton>
          <Link
            to="/shipments"
            className="inline-flex items-center gap-1.5 text-xs text-[#F47732] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Shipments
          </Link>
        </div>
      </div>
    )
  }

  if (!shipment) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center space-y-3">
        <Package className="w-8 h-8 text-[#66717E] mx-auto" />
        <h2 className="text-base font-semibold text-[#202630]">
          Shipment Not Found
        </h2>
        <p className="text-xs text-[#66717E]">
          No shipment record matched ID &ldquo;{id}&rdquo;.
        </p>
        <Link
          to="/shipments"
          className="inline-flex items-center gap-1.5 text-xs text-[#F47732] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Shipments
        </Link>
      </div>
    )
  }

  const stageIdx = getStageIndex(shipment.status)
  const relatedTxs = allTxs.filter((tx) => tx.shipmentId === shipment.id)

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    await updateStatus.mutateAsync({
      id: shipment.id,
      status: nextStatus,
      location: locationInput,
      note: noteInput,
    })
    setLocationInput('')
    setNoteInput('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/shipments"
            className="inline-flex items-center gap-1.5 text-xs text-[#66717E] hover:text-[#202630] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Shipments
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-mono font-semibold text-[#202630]">
              {shipment.id}
            </h2>
            <StatusBadge status={shipment.status} />
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F3F5F7] border border-[#E4E8EC] text-[#66717E]">
              ENUM #{shipment.statusCode}
            </span>
          </div>
          <p className="text-sm text-[#66717E]">{shipment.product}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MagneticButton
            variant="secondary"
            size="sm"
            onClick={() => navigate('/tracking')}
          >
            <MapPin className="w-3.5 h-3.5 text-[#F47732]" />
            View on Map
          </MagneticButton>
        </div>
      </div>

      {shipment.status === 'DELAYED' && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl p-4 bg-[#F47732]/10 border border-[#F47732]/30 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-[#F47732] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#202630]">
              Active Delay Alert
            </p>
            <p className="text-xs text-[#66717E] mt-0.5 leading-relaxed">
              {shipment.delayReason ||
                'Shipment is currently marked DELAYED in the backend ledger.'}
            </p>
          </div>
        </motion.div>
      )}

      <SpotlightCard className="rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-semibold text-[#202630]">
              Journey Progress Timeline
            </h3>
            <p className="text-xs text-[#66717E] mt-0.5">
              {shipment.origin} → {shipment.destination}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#F47732]">
            {shipment.progress}% Complete
          </span>
        </div>

        <div className="relative">
          <div className="hidden sm:block absolute top-4 left-6 right-6 h-0.5 bg-[#E4E8EC]">
            <motion.div
              initial={{ width: 0 }}
              animate={{
                width:
                  stageIdx <= 0
                    ? '0%'
                    : `${(stageIdx / (TIMELINE_STAGES.length - 1)) * 100}%`,
              }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="h-full bg-[#F47732]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 relative z-10">
            {TIMELINE_STAGES.map((stage, idx) => {
              const completed = stageIdx >= idx && shipment.status !== 'CANCELLED'
              return (
                <div
                  key={stage.status}
                  className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2.5"
                >
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: idx * 0.08 }}
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center border text-xs font-mono transition-colors shrink-0',
                      completed
                        ? 'bg-[#F47732] border-[#DF6420] text-white'
                        : 'bg-[#F3F5F7] border-[#E4E8EC] text-[#66717E]'
                    )}
                  >
                    {completed ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </motion.div>
                  <div>
                    <p
                      className={cn(
                        'text-xs font-medium',
                        completed ? 'text-[#202630]' : 'text-[#66717E]'
                      )}
                    >
                      {stage.label}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </SpotlightCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 surface-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-start gap-3">
            <Package className="w-4 h-4 text-[#F47732] mt-0.5" />
            <div>
              <p className="text-[11px] font-mono uppercase text-[#66717E]">
                Quantity &amp; Transport
              </p>
              <p className="text-sm text-[#202630] font-medium mt-0.5">
                {shipment.quantity.toLocaleString('en-IN')} units
                {shipment.transportMode ? ` • ${shipment.transportMode}` : ''}
                {shipment.distanceKm ? ` (${shipment.distanceKm} km)` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Truck className="w-4 h-4 text-[#202630] mt-0.5" />
            <div>
              <p className="text-[11px] font-mono uppercase text-[#66717E]">
                Supplier
              </p>
              <p className="text-sm text-[#202630] font-medium mt-0.5">
                {shipment.supplierName}
              </p>
              <p className="text-[11px] font-mono text-[#66717E]">
                {shipment.supplierId}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#F47732] mt-0.5" />
            <div>
              <p className="text-[11px] font-mono uppercase text-[#66717E]">
                Origin → Destination
              </p>
              <p className="text-xs text-[#202630] mt-0.5">
                {shipment.origin}
              </p>
              <p className="text-xs text-[#66717E]">to {shipment.destination}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="w-4 h-4 text-[#202630] mt-0.5" />
            <div>
              <p className="text-[11px] font-mono uppercase text-[#66717E]">
                Schedule
              </p>
              <p className="text-xs text-[#66717E] mt-0.5 font-mono">
                Dispatch: {formatDateTime(shipment.dispatchDate)}
              </p>
              <p className="text-xs text-[#202630] font-mono">
                Expected: {formatDateTime(shipment.expectedDelivery)}
              </p>
              {shipment.actualDelivery && (
                <p className="text-xs text-[#F47732] font-mono">
                  Delivered: {formatDateTime(shipment.actualDelivery)}
                </p>
              )}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleUpdate}
          className="surface-card rounded-2xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-[#202630]">
            Update Shipment Status
          </h3>
          <div>
            <label className="block text-[11px] text-[#66717E] mb-1">
              New Status
            </label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as ShipmentStatus)}
              className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] focus:outline-none focus:border-[#F47732]"
            >
              <option value="CREATED">CREATED</option>
              <option value="DISPATCHED">DISPATCHED</option>
              <option value="IN_TRANSIT">IN TRANSIT</option>
              <option value="OUT_FOR_DELIVERY">OUT FOR DELIVERY</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="DELAYED">DELAYED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          <input
            type="text"
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            placeholder="Checkpoint location (optional)"
            className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
          />
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Remarks / delay reason..."
            className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
          />
          <MagneticButton
            type="submit"
            variant="danger"
            size="sm"
            className="w-full"
            disabled={updateStatus.isPending}
          >
            {updateStatus.isPending ? 'Updating...' : 'Apply Status Update'}
          </MagneticButton>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#202630] mb-4">
            Persisted Event History ({shipment.events.length})
          </h3>
          {shipment.events.length === 0 ? (
            <p className="text-xs text-[#66717E] py-6 text-center">
              No history entries recorded for {shipment.id}.
            </p>
          ) : (
            <div className="space-y-4">
              {[...shipment.events].reverse().map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start gap-3 pb-3 border-b border-[#E4E8EC] last:border-0 last:pb-0"
                >
                  <div className="w-2 h-2 rounded-full bg-[#F47732] mt-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={evt.status} />
                      <span className="text-[11px] font-mono text-[#66717E]">
                        {formatDateTime(evt.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-[#202630] mt-1.5">
                      {evt.description}
                    </p>
                    <p className="text-[11px] text-[#66717E] mt-0.5">
                      {evt.location}
                      {evt.updatedBy ? ` • by ${evt.updatedBy}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#F47732]" />
              <h3 className="text-sm font-semibold text-[#202630]">
                Verification Ledger
              </h3>
            </div>
            <DemoBadge label="PHASE 4 ADAPTER" />
          </div>

          {relatedTxs.length === 0 ? (
            <p className="text-xs text-[#66717E] py-6 text-center">
              No audit-chain events are recorded for this shipment.
            </p>
          ) : (
            <div className="space-y-3">
              {relatedTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-lg p-3 bg-[#F3F5F7] border border-[#E4E8EC] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#202630]">
                      {tx.eventType}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#202630] text-white">
                      {tx.verificationStatus}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#66717E]">
                    Hash: {truncateHash(tx.blockHash, 12, 10)}
                  </p>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#66717E]">
                    <span>Block #{tx.blockNumber}</span>
                    <span>{formatDateTime(tx.timestamp)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
