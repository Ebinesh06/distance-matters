import { apiRequest } from '@/services/apiClient'
import type {
  BackendShipmentListResponse,
  BackendSupplierEmailDraftRequest,
  BackendSupplierEmailDraftResponse,
  BackendSupplierPerformanceResponse,
  Supplier,
} from '@/types'

const ACTIVE_STATUSES = new Set([
  'CREATED',
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELAYED',
])

export const supplierService = {
  async list(): Promise<{
    suppliers: Supplier[]
    methodology: string
    totalSuppliers: number
  }> {
    const [perf, shipmentsResp] = await Promise.all([
      apiRequest<BackendSupplierPerformanceResponse>('/ai/supplier-performance'),
      apiRequest<BackendShipmentListResponse>('/api/shipments?limit=500'),
    ])

    const shipmentsBySupplier = new Map<
      string,
      BackendShipmentListResponse['items']
    >()
    for (const s of shipmentsResp.items) {
      const list = shipmentsBySupplier.get(s.supplier) ?? []
      list.push(s)
      shipmentsBySupplier.set(s.supplier, list)
    }

    const suppliers: Supplier[] = perf.suppliers.map((item, idx) => {
      const related = shipmentsBySupplier.get(item.supplier_name) ?? []
      const productsSupplied = Array.from(
        new Set(related.map((r) => r.product_name))
      )
      const origins = Array.from(new Set(related.map((r) => r.origin)))
      const activeShipments = related.filter((r) =>
        ACTIVE_STATUSES.has(r.status)
      ).length

      return {
        id: item.supplier_id || `SUP-${String(idx + 1).padStart(3, '0')}`,
        name: item.supplier_name,
        totalShipments: item.total_shipments,
        deliveredShipments: item.delivered_shipments,
        delayedShipments: item.delayed_shipments,
        activeShipments,
        onTimeDeliveryRate: item.on_time_rate,
        averageDelayDays: item.average_delay_days,
        reliabilityScore: item.reliability_score,
        productsSupplied,
        origins,
      }
    })

    return {
      suppliers,
      methodology: perf.reliability_methodology,
      totalSuppliers: perf.total_suppliers,
    }
  },

  draftEmail(
    payload: BackendSupplierEmailDraftRequest
  ): Promise<BackendSupplierEmailDraftResponse> {
    return apiRequest<BackendSupplierEmailDraftResponse>(
      '/api/suppliers/email-draft',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    )
  },
}
