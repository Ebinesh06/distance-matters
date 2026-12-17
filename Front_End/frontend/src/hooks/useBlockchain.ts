import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { blockchainService } from '@/services/blockchainService'
import { useAppState } from '@/hooks/useAppState'

export const BLOCKCHAIN_QUERY_KEY = ['blockchain-txs'] as const

export function useBlockchainTransactions() {
  return useQuery({
    queryKey: BLOCKCHAIN_QUERY_KEY,
    queryFn: () => blockchainService.list(),
  })
}

export function useRecordBlockchainEvent() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: ({
      shipmentId,
      eventType,
    }: {
      shipmentId: string
      eventType: string
    }) => blockchainService.recordSimulatedEvent(shipmentId, eventType),
    onSuccess: (tx) => {
      queryClient.invalidateQueries({ queryKey: BLOCKCHAIN_QUERY_KEY })
      pushToast({
        title: 'Simulated On-Chain Event Recorded',
        description: `${tx.shipmentId} (${tx.eventType}) logged to Polygon Amoy Demo.`,
        variant: 'success',
      })
    },
  })
}

export function useVerifyPendingDemoTx() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: (txId: string) => blockchainService.verifyPendingDemo(txId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BLOCKCHAIN_QUERY_KEY })
      pushToast({
        title: 'Demo Transaction Confirmed',
        description: 'Simulated Polygon Amoy verification status updated.',
        variant: 'success',
      })
    },
  })
}
