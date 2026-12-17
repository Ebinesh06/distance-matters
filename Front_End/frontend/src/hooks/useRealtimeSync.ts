import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  websocketService,
  type WsConnectionState,
} from '@/services/websocketService'
import { useAppState } from '@/hooks/useAppState'

export function useWebSocketStatus(): WsConnectionState {
  const [state, setState] = useState<WsConnectionState>(() =>
    websocketService.getState()
  )

  useEffect(() => {
    return websocketService.subscribe(setState)
  }, [])

  return state
}

export function useRealtimeSync(): WsConnectionState {
  const queryClient = useQueryClient()
  const { pushToast, addNotification } = useAppState()
  const wsState = useWebSocketStatus()

  useEffect(() => {
    websocketService.connect()

    const unsubscribe = websocketService.subscribeMessages((msg) => {
      if (msg.event === 'connected' || msg.event === 'pong') {
        return
      }

      if (
        msg.event === 'shipment_created' ||
        msg.event === 'shipment_status_updated'
      ) {
        queryClient.invalidateQueries({ queryKey: ['shipments'] })
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
        queryClient.invalidateQueries({ queryKey: ['ai-analytics'] })
        queryClient.invalidateQueries({ queryKey: ['suppliers'] })

        const shipmentData = msg.data?.shipment as
          | { shipment_id?: string; status?: string; destination?: string }
          | undefined
        if (shipmentData?.shipment_id) {
          const verb =
            msg.event === 'shipment_created'
              ? 'created'
              : `updated to ${String(shipmentData.status || '').replaceAll('_', ' ')}`
          pushToast({
            title: `Live Sync: ${shipmentData.shipment_id}`,
            description: `Shipment ${verb}`,
            variant: shipmentData.status === 'DELAYED' ? 'warning' : 'default',
          })
          addNotification({
            title: `Live Update: ${shipmentData.shipment_id}`,
            message: `Shipment ${verb}${shipmentData.destination ? ` • ${shipmentData.destination}` : ''}`,
            type: shipmentData.status === 'DELAYED' ? 'warning' : 'info',
            shipmentId: shipmentData.shipment_id,
          })
        }
        return
      }

      if (msg.event === 'inventory_updated') {
        queryClient.invalidateQueries({ queryKey: ['inventory'] })
        queryClient.invalidateQueries({ queryKey: ['inventory-analytics'] })
        queryClient.invalidateQueries({ queryKey: ['inventory-shortages'] })
        return
      }

      if (msg.event === 'inventory_alert') {
        queryClient.invalidateQueries({ queryKey: ['inventory'] })
        queryClient.invalidateQueries({ queryKey: ['inventory-analytics'] })
        queryClient.invalidateQueries({ queryKey: ['inventory-shortages'] })

        const alertData = msg.data as
          | {
              product_id?: string
              product_name?: string
              alert_type?: string
              current_stock?: number
              unit?: string
            }
          | undefined
        const isStockOut = alertData?.alert_type === 'STOCKOUT'
        pushToast({
          title: isStockOut
            ? `Stock-Out: ${alertData?.product_id ?? 'Inventory'}`
            : `Low-Stock: ${alertData?.product_id ?? 'Inventory'}`,
          description: `${alertData?.product_name ?? 'Inventory item'} is at ${alertData?.current_stock ?? 0} ${alertData?.unit ?? 'units'}.`,
          variant: isStockOut ? 'error' : 'warning',
        })
        addNotification({
          title: isStockOut
            ? `Stock-Out Alert: ${alertData?.product_id ?? 'Inventory'}`
            : `Low-Stock Alert: ${alertData?.product_id ?? 'Inventory'}`,
          message: `${alertData?.product_name ?? 'Inventory item'} is at ${alertData?.current_stock ?? 0} ${alertData?.unit ?? 'units'}.`,
          type: isStockOut ? 'error' : 'warning',
        })
        return
      }

      if (msg.event === 'restock_recommendation') {
        queryClient.invalidateQueries({ queryKey: ['restock-recommendations'] })
      }
    })

    return () => {
      unsubscribe()
      websocketService.disconnect()
    }
  }, [queryClient, pushToast, addNotification])

  return wsState
}
