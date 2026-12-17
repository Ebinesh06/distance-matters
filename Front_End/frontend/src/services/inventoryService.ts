import { apiRequest } from '@/services/apiClient'
import type {
  BackendInventoryAnalytics,
  BackendInventoryCreatePayload,
  BackendInventoryItem,
  BackendInventoryShortagesResponse,
  BackendRestockRecommendationsResponse,
  BackendShortagePredictionResult,
  BackendStockMovement,
  BackendStockUpdatePayload,
} from '@/types'

export const inventoryService = {
  list(): Promise<BackendInventoryItem[]> {
    return apiRequest<BackendInventoryItem[]>('/api/inventory')
  },

  getById(itemId: number): Promise<BackendInventoryItem> {
    return apiRequest<BackendInventoryItem>(`/api/inventory/${itemId}`)
  },

  create(payload: BackendInventoryCreatePayload): Promise<BackendInventoryItem> {
    return apiRequest<BackendInventoryItem>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  updateStock(
    itemId: number,
    payload: BackendStockUpdatePayload
  ): Promise<BackendInventoryItem> {
    return apiRequest<BackendInventoryItem>(`/api/inventory/${itemId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  getHistory(itemId: number): Promise<BackendStockMovement[]> {
    return apiRequest<BackendStockMovement[]>(`/api/inventory/${itemId}/history`)
  },

  getAnalytics(): Promise<BackendInventoryAnalytics> {
    return apiRequest<BackendInventoryAnalytics>('/api/inventory/analytics')
  },

  getShortages(): Promise<BackendInventoryShortagesResponse> {
    return apiRequest<BackendInventoryShortagesResponse>('/api/inventory/shortages')
  },

  mapShipment(
    itemId: number,
    shipmentId: string,
    quantity: number
  ): Promise<{ shipment_id: string; inventory_item_id: number; quantity: number }> {
    return apiRequest(`/api/inventory/${itemId}/shipment-mapping`, {
      method: 'POST',
      body: JSON.stringify({ shipment_id: shipmentId, quantity }),
    })
  },

  predictShortage(
    productId: string,
    historicalConsumption: number[] = [],
    predictionHorizonDays = 30
  ): Promise<BackendShortagePredictionResult> {
    return apiRequest<BackendShortagePredictionResult>('/ai/predict-shortage', {
      method: 'POST',
      body: JSON.stringify({
        product_id: productId,
        historical_consumption: historicalConsumption,
        prediction_horizon_days: predictionHorizonDays,
      }),
    })
  },

  getRestockRecommendations(): Promise<BackendRestockRecommendationsResponse> {
    return apiRequest<BackendRestockRecommendationsResponse>(
      '/ai/restock-recommendations'
    )
  },
}
