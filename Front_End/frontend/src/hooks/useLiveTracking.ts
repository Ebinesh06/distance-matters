import { useCallback, useEffect, useState } from 'react'
import { useShipments } from '@/hooks/useShipments'
import { trackingService } from '@/services/trackingService'
import type { ShipmentTrackingData } from '@/types'

export function useLiveTracking() {
  const { data: shipments = [], isLoading: shipmentsLoading } = useShipments()
  const [trackingList, setTrackingList] = useState<ShipmentTrackingData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [autoStream, setAutoStream] = useState(false)
  const [lastTickAt, setLastTickAt] = useState<string>(() => new Date().toISOString())

  useEffect(() => {
    let mounted = true
    if (shipmentsLoading) return
    trackingService.fetchAllTracking(shipments).then((data) => {
      if (mounted) {
        setTrackingList(data)
        setIsLoading(false)
      }
    })
    return () => {
      mounted = false
    }
  }, [shipments, shipmentsLoading])

  const simulateTick = useCallback(() => {
    setTrackingList((prev) => trackingService.simulateStep(prev, shipments))
    setLastTickAt(new Date().toISOString())
  }, [shipments])

  useEffect(() => {
    if (!autoStream) return
    const interval = window.setInterval(() => {
      simulateTick()
    }, 3500)
    return () => window.clearInterval(interval)
  }, [autoStream, simulateTick])

  return {
    shipments,
    trackingList,
    isLoading: shipmentsLoading || isLoading,
    autoStream,
    setAutoStream,
    simulateTick,
    lastTickAt,
  }
}
