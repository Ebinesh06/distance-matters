import { apiRequest } from '@/services/apiClient'
import type {
  BackendBlockchainBlocksResponse,
  BackendBlockchainStatus,
  BackendBlockchainSyncEvent,
  BackendBlockchainVerifyResponse,
  BlockchainSyncEvent,
  BlockchainTransaction,
} from '@/types'

function mapSyncEvent(event: BackendBlockchainSyncEvent): BlockchainSyncEvent {
  return {
    id: event.id,
    operation: event.operation,
    entityType: event.entity_type,
    entityId: event.entity_id,
    status: event.status,
    attempts: event.attempts,
    lastError: event.last_error,
    response: event.response,
    createdAt: event.created_at,
    updatedAt: event.updated_at,
  }
}

export const blockchainService = {
  async list(): Promise<BlockchainTransaction[]> {
    const blocksResponse =
      await apiRequest<BackendBlockchainBlocksResponse>(
        '/api/blockchain/blocks'
      )
    let verificationValid = false
    try {
      const verification =
        await apiRequest<BackendBlockchainVerifyResponse>(
          '/api/blockchain/verify'
        )
      verificationValid = verification.valid
    } catch {
      verificationValid = false
    }

    return blocksResponse.blocks.map((block) => {
      const data = block.data
      const shipmentId =
        typeof data.shipment_id === 'string'
          ? data.shipment_id
          : typeof data.product_id === 'string'
            ? data.product_id
            : 'SYSTEM'
      const eventType =
        typeof data.event_type === 'string'
          ? data.event_type
          : typeof data.type === 'string'
            ? data.type
            : 'UNKNOWN'

      return {
        id: `BLOCK-${block.index}`,
        shipmentId,
        eventType,
        blockHash: block.hash,
        blockNumber: block.index,
        timestamp: block.timestamp,
        verificationStatus: verificationValid ? 'VERIFIED' : 'FAILED',
        details: data,
      }
    })
  },

  getStatus(): Promise<BackendBlockchainStatus> {
    return apiRequest<BackendBlockchainStatus>('/api/blockchain/status')
  },

  verify(): Promise<BackendBlockchainVerifyResponse> {
    return apiRequest<BackendBlockchainVerifyResponse>('/api/blockchain/verify')
  },

  async getSyncEvents(): Promise<BlockchainSyncEvent[]> {
    const response = await apiRequest<{
      count: number
      items: BackendBlockchainSyncEvent[]
    }>('/api/blockchain/sync-events')
    return response.items.map(mapSyncEvent)
  },

  async syncShipment(shipmentId: string): Promise<BlockchainSyncEvent> {
    const event = await apiRequest<BackendBlockchainSyncEvent>(
      `/api/blockchain/shipments/${encodeURIComponent(shipmentId)}/sync`,
      { method: 'POST' }
    )
    return mapSyncEvent(event)
  },

  async retrySync(eventId: number): Promise<BlockchainSyncEvent> {
    const event = await apiRequest<BackendBlockchainSyncEvent>(
      `/api/blockchain/sync-events/${eventId}/retry`,
      { method: 'POST' }
    )
    return mapSyncEvent(event)
  },

  getShipmentHistory(shipmentId: string): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>(
      `/api/blockchain/shipments/${encodeURIComponent(shipmentId)}/history`
    )
  },
}
