import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { blockchainService } from '@/services/blockchainService'
import { useAppState } from '@/hooks/useAppState'

export const BLOCKCHAIN_QUERY_KEY = ['blockchain'] as const
export const BLOCKCHAIN_STATUS_QUERY_KEY = [...BLOCKCHAIN_QUERY_KEY, 'status'] as const
export const BLOCKCHAIN_VERIFY_QUERY_KEY = [...BLOCKCHAIN_QUERY_KEY, 'verify'] as const
export const BLOCKCHAIN_SYNC_QUERY_KEY = [...BLOCKCHAIN_QUERY_KEY, 'sync'] as const

export function useBlockchainTransactions() {
  return useQuery({
    queryKey: [...BLOCKCHAIN_QUERY_KEY, 'blocks'],
    queryFn: () => blockchainService.list(),
  })
}

export function useBlockchainStatus() {
  return useQuery({
    queryKey: BLOCKCHAIN_STATUS_QUERY_KEY,
    queryFn: () => blockchainService.getStatus(),
  })
}

export function useBlockchainVerification() {
  return useQuery({
    queryKey: BLOCKCHAIN_VERIFY_QUERY_KEY,
    queryFn: () => blockchainService.verify(),
  })
}

export function useBlockchainSyncEvents() {
  return useQuery({
    queryKey: BLOCKCHAIN_SYNC_QUERY_KEY,
    queryFn: () => blockchainService.getSyncEvents(),
  })
}

export function useSyncShipment() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: (shipmentId: string) =>
      blockchainService.syncShipment(shipmentId),
    onSuccess: (event) => {
      queryClient.invalidateQueries({ queryKey: BLOCKCHAIN_QUERY_KEY })
      pushToast({
        title:
          event.status === 'SENT'
            ? 'Shipment synced to audit chain'
            : 'Blockchain sync recorded as failed',
        description:
          event.status === 'SENT'
            ? `${event.entityId} was recorded in the local hash chain.`
            : event.lastError || 'The chain application was unavailable.',
        variant: event.status === 'SENT' ? 'success' : 'error',
      })
    },
    onError: (err) => {
      pushToast({
        title: 'Blockchain sync failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    },
  })
}

export function useRetryBlockchainSync() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: (eventId: number) => blockchainService.retrySync(eventId),
    onSuccess: (event) => {
      queryClient.invalidateQueries({ queryKey: BLOCKCHAIN_QUERY_KEY })
      pushToast({
        title:
          event.status === 'SENT'
            ? 'Blockchain sync retried successfully'
            : 'Blockchain retry failed',
        description:
          event.status === 'SENT'
            ? `${event.entityId} was recorded.`
            : event.lastError || 'The chain application was unavailable.',
        variant: event.status === 'SENT' ? 'success' : 'error',
      })
    },
  })
}
