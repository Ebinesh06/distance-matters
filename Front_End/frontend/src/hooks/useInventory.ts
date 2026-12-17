import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { inventoryService } from '@/services/inventoryService'
import { useWebSocketStatus } from '@/hooks/useRealtimeSync'
import { useAppState } from '@/hooks/useAppState'
import type {
  BackendInventoryCreatePayload,
  BackendStockUpdatePayload,
} from '@/types'

export const INVENTORY_QUERY_KEY = ['inventory'] as const
export const INVENTORY_ANALYTICS_QUERY_KEY = ['inventory-analytics'] as const
export const INVENTORY_SHORTAGES_QUERY_KEY = ['inventory-shortages'] as const
export const RESTOCK_RECOMMENDATIONS_QUERY_KEY = ['restock-recommendations'] as const

export function useInventoryItems() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: INVENTORY_QUERY_KEY,
    queryFn: () => inventoryService.list(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useInventoryAnalytics() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: INVENTORY_ANALYTICS_QUERY_KEY,
    queryFn: () => inventoryService.getAnalytics(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useInventoryShortages() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: INVENTORY_SHORTAGES_QUERY_KEY,
    queryFn: () => inventoryService.getShortages(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useInventoryHistory(itemId: number | null) {
  return useQuery({
    queryKey: [...INVENTORY_QUERY_KEY, 'history', itemId],
    queryFn: () =>
      itemId !== null ? inventoryService.getHistory(itemId) : Promise.resolve([]),
    enabled: itemId !== null,
  })
}

export function useRestockRecommendations() {
  const wsState = useWebSocketStatus()
  return useQuery({
    queryKey: RESTOCK_RECOMMENDATIONS_QUERY_KEY,
    queryFn: () => inventoryService.getRestockRecommendations(),
    refetchInterval: wsState === 'CONNECTED' ? false : 15_000,
  })
}

export function useCreateInventoryItem() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: (payload: BackendInventoryCreatePayload) =>
      inventoryService.create(payload),
    onSuccess: (item) => {
      queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: INVENTORY_ANALYTICS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: INVENTORY_SHORTAGES_QUERY_KEY })
      pushToast({
        title: `SKU ${item.product_id} added`,
        description: `${item.product_name} (${item.current_stock} ${item.unit}) persisted.`,
        variant: 'success',
      })
    },
    onError: (err) => {
      pushToast({
        title: 'Failed to add inventory item',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    },
  })
}

export function useUpdateInventoryStock() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: number
      payload: BackendStockUpdatePayload
    }) => inventoryService.updateStock(itemId, payload),
    onSuccess: (updated, vars) => {
      queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: INVENTORY_ANALYTICS_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: INVENTORY_SHORTAGES_QUERY_KEY })
      queryClient.invalidateQueries({
        queryKey: [...INVENTORY_QUERY_KEY, 'history', updated.id],
      })

      const isOut = updated.current_stock <= 0
      const isLow =
        updated.current_stock > 0 &&
        updated.current_stock <= updated.minimum_stock_level

      pushToast({
        title: `${updated.product_id}: ${vars.payload.movement_type}`,
        description: `Updated stock: ${updated.current_stock} ${updated.unit}`,
        variant: isOut ? 'error' : isLow ? 'warning' : 'success',
      })

    },
    onError: (err) => {
      pushToast({
        title: 'Stock update rejected',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    },
  })
}

export function useMapShipmentToInventory() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: ({
      itemId,
      shipmentId,
      quantity,
    }: {
      itemId: number
      shipmentId: string
      quantity: number
    }) => inventoryService.mapShipment(itemId, shipmentId, quantity),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY })
      pushToast({
        title: `Shipment ${res.shipment_id} mapped`,
        description: `Delivering ${res.shipment_id} will auto-receive ${res.quantity} units.`,
        variant: 'success',
      })
    },
    onError: (err) => {
      pushToast({
        title: 'Shipment mapping failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      })
    },
  })
}

export function usePredictShortage() {
  const queryClient = useQueryClient()
  const { pushToast } = useAppState()

  return useMutation({
    mutationFn: ({
      productId,
      historicalConsumption,
      predictionHorizonDays,
    }: {
      productId: string
      historicalConsumption?: number[]
      predictionHorizonDays?: number
    }) =>
      inventoryService.predictShortage(
        productId,
        historicalConsumption ?? [],
        predictionHorizonDays ?? 30
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: RESTOCK_RECOMMENDATIONS_QUERY_KEY })
      pushToast({
        title: `Shortage Forecast: ${res.product_id}`,
        description: `Risk ${res.risk_level} • Reorder ${res.recommended_reorder_quantity} units`,
        variant:
          res.risk_level === 'CRITICAL' || res.risk_level === 'HIGH'
            ? 'warning'
            : 'success',
      })
    },
    onError: (err) => {
      pushToast({
        title: 'Shortage prediction unavailable',
        description: err instanceof Error ? err.message : 'Predictor unavailable',
        variant: 'error',
      })
    },
  })
}
