import type { Coordinates, Shipment, ShipmentTrackingData } from '@/types'

const COORDINATE_PRESETS: Record<
  string,
  {
    origin: Coordinates
    current: Coordinates
    destination: Coordinates
    locationName: string
    etaDeltaMinutes: number
    speedKmh: number
  }
> = {
  'KM-1024': {
    origin: { lat: 12.9716, lng: 77.5946 }, // Bengaluru
    current: { lat: 12.7409, lng: 77.8253 }, // Hosur Checkpost
    destination: { lat: 12.9784, lng: 77.6408 }, // Indiranagar
    locationName: 'Hosur Toll Plaza, TN-KA Border',
    etaDeltaMinutes: 210,
    speedKmh: 0,
  },
  'KM-1025': {
    origin: { lat: 18.5204, lng: 73.8567 }, // Pune
    current: { lat: 19.0434, lng: 72.8618 }, // Sion, Mumbai
    destination: { lat: 19.0596, lng: 72.8295 }, // Bandra West
    locationName: 'Sion Micro-Fulfillment Hub, Mumbai',
    etaDeltaMinutes: -15,
    speedKmh: 38,
  },
  'KM-1026': {
    origin: { lat: 23.0225, lng: 72.5714 }, // Ahmedabad / Sanand
    current: { lat: 16.705, lng: 74.2433 }, // Kolhapur
    destination: { lat: 12.9308, lng: 77.5838 }, // Jayanagar, Bengaluru
    locationName: 'Kolhapur NH-48 Relay, MH',
    etaDeltaMinutes: 0,
    speedKmh: 62,
  },
  'KM-1027': {
    origin: { lat: 22.7196, lng: 75.8577 }, // Indore
    current: { lat: 18.5074, lng: 73.8077 }, // Kothrud, Pune
    destination: { lat: 18.5074, lng: 73.8077 },
    locationName: 'Kothrud Bazaar Store, Pune',
    etaDeltaMinutes: -38,
    speedKmh: 0,
  },
  'KM-1028': {
    origin: { lat: 11.0168, lng: 76.9558 }, // Coimbatore
    current: { lat: 11.6643, lng: 78.146 }, // Salem Bypass
    destination: { lat: 13.0012, lng: 80.2565 }, // Adyar, Chennai
    locationName: 'Salem Bypass, TN',
    etaDeltaMinutes: 240,
    speedKmh: 24,
  },
  'KM-1029': {
    origin: { lat: 18.5204, lng: 73.8567 }, // Pune
    current: { lat: 17.6805, lng: 74.0183 }, // Satara NH-48
    destination: { lat: 12.9352, lng: 77.6245 }, // Koramangala, Bengaluru
    locationName: 'Satara Highway Corridor, MH',
    etaDeltaMinutes: 0,
    speedKmh: 58,
  },
  'KM-1030': {
    origin: { lat: 12.9716, lng: 77.5946 }, // Bengaluru
    current: { lat: 12.9121, lng: 77.6446 }, // HSR Layout
    destination: { lat: 12.9121, lng: 77.6446 },
    locationName: 'HSR Layout Kirana Plus, KA',
    etaDeltaMinutes: -10,
    speedKmh: 0,
  },
  'KM-1031': {
    origin: { lat: 23.0225, lng: 72.5714 }, // Sanand
    current: { lat: 22.9868, lng: 72.3712 },
    destination: { lat: 19.1176, lng: 72.906 }, // Powai, Mumbai
    locationName: 'Sanand Logistics Zone, GJ',
    etaDeltaMinutes: 0,
    speedKmh: 0,
  },
  'KM-1032': {
    origin: { lat: 22.7196, lng: 75.8577 }, // Indore
    current: { lat: 28.5355, lng: 77.21 }, // Malviya Nagar, Delhi
    destination: { lat: 28.5355, lng: 77.21 },
    locationName: 'Malviya Nagar Store, Delhi',
    etaDeltaMinutes: -20,
    speedKmh: 0,
  },
  'KM-1033': {
    origin: { lat: 18.5204, lng: 73.8567 }, // Pune
    current: { lat: 18.5204, lng: 73.8567 },
    destination: { lat: 19.0771, lng: 72.998 }, // Vashi
    locationName: 'Pune Agro Park, MH',
    etaDeltaMinutes: 0,
    speedKmh: 0,
  },
}

function buildRoutePath(origin: Coordinates, current: Coordinates, dest: Coordinates): Coordinates[] {
  return [origin, current, dest]
}

export const trackingService = {
  /**
   * API Adapter: Replace with `fetch(\`\${API_BASE}/tracking\`)` when FastAPI backend is connected.
   */
  async fetchAllTracking(shipments: Shipment[]): Promise<ShipmentTrackingData[]> {
    return shipments.map((s) => {
      const preset = COORDINATE_PRESETS[s.id]
      if (preset) {
        return {
          shipmentId: s.id,
          currentCoords: preset.current,
          originCoords: preset.origin,
          destinationCoords: preset.destination,
          routePath: buildRoutePath(preset.origin, preset.current, preset.destination),
          lastReportedLocation: preset.locationName,
          lastUpdated: s.updatedAt,
          etaDeltaMinutes: preset.etaDeltaMinutes,
          speedKmh: preset.speedKmh,
          isSimulated: true,
        }
      }

      // Deterministic fallback for newly created shipments
      const hash = s.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
      const origin = { lat: 18.52 + (hash % 4) * 0.4, lng: 73.85 + (hash % 3) * 0.5 }
      const dest = { lat: 12.97 + (hash % 5) * 0.3, lng: 77.59 + (hash % 4) * 0.3 }
      const ratio = s.progress / 100
      const current = {
        lat: origin.lat + (dest.lat - origin.lat) * ratio,
        lng: origin.lng + (dest.lng - origin.lng) * ratio,
      }
      const lastEvent = s.events[s.events.length - 1]
      return {
        shipmentId: s.id,
        currentCoords: current,
        originCoords: origin,
        destinationCoords: dest,
        routePath: buildRoutePath(origin, current, dest),
        lastReportedLocation: lastEvent?.location ?? s.origin,
        lastUpdated: s.updatedAt,
        etaDeltaMinutes: s.status === 'DELAYED' ? 120 : 0,
        speedKmh: s.status === 'IN_TRANSIT' ? 54 : 0,
        isSimulated: true,
      }
    })
  },

  /**
   * Simulates a WebSocket coordinate tick for active shipments in transit.
   */
  simulateStep(currentData: ShipmentTrackingData[], shipments: Shipment[]): ShipmentTrackingData[] {
    return currentData.map((item) => {
      const shipment = shipments.find((s) => s.id === item.shipmentId)
      if (!shipment || !['IN_TRANSIT', 'DISPATCHED', 'OUT_FOR_DELIVERY'].includes(shipment.status)) {
        return item
      }
      const nextLat = item.currentCoords.lat + (item.destinationCoords.lat - item.currentCoords.lat) * 0.08
      const nextLng = item.currentCoords.lng + (item.destinationCoords.lng - item.currentCoords.lng) * 0.08
      const nextCoords = { lat: nextLat, lng: nextLng }
      return {
        ...item,
        currentCoords: nextCoords,
        routePath: [item.originCoords, nextCoords, item.destinationCoords],
        lastUpdated: new Date().toISOString(),
        speedKmh: 45 + Math.round(Math.random() * 18),
      }
    })
  },
}
