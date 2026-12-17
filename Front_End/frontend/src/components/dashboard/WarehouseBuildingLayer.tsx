import { motion, useReducedMotion } from 'motion/react'
import type { Supplier } from '@/types'

export interface BuildingHotspot {
  supplierId: string
  label: string
  /** Polygon points in 1152x864 SVG coordinate space matching warehouse-isometric.jpg */
  points: string
  /** Label / beacon anchor in 1152x864 SVG coordinate space */
  anchor: { x: number; y: number }
  /** Percentage position for floating hover card */
  tooltipPos: { left: string; top: string }
}

export const BUILDING_HOTSPOTS: BuildingHotspot[] = [
  {
    supplierId: 'SUP001',
    label: 'West Solar & Dock Hub',
    points: '198,392 338,298 408,322 536,386 536,452 414,536 212,444',
    anchor: { x: 368, y: 395 },
    tooltipPos: { left: '28%', top: '34%' },
  },
  {
    supplierId: 'SUP002',
    label: 'North Central Hub',
    points: '456,266 582,206 702,270 702,344 582,408 456,342',
    anchor: { x: 582, y: 292 },
    tooltipPos: { left: '50%', top: '20%' },
  },
  {
    supplierId: 'SUP003',
    label: 'South Dispatch Terminal',
    points: '486,492 578,438 684,496 684,566 596,616 486,558',
    anchor: { x: 585, y: 515 },
    tooltipPos: { left: '50%', top: '56%' },
  },
  {
    supplierId: 'SUP004',
    label: 'East High-Bay Wing A',
    points: '614,448 722,388 838,450 838,522 728,582 614,518',
    anchor: { x: 726, y: 472 },
    tooltipPos: { left: '64%', top: '46%' },
  },
  {
    supplierId: 'SUP005',
    label: 'Northeast High-Bay Wing B',
    points: '704,386 814,326 940,392 940,466 832,524 704,454',
    anchor: { x: 822, y: 412 },
    tooltipPos: { left: '72%', top: '35%' },
  },
]

interface WarehouseBuildingLayerProps {
  suppliers: Supplier[]
  activeSupplierId: string | null
  lockedSupplierId: string | null
  onHoverSupplier: (id: string | null) => void
  onSelectSupplier: (id: string) => void
}

export function WarehouseBuildingLayer({
  suppliers,
  activeSupplierId,
  lockedSupplierId,
  onHoverSupplier,
  onSelectSupplier,
}: WarehouseBuildingLayerProps) {
  const shouldReduceMotion = useReducedMotion()
  const highlightedId = lockedSupplierId ?? activeSupplierId
  const highlightedHotspot = BUILDING_HOTSPOTS.find(
    (h) => h.supplierId === highlightedId
  )

  return (
    <svg
      viewBox="0 0 1152 864"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full z-10 select-none"
      role="img"
      aria-label="Interactive supplier warehouse buildings"
    >
      <defs>
        <mask id="warehouse-focus-mask">
          <rect x="0" y="0" width="1152" height="864" fill="white" />
          {highlightedHotspot && (
            <polygon points={highlightedHotspot.points} fill="black" />
          )}
        </mask>

        <filter id="building-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect
        x="0"
        y="0"
        width="1152"
        height="864"
        fill="#202630"
        mask="url(#warehouse-focus-mask)"
        className="pointer-events-none transition-opacity duration-300"
        style={{ opacity: highlightedHotspot ? 0.24 : 0 }}
      />

      {BUILDING_HOTSPOTS.map((spot) => {
        const supplier = suppliers.find((s) => s.id === spot.supplierId)
        const isActive = highlightedId === spot.supplierId
        const isLocked = lockedSupplierId === spot.supplierId
        const isDimmed = Boolean(highlightedId && !isActive)

        return (
          <g
            key={spot.supplierId}
            tabIndex={0}
            role="button"
            aria-label={
              supplier
                ? `${supplier.name} (${supplier.id})`
                : spot.label
            }
            onMouseEnter={() => onHoverSupplier(spot.supplierId)}
            onMouseLeave={() => onHoverSupplier(null)}
            onFocus={() => onHoverSupplier(spot.supplierId)}
            onBlur={() => onHoverSupplier(null)}
            onClick={(e) => {
              e.stopPropagation()
              onSelectSupplier(spot.supplierId)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectSupplier(spot.supplierId)
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <polygon
              points={spot.points}
              fill={isActive ? 'rgba(244, 119, 50, 0.22)' : 'rgba(244, 119, 50, 0)'}
              stroke={isActive ? '#F47732' : 'rgba(32, 38, 48, 0)'}
              strokeWidth={isLocked ? 3.5 : isActive ? 2.5 : 0}
              strokeLinejoin="round"
              filter={isActive ? 'url(#building-glow)' : undefined}
              className="transition-all duration-300"
            />

            <g
              transform={`translate(${spot.anchor.x}, ${spot.anchor.y})`}
              className="transition-opacity duration-300"
              style={{ opacity: isDimmed ? 0.35 : 1 }}
            >
              {!shouldReduceMotion && (
                <motion.circle
                  r={isActive ? 16 : 11}
                  fill="none"
                  stroke="#F47732"
                  strokeWidth="1.5"
                  initial={{ scale: 0.85, opacity: 0.7 }}
                  animate={{ scale: [0.85, 1.45, 0.85], opacity: [0.75, 0, 0.75] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}

              <circle
                r={isActive ? 9 : 6.5}
                fill={isActive ? '#F47732' : '#FFFFFF'}
                stroke={isActive ? '#FFFFFF' : '#202630'}
                strokeWidth="2"
                className="transition-all duration-200"
              />

              <g transform="translate(0, -20)">
                <rect
                  x="-32"
                  y="-12"
                  width="64"
                  height="20"
                  rx="10"
                  fill={isActive ? '#202630' : 'rgba(255,255,255,0.92)'}
                  stroke={isActive ? '#F47732' : '#E4E8EC'}
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="1.5"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                  fill={isActive ? '#FFFFFF' : '#202630'}
                >
                  {spot.supplierId}
                </text>
              </g>
            </g>
          </g>
        )
      })}
    </svg>
  )
}
