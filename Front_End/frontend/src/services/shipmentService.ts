import { ApiError, apiRequest } from '@/services/apiClient'
import type {
  BackendCreateShipmentPayload,
  BackendShipment,
  BackendShipmentHistory,
  BackendShipmentListResponse,
  BackendStatusUpdatePayload,
  Shipment,
  ShipmentEvent,
  ShipmentStatus,
} from '@/types'

const STATUS_PROGRESS_MAP: Record<ShipmentStatus, number> = {
  CREATED: 10,
  DISPATCHED: 28,
  IN_TRANSIT: 55,
  OUT_FOR_DELIVERY: 85,
  DELIVERED: 100,
  DELAYED: 60,
  CANCELLED: 0,
}

export function mapBackendHistory(
  entry: BackendShipmentHistory
): ShipmentEvent {
  return {
    id: String(entry.id),
    shipmentId: entry.shipment_id,
    status: entry.status,
    statusCode: entry.status_code,
    location: entry.location || 'Unspecified checkpoint',
    timestamp: entry.timestamp,
    description:
      entry.remarks || `Status recorded: ${entry.status.replaceAll('_', ' ')}`,
    updatedBy: entry.updated_by || undefined,
    verifiedOnChain: false,
  }
}

export function mapBackendShipment(
  item: BackendShipment,
  history: BackendShipmentHistory[] = []
): Shipment {
  const events = history.map(mapBackendHistory)
  const latestDelayedEvent = [...history]
    .reverse()
    .find((h) => h.status === 'DELAYED' && h.remarks)

  return {
    id: item.shipment_id,
    numericId: item.id,
    product: item.product_name,
    quantity: item.quantity,
    supplierId: item.supplier_id || item.supplier,
    supplierName: item.supplier,
    origin: item.origin,
    destination: item.destination,
    dispatchDate: item.dispatch_date,
    expectedDelivery: item.expected_delivery,
    actualDelivery: item.actual_delivery,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    status: item.status,
    statusCode: item.status_code,
    progress: STATUS_PROGRESS_MAP[item.status] ?? 0,
    distanceKm: item.distance_km,
    weather: item.weather,
    traffic: item.traffic,
    transportMode: item.transport_mode,
    delayProbability: item.delay_probability,
    riskLevel: item.risk_level,
    predictedDelayDays: item.predicted_delay_days,
    delayReason:
      item.status === 'DELAYED'
        ? latestDelayedEvent?.remarks || undefined
        : undefined,
    events,
  }
}

export interface ShipmentListFilters {
  status?: ShipmentStatus
  search?: string
  supplier?: string
  origin?: string
  destination?: string
  skip?: number
  limit?: number
}

export const shipmentService = {
  async list(filters?: ShipmentListFilters): Promise<Shipment[]> {
    const params = new URLSearchParams()
    if (filters?.status) params.set('status', filters.status)
    if (filters?.search) params.set('search', filters.search)
    if (filters?.supplier) params.set('supplier', filters.supplier)
    if (filters?.origin) params.set('origin', filters.origin)
    if (filters?.destination) params.set('destination', filters.destination)
    if (typeof filters?.skip === 'number') params.set('skip', String(filters.skip))
    params.set('limit', String(filters?.limit ?? 500))

    const qs = params.toString()
    const resp = await apiRequest<BackendShipmentListResponse>(
      `/api/shipments${qs ? `?${qs}` : ''}`
    )
    return resp.items.map((item) => mapBackendShipment(item))
  },

  async getById(id: string): Promise<Shipment | undefined> {
    try {
      const [shipment, history] = await Promise.all([
        apiRequest<BackendShipment>(`/api/shipments/${encodeURIComponent(id)}`),
        apiRequest<BackendShipmentHistory[]>(
          `/api/shipments/${encodeURIComponent(id)}/history`
        ),
      ])
      return mapBackendShipment(shipment, history)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        return undefined
      }
      throw err
    }
  },

  async getHistory(id: string): Promise<ShipmentEvent[]> {
    const history = await apiRequest<BackendShipmentHistory[]>(
      `/api/shipments/${encodeURIComponent(id)}/history`
    )
    return history.map(mapBackendHistory)
  },

  async create(payload: BackendCreateShipmentPayload): Promise<Shipment> {
    const created = await apiRequest<BackendShipment>('/api/shipments', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    const history = await this.getHistory(created.shipment_id).catch(() => [])
    return {
      ...mapBackendShipment(created),
      events: history,
    }
  },

  async updateStatus(
    id: string,
    status: ShipmentStatus,
    location?: string,
    remarks?: string,
    updatedBy = 'operator'
  ): Promise<Shipment> {
    const body: BackendStatusUpdatePayload = {
      status,
      ...(location?.trim() ? { location: location.trim() } : {}),
      ...(remarks?.trim() ? { remarks: remarks.trim() } : {}),
      updated_by: updatedBy,
    }
    const updated = await apiRequest<BackendShipment>(
      `/api/shipments/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    )
    const history = await this.getHistory(updated.shipment_id).catch(() => [])
    return {
      ...mapBackendShipment(updated),
      events: history,
    }
  },
}
