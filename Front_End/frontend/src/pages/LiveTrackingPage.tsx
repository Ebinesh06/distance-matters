import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
} from 'react-leaflet'
import {
  ArrowUpRight,
  Clock,
  MapPin,
  Navigation,
  Play,
  Search,
  Square,
} from 'lucide-react'
import { useLiveTracking } from '@/hooks/useLiveTracking'
import { mapService } from '@/services/mapService'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { KineticHeading } from '@/components/ui/KineticHeading'
import { DemoBadge, StatusBadge } from '@/components/ui/StatusBadge'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn, formatDateTime } from '@/lib/utils'
import type { Coordinates, ShipmentStatus } from '@/types'

function getMarkerColor(status: ShipmentStatus): string {
  switch (status) {
    case 'DELAYED':
    case 'IN_TRANSIT':
    case 'OUT_FOR_DELIVERY':
      return '#F47732'
    case 'DELIVERED':
    case 'DISPATCHED':
      return '#202630'
    default:
      return '#AAB7C5'
  }
}

function createShipmentMarkerIcon(
  status: ShipmentStatus,
  isSelected: boolean
): L.DivIcon {
  const color = getMarkerColor(status)
  const size = isSelected ? 22 : 15
  const ring = isSelected
    ? 'box-shadow: 0 0 0 5px rgba(244,119,50,0.28), 0 4px 12px rgba(32,38,48,0.35);'
    : 'box-shadow: 0 2px 6px rgba(32,38,48,0.3);'

  return L.divIcon({
    className: 'custom-km-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;${ring}transition:transform 0.2s ease;"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function createEndpointIcon(kind: 'origin' | 'destination'): L.DivIcon {
  const bg = kind === 'origin' ? '#AAB7C5' : '#202630'
  const border = '#FFFFFF'
  return L.divIcon({
    className: 'custom-km-endpoint',
    html: `<div style="width:12px;height:12px;border-radius:3px;background:${bg};border:2px solid ${border};"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  })
}

function MapFocusController({
  target,
}: {
  target: Coordinates | undefined
}) {
  const map = useMap()
  useEffect(() => {
    if (!target) return
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 7), {
      duration: 0.75,
    })
  }, [map, target])
  return null
}

const FILTER_STATUSES: ('ALL' | ShipmentStatus)[] = [
  'ALL',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELAYED',
  'DELIVERED',
  'DISPATCHED',
]

export function LiveTrackingPage() {
  const navigate = useNavigate()
  const {
    shipments,
    trackingList,
    isLoading,
    autoStream,
    setAutoStream,
    simulateTick,
    lastTickAt,
  } = useLiveTracking()

  const [searchId, setSearchId] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | ShipmentStatus>('ALL')
  const [selectedId, setSelectedId] = useState<string>('KM-1024')

  const filteredShipments = useMemo(() => {
    const q = searchId.trim().toLowerCase()
    return shipments.filter((s) => {
      const matchesStatus =
        statusFilter === 'ALL' || s.status === statusFilter
      const matchesQuery =
        !q ||
        s.id.toLowerCase().includes(q) ||
        s.product.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [shipments, searchId, statusFilter])

  const selectedShipment = useMemo(
    () =>
      shipments.find((s) => s.id === selectedId) ??
      filteredShipments[0] ??
      shipments[0],
    [shipments, filteredShipments, selectedId]
  )

  const selectedTracking = useMemo(
    () =>
      trackingList.find((t) => t.shipmentId === selectedShipment?.id),
    [trackingList, selectedShipment]
  )

  const defaultCenter = mapService.getDefaultCenter()

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <KineticHeading
              text="Live Shipment Map"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-[#202630]"
            />
            <DemoBadge label="SIMULATED COORDINATES" />
          </div>
          <p className="text-xs sm:text-sm text-[#66717E] mt-0.5">
            OpenStreetMap corridor tracking using simulated demo coordinates (ready for FastAPI WebSocket adapter).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-[#66717E] mr-1">
            Last sync: {formatDateTime(lastTickAt)}
          </span>
          <MagneticButton
            variant="secondary"
            size="sm"
            onClick={simulateTick}
          >
            <Navigation className="w-3.5 h-3.5 text-[#F47732]" />
            Step Coordinates
          </MagneticButton>
          <MagneticButton
            variant={autoStream ? 'danger' : 'primary'}
            size="sm"
            onClick={() => setAutoStream((v) => !v)}
          >
            {autoStream ? (
              <>
                <Square className="w-3.5 h-3.5" />
                Stop Demo Stream
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Auto-Stream Demo
              </>
            )}
          </MagneticButton>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="surface-card rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#66717E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder="Search by shipment ID (e.g. KM-1024)..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none focus:border-[#F47732]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_STATUSES.map((st) => (
            <MagneticButton
              key={st}
              variant={statusFilter === st ? 'danger' : 'ghost'}
              size="xs"
              strength={0.14}
              onClick={() => setStatusFilter(st)}
              className="font-mono text-[10px]"
            >
              {st.replaceAll('_', ' ')}
            </MagneticButton>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-[520px]" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive Map */}
          <div className="lg:col-span-8 surface-card rounded-2xl overflow-hidden flex flex-col">
            <div className="h-[420px] sm:h-[520px] w-full relative">
              <MapContainer
                center={[defaultCenter.lat, defaultCenter.lng]}
                zoom={mapService.getDefaultZoom()}
                zoomControl={false}
                className="h-full w-full"
              >
                <TileLayer
                  url={mapService.getTileUrl()}
                  attribution={mapService.getTileAttribution()}
                />
                <ZoomControl position="topright" />

                <MapFocusController target={selectedTracking?.currentCoords} />

                {trackingList.map((tr) => {
                  const isSel = tr.shipmentId === selectedShipment?.id
                  const sh = shipments.find((s) => s.id === tr.shipmentId)
                  if (!sh) return null
                  if (
                    statusFilter !== 'ALL' &&
                    sh.status !== statusFilter
                  ) {
                    return null
                  }
                  return (
                    <Polyline
                      key={`route-${tr.shipmentId}`}
                      positions={tr.routePath.map((p): [number, number] => [p.lat, p.lng])}
                      pathOptions={{
                        color: isSel ? '#F47732' : '#AAB7C5',
                        weight: isSel ? 3.5 : 1.5,
                        opacity: isSel ? 0.95 : 0.55,
                        dashArray: isSel ? undefined : '6 6',
                      }}
                    />
                  )
                })}

                {selectedTracking && (
                  <>
                    <Marker
                      position={[
                        selectedTracking.originCoords.lat,
                        selectedTracking.originCoords.lng,
                      ]}
                      icon={createEndpointIcon('origin')}
                    >
                      <Popup>
                        <div className="text-xs">
                          <p className="font-semibold">Origin Hub</p>
                          <p>{selectedShipment?.origin}</p>
                        </div>
                      </Popup>
                    </Marker>
                    <Marker
                      position={[
                        selectedTracking.destinationCoords.lat,
                        selectedTracking.destinationCoords.lng,
                      ]}
                      icon={createEndpointIcon('destination')}
                    >
                      <Popup>
                        <div className="text-xs">
                          <p className="font-semibold">Destination Retailer</p>
                          <p>{selectedShipment?.destination}</p>
                        </div>
                      </Popup>
                    </Marker>
                  </>
                )}

                {filteredShipments.map((sh) => {
                  const tr = trackingList.find((t) => t.shipmentId === sh.id)
                  if (!tr) return null
                  const isSel = sh.id === selectedShipment?.id
                  return (
                    <Marker
                      key={sh.id}
                      position={[tr.currentCoords.lat, tr.currentCoords.lng]}
                      icon={createShipmentMarkerIcon(sh.status, isSel)}
                      eventHandlers={{
                        click: () => setSelectedId(sh.id),
                      }}
                    >
                      <Popup>
                        <div className="space-y-1.5 min-w-[190px] text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#202630]">
                              {sh.id}
                            </span>
                            <StatusBadge status={sh.status} />
                          </div>
                          <p className="font-medium text-[#202630]">
                            {sh.product}
                          </p>
                          <p className="text-[#66717E]">{sh.supplierName}</p>
                          <p className="text-[11px] text-[#66717E]">
                            Last: {tr.lastReportedLocation}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  )
                })}
              </MapContainer>
            </div>

            <div className="px-4 py-2.5 bg-[#F3F5F7] border-t border-[#E4E8EC] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#66717E]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F47732]" />
                  In Transit / Delayed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#202630]" />
                  Dispatched / Delivered
                </span>
              </div>
              <span className="font-mono text-[10px]">
                Simulated coordinates • OpenStreetMap
              </span>
            </div>
          </div>

          {/* Right Panel: Selected Shipment Info + Shipment List */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {selectedShipment && selectedTracking && (
              <div className="surface-card rounded-2xl p-4 space-y-3 border-l-4 border-l-[#F47732]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-[#202630]">
                    {selectedShipment.id}
                  </span>
                  <StatusBadge status={selectedShipment.status} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#202630]">
                    {selectedShipment.product}
                  </p>
                  <p className="text-xs text-[#66717E] mt-0.5">
                    {selectedShipment.supplierName}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]">
                    <span className="text-[#66717E] block">Origin</span>
                    <span className="font-medium text-[#202630] line-clamp-1">
                      {selectedShipment.origin}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC]">
                    <span className="text-[#66717E] block">Destination</span>
                    <span className="font-medium text-[#202630] line-clamp-1">
                      {selectedShipment.destination}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs pt-1">
                  <div className="flex items-start gap-2 text-[#66717E]">
                    <MapPin className="w-3.5 h-3.5 text-[#F47732] mt-0.5 shrink-0" />
                    <span>
                      <strong className="text-[#202630]">Last Location:</strong>{' '}
                      {selectedTracking.lastReportedLocation}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[#66717E]">
                    <Clock className="w-3.5 h-3.5 text-[#66717E] shrink-0" />
                    <span>
                      <strong className="text-[#202630]">ETA:</strong>{' '}
                      {formatDateTime(selectedShipment.expectedDelivery)}
                      {selectedTracking.etaDeltaMinutes > 0 && (
                        <span className="ml-1.5 font-mono text-[#F47732]">
                          (+{Math.round(selectedTracking.etaDeltaMinutes / 60)}h
                          delay)
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E4E8EC] flex items-center justify-between text-[11px] font-mono text-[#66717E]">
                  <span>
                    Updated {formatDateTime(selectedTracking.lastUpdated)}
                  </span>
                  <MagneticButton
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      navigate(`/shipments/${selectedShipment.id}`)
                    }
                  >
                    Full Details <ArrowUpRight className="w-3 h-3" />
                  </MagneticButton>
                </div>
              </div>
            )}

            <div className="surface-card rounded-2xl p-4 flex-1 flex flex-col min-h-[240px]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-[#66717E]">
                  Tracked Shipments ({filteredShipments.length})
                </h3>
              </div>

              <div className="space-y-2 overflow-y-auto max-h-[260px] pr-1">
                {filteredShipments.map((s) => {
                  const isSel = s.id === selectedShipment?.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={cn(
                        'w-full text-left p-3 rounded-xl border transition-all cursor-pointer',
                        isSel
                          ? 'bg-[#F47732]/8 border-[#F47732]'
                          : 'bg-[#F3F5F7] border-[#E4E8EC] hover:bg-white'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#202630]">
                          {s.id}
                        </span>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="text-xs font-medium text-[#202630] mt-1 truncate">
                        {s.product}
                      </p>
                      <p className="text-[11px] text-[#66717E] truncate">
                        {s.destination}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
