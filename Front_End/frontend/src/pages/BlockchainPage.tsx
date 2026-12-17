import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, ShieldAlert } from 'lucide-react'
import {
  useBlockchainTransactions,
  useRecordBlockchainEvent,
  useVerifyPendingDemoTx,
} from '@/hooks/useBlockchain'
import { useShipments } from '@/hooks/useShipments'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { DemoBadge } from '@/components/ui/StatusBadge'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatDateTime, truncateHash } from '@/lib/utils'

export function BlockchainPage() {
  const navigate = useNavigate()
  const { data: txs = [], isLoading } = useBlockchainTransactions()
  const { data: shipments = [] } = useShipments()
  const recordEvent = useRecordBlockchainEvent()
  const verifyPending = useVerifyPendingDemoTx()

  const [selectedShipment, setSelectedShipment] = useState('KM-1024')
  const [eventType, setEventType] = useState('DISPATCH_ATTESTATION')

  const verifiedCount = txs.filter(
    (t) => t.verificationStatus === 'VERIFIED_DEMO'
  ).length
  const pendingCount = txs.filter(
    (t) => t.verificationStatus === 'PENDING_DEMO'
  ).length

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault()
    await recordEvent.mutateAsync({
      shipmentId: selectedShipment,
      eventType,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <KineticHeading
              text="Verification Ledger"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
            />
            <DemoBadge label="SIMULATED LEDGER" />
          </div>
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            Polygon Amoy Testnet interface prepared for Solidity smart contract &amp; FastAPI integration.
          </p>
        </div>
      </div>

      <div className="rounded-xl p-4 bg-white border border-[#E4E8EC] flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#F47732] shrink-0 mt-0.5" />
        <p className="text-xs text-[#66717E] leading-relaxed">
          <strong className="font-semibold text-[#202630]">DEMO / SIMULATED MODE:</strong>{' '}
          All transaction hashes, block numbers, and verification states shown below are simulated locally for demonstration. No real Polygon Amoy RPC transactions are executed yet.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#66717E]">Recorded Events (Demo)</p>
          <p className="text-2xl font-semibold text-[#202630] mt-1.5 font-mono">
            <AnimatedNumber value={txs.length} />
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#66717E]">Verified (Demo)</p>
          <p className="text-2xl font-semibold text-[#202630] mt-1.5 font-mono">
            <AnimatedNumber value={verifiedCount} />
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#66717E]">Pending (Demo)</p>
          <p className="text-2xl font-semibold text-[#F47732] mt-1.5 font-mono">
            <AnimatedNumber value={pendingCount} />
          </p>
        </div>
      </div>

      <form
        onSubmit={handleRecord}
        className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <div className="flex-1">
          <label className="block text-[11px] font-mono uppercase text-[#66717E] mb-1.5">
            Target Shipment
          </label>
          <select
            value={selectedShipment}
            onChange={(e) => setSelectedShipment(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] focus:outline-none focus:border-[#F47732]"
          >
            {shipments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} — {s.product}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label className="block text-[11px] font-mono uppercase text-[#66717E] mb-1.5">
            Event Attestation Type
          </label>
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            className="w-full h-9 px-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] focus:outline-none focus:border-[#F47732]"
          >
            <option value="DISPATCH_ATTESTATION">DISPATCH_ATTESTATION</option>
            <option value="COLD_CHAIN_TELEMETRY">COLD_CHAIN_TELEMETRY</option>
            <option value="DELIVERED_POD">DELIVERED_POD</option>
            <option value="DELAY_TELEMETRY_LOG">DELAY_TELEMETRY_LOG</option>
          </select>
        </div>

        <MagneticButton
          type="submit"
          variant="primary"
          size="md"
          disabled={recordEvent.isPending}
        >
          <Plus className="w-3.5 h-3.5" />
          {recordEvent.isPending ? 'Simulating...' : 'Simulate On-Chain Log'}
        </MagneticButton>
      </form>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E8EC] flex items-center justify-between bg-[#F3F5F7]">
          <h3 className="text-sm font-semibold text-[#202630]">
            Recent Transaction History (Demo)
          </h3>
          <DemoBadge label="DEMO DATA" />
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E8EC] text-[11px] font-mono uppercase text-[#66717E] bg-[#F3F5F7]/50">
                  <th className="py-3 px-4">Shipment ID</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Tx Hash (Simulated)</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E8EC] text-xs">
                {txs.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F3F5F7]/70">
                    <td className="py-3.5 px-4 font-mono">
                      <button
                        type="button"
                        onClick={() => navigate(`/shipments/${tx.shipmentId}`)}
                        className="text-[#F47732] hover:underline font-semibold cursor-pointer"
                      >
                        {tx.shipmentId}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#202630]">
                      {tx.eventType}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#66717E]">
                      {truncateHash(tx.txHash, 10, 8)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#66717E] whitespace-nowrap">
                      {formatDateTime(tx.timestamp)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${
                          tx.verificationStatus === 'VERIFIED_DEMO'
                            ? 'bg-[#202630] text-white border-[#202630]'
                            : 'bg-[#F47732]/12 text-[#B44A12] border-[#F47732]/30'
                        }`}
                      >
                        {tx.verificationStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {tx.verificationStatus === 'PENDING_DEMO' ? (
                        <MagneticButton
                          variant="danger"
                          size="xs"
                          onClick={() => verifyPending.mutate(tx.id)}
                          className="font-mono"
                        >
                          Confirm Demo
                        </MagneticButton>
                      ) : (
                        <span className="text-[11px] font-mono text-[#66717E]">
                          #{tx.blockNumber}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
