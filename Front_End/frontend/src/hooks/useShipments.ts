import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { shipmentService } from '@/services/shipmentService'
import {
  AI_ANALYTICS_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '@/hooks/useDashboard'
import { SUPPLIERS_QUERY_KEY } from '@/hooks/useSuppliers'
import { useWebSocketStatus } from '@/hooks/useRealtimeSync'
import { useAppState } from '@/hooks/useAppState'
import type { BackendCreateShipmentPayload, ShipmentStatus } from '@/types'

export const SHIPMENTS_QUERY_KEY = ['shipments'] as const

export function useShipments() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: SHIPMENTS_QUERY_KEY,
    queryFn: () => shipmentService.list(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useShipment(id: string | undefined) {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: [...SHIPMENTS_QUERY_KEY, id],
    queryFn: () => (id ? shipmentService.getById(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useCreateShipment() {
  const queryClient = useQueryClient()
  const { pushToast, addNotification } = useAppState()

  return useMutation({
    mutationFn: (payload: BackendCreateShipmentPayload) =>
      shipmentService.create(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: SHIPMENTS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: AI_ANALYTICS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: SUPPLIERS_QUERY_KEY })

      pushToast({
        title: `Shipment ${created.id} created`,
        description: `${created.product} queued for ${created.destination}.`,
        variant: 'success',
      })
      addNotification({
        title: `New Shipment: ${created.id}`,
        message: `${created.quantity} units of ${created.product} created.`,
        type: 'info',
        shipmentId: created.id,
      })
    },
    onError: (err) => {
      pushToast({
        title: 'Failed to create shipment',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    },
  })
}

export function useUpdateShipmentStatus() {
  const queryClient = useQueryClient()
  const { pushToast, addNotification } = useAppState()

  return useMutation({
    mutationFn: ({
      id,
      status,
      location,
      note,
    }: {
      id: string
      status: ShipmentStatus
      location?: string
      note?: string
    }) => shipmentService.updateStatus(id, status, location, note),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: SHIPMENTS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: AI_ANALYTICS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: SUPPLIERS_QUERY_KEY })

      const variant =
        updated.status === 'DELAYED'
          ? 'warning'
          : updated.status === 'DELIVERED'
            ? 'success'
            : 'default'
      pushToast({
        title: `${updated.id} updated to ${updated.status.replaceAll('_', ' ')}`,
        description:
          updated.delayReason || `Persisted to database for ${updated.destination}.`,
        variant,
      })
      addNotification({
        title: `${updated.id}: ${updated.status.replaceAll('_', ' ')}`,
        message: `Destination: ${updated.destination}.`,
        type:
          updated.status === 'DELAYED'
            ? 'warning'
            : updated.status === 'DELIVERED'
              ? 'success'
              : 'info',
        shipmentId: updated.id,
      })
    },
    onError: (err) => {
      pushToast({
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    },
  })
}
