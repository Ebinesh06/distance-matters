import { useMemo } from 'react'
import { useLiveTracking } from '@/hooks/useLiveTracking'

export function useShipmentTracking(shipmentId: string | undefined) {
  const { trackingList, isLoading, simulateTick, lastTickAt } = useLiveTracking()

  const tracking = useMemo(
    () => trackingList.find((t) => t.shipmentId === shipmentId),
    [trackingList, shipmentId]
  )

  return {
    tracking,
    isLoading,
    simulateTick,
    lastTickAt,
  }
}
