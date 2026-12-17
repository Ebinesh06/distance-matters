import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Blocks,
  CheckCircle2,
  RefreshCw,
  RotateCw,
  ShieldAlert,
} from 'lucide-react'
import {
  useBlockchainStatus,
  useBlockchainSyncEvents,
  useBlockchainTransactions,
  useBlockchainVerification,
  useRetryBlockchainSync,
  useSyncShipment,
} from '@/hooks/useBlockchain'
import { useShipments } from '@/hooks/useShipments'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn, formatDateTime, truncateHash } from '@/lib/utils'

export function BlockchainPage() {
  const navigate = useNavigate()
  const { data: shipments = [] } = useShipments()
  const blocksQuery = useBlockchainTransactions()
  const statusQuery = useBlockchainStatus()
  const verificationQuery = useBlockchainVerification()
  const syncEventsQuery = useBlockchainSyncEvents()
  const syncShipment = useSyncShipment()
  const retrySync = useRetryBlockchainSync()

  const [selectedShipment, setSelectedShipment] = useState('KM-1024')

  const blocks = blocksQuery.data ?? []
  const status = statusQuery.data
  const verification = verificationQuery.data
  const syncEvents = syncEventsQuery.data ?? []
  const activeSelectedShipment =
    shipments.some((shipment) => shipment.id === selectedShipment)
      ? selectedShipment
      : shipments[0]?.id ?? ''

  const handleSync = async (event: React.FormEvent) => {
    event.preventDefault()
    await syncShipment.mutateAsync(activeSelectedShipment)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <KineticHeading
              text="Local Audit Chain"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
            />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#202630] text-white">
              SHA-256 HASH CHAIN
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Actual blocks and verification results from the separate local
            audit-chain FastAPI application.
          </p>
        </div>
        <MagneticButton
          variant="secondary"
          size="sm"
          onClick={() => {
            blocksQuery.refetch()
            statusQuery.refetch()
            verificationQuery.refetch()
            syncEventsQuery.refetch()
          }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </MagneticButton>
      </div>

      <div
        className={cn(
          'rounded-xl p-4 bg-white border flex items-start gap-3',
          status?.status === 'available'
            ? 'border-[#202630]/20'
            : 'border-[#F47732]/30'
        )}
      >
        {status?.status === 'available' ? (
          <CheckCircle2 className="w-5 h-5 text-[#202630] shrink-0 mt-0.5" />
        ) : (
          <ShieldAlert className="w-5 h-5 text-[#F47732] shrink-0 mt-0.5" />
        )}
        <div className="text-xs text-[#66717E] leading-relaxed">
          <strong className="font-semibold text-[#202630]">
            {status?.status === 'available'
              ? 'Audit-chain application available'
              : status?.status === 'disabled'
                ? 'Audit-chain sync disabled'
                : 'Audit-chain application unavailable'}
          </strong>
          <p className="mt-1">
            {status?.service_url
              ? `Configured endpoint: ${status.service_url}`
              : 'BLOCKCHAIN_API_URL is not configured.'}
          </p>
          {status?.error && <p className="mt-1">{status.error}</p>}
          <p className="mt-1">
            This is a local hash-linked demo chain, not a public decentralized
            blockchain.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#66717E]">Recorded Blocks</p>
          <p className="text-2xl font-semibold text-[#202630] mt-1.5 font-mono">
            <AnimatedNumber value={blocks.length} />
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#66717E]">Chain Verification</p>
          <p
            className={cn(
              'text-lg font-semibold mt-1.5 font-mono',
              verification?.valid ? 'text-[#202630]' : 'text-[#F47732]'
            )}
          >
            {verificationQuery.isLoading
              ? 'CHECKING'
              : verification?.valid
                ? 'VALID'
                : 'INVALID / UNAVAILABLE'}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#66717E]">Failed Sync Events</p>
          <p className="text-2xl font-semibold text-[#F47732] mt-1.5 font-mono">
            <AnimatedNumber value={status?.sync_counts.FAILED ?? 0} />
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSync}
        className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <div className="flex-1">
          <label className="block text-[11px] font-mono uppercase text-[#66717E] mb-1.5">
            Shipment to Sync
          </label>
          <select
            value={activeSelectedShipment}
            onChange={(event) => setSelectedShipment(event.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630]"
          >
            {shipments.map((shipment) => (
              <option key={shipment.id} value={shipment.id}>
                {shipment.id} — {shipment.product}
              </option>
            ))}
          </select>
        </div>
        <MagneticButton
          type="submit"
          variant="primary"
          size="md"
          disabled={syncShipment.isPending || !activeSelectedShipment}
        >
          <Blocks className="w-3.5 h-3.5" />
          {syncShipment.isPending ? 'Syncing...' : 'Sync Shipment'}
        </MagneticButton>
      </form>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E8EC] bg-[#F3F5F7]">
          <h3 className="text-sm font-semibold text-[#202630]">Actual Chain Blocks</h3>
        </div>
        {blocksQuery.isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : blocksQuery.isError ? (
          <div className="p-8 text-center text-xs text-[#66717E]">
            <AlertTriangle className="w-6 h-6 mx-auto mb-2 text-[#F47732]" />
            Unable to load the audit chain.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8EC] text-[11px] font-mono uppercase text-[#66717E] bg-[#F3F5F7]/50">
                  <th className="py-3 px-4">Block</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Hash</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E8EC] text-xs">
                {blocks.map((block) => (
                  <tr key={block.id} className="hover:bg-[#F3F5F7]/70">
                    <td className="py-3.5 px-4 font-mono">#{block.blockNumber}</td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/shipments/${block.shipmentId}`)}
                        className="text-[#F47732] hover:underline font-semibold"
                      >
                        {block.shipmentId}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono">{block.eventType}</td>
                    <td className="py-3.5 px-4 font-mono text-[#66717E]">
                      {truncateHash(block.blockHash, 10, 8)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#66717E]">
                      {formatDateTime(block.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E8EC] bg-[#F3F5F7]">
          <h3 className="text-sm font-semibold text-[#202630]">Sync Events</h3>
        </div>
        {syncEventsQuery.isLoading ? (
          <Skeleton className="m-5 h-28" />
        ) : syncEvents.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#66717E]">
            No synchronization events have been recorded.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E8EC]">
            {syncEvents.map((event) => (
              <div
                key={event.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-[#202630]">
                    {event.operation} • {event.entityId}
                  </p>
                  <p className="text-[11px] text-[#66717E] mt-0.5">
                    {event.status} • attempt {event.attempts} •{' '}
                    {formatDateTime(event.updatedAt)}
                  </p>
                  {event.lastError && (
                    <p className="text-[11px] text-[#F47732] mt-1">
                      {event.lastError}
                    </p>
                  )}
                </div>
                {event.status === 'FAILED' && (
                  <MagneticButton
                    variant="secondary"
                    size="xs"
                    disabled={retrySync.isPending}
                    onClick={() => retrySync.mutate(event.id)}
                  >
                    <RotateCw className="w-3 h-3" />
                    Retry
                  </MagneticButton>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
