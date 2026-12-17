import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react'
import warehouseImg from '@/assets/warehouse-isometric.jpg'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { SpotlightCard } from '@/components/ui/SpotlightCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import {
  BUILDING_HOTSPOTS,
  WarehouseBuildingLayer,
} from '@/components/dashboard/WarehouseBuildingLayer'
import { cn } from '@/lib/utils'
import type { BackendDashboardStats, Shipment, Supplier } from '@/types'

interface IsometricWarehouseHeroProps {
  shipments: Shipment[]
  suppliers: Supplier[]
  dashboardStats?: BackendDashboardStats
  backendConnected?: boolean
}

export function IsometricWarehouseHero({
  shipments,
  suppliers,
  dashboardStats,
  backendConnected = false,
}: IsometricWarehouseHeroProps) {
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()
  const heroRef = useRef<HTMLElement>(null)

  const [hoveredSupplierId, setHoveredSupplierId] = useState<string | null>(null)
  const [lockedSupplierId, setLockedSupplierId] = useState<string | null>(null)
  const [trackedIndex, setTrackedIndex] = useState(0)

  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const smoothX = useSpring(mouseX, { stiffness: 85, damping: 24 })
  const smoothY = useSpring(mouseY, { stiffness: 85, damping: 24 })
  const imgX = useTransform(smoothX, [-0.5, 0.5], [14, -14])
  const imgY = useTransform(smoothY, [-0.5, 0.5], [10, -10])

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const scrollScale = useTransform(scrollYProgress, [0, 1], [1.05, 1.14])
  const scrollY = useTransform(scrollYProgress, [0, 1], [0, 48])

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (shouldReduceMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5)
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5)
  }

  const totalShipments = dashboardStats?.total_shipments ?? shipments.length
  const activeShipmentsCount =
    dashboardStats?.active_shipments ??
    shipments.filter((s) =>
      ['CREATED', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELAYED'].includes(
        s.status
      )
    ).length
  const inTransitCount =
    dashboardStats?.in_transit_count ??
    shipments.filter((s) => s.status === 'IN_TRANSIT').length
  const delayedCount =
    dashboardStats?.delayed_count ??
    shipments.filter((s) => s.status === 'DELAYED').length
  const onTimeRate = Math.round(dashboardStats?.on_time_rate ?? 0)
  const inTransitPct =
    totalShipments > 0 ? Math.round((inTransitCount / totalShipments) * 100) : 0

  const activeShipmentsList = shipments.filter((s) =>
    ['CREATED', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELAYED'].includes(
      s.status
    )
  )
  const featuredList =
    activeShipmentsList.length > 0 ? activeShipmentsList : shipments
  const currentTracked =
    featuredList[trackedIndex % Math.max(featuredList.length, 1)]

  const hoveredSupplier = hoveredSupplierId
    ? suppliers.find((s) => s.id === hoveredSupplierId) ?? null
    : null
  const hoveredHotspot = hoveredSupplierId
    ? BUILDING_HOTSPOTS.find((h) => h.supplierId === hoveredSupplierId) ?? null
    : null

  const lockedSupplier = lockedSupplierId
    ? suppliers.find((s) => s.id === lockedSupplierId) ?? null
    : null
  const lockedHotspot = lockedSupplierId
    ? BUILDING_HOTSPOTS.find((h) => h.supplierId === lockedSupplierId) ?? null
    : null

  const lockedSupplierShipments = lockedSupplier
    ? shipments.filter((s) => s.supplierId === lockedSupplier.id || s.supplierName === lockedSupplier.name)
    : []

  const hubPillSuppliers = BUILDING_HOTSPOTS.map((spot) => {
    const matched = suppliers.find((s) => s.id === spot.supplierId)
    return {
      id: spot.supplierId,
      name: matched?.name ?? spot.label,
    }
  })

  return (
    <section
      ref={heroRef}
      onMouseMove={handleMouseMove}
      onClick={() => {
        if (lockedSupplierId) setLockedSupplierId(null)
      }}
      className="relative w-full min-h-[100svh] overflow-hidden bg-[#F3F5F7] flex flex-col justify-between pt-20 sm:pt-24 pb-5 sm:pb-7 px-4 sm:px-6 lg:px-8"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0.35, scale: 1.02 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 overflow-hidden"
      >
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : {
                  x: imgX,
                  y: imgY,
                  scale: scrollScale,
                  translateY: scrollY,
                }
          }
          className="relative w-full h-full"
        >
          <img
            src={warehouseImg}
            alt="Interactive isometric supplier logistics warehouse complex"
            className="w-full h-full object-cover object-center select-none pointer-events-none"
          />

          <WarehouseBuildingLayer
            suppliers={suppliers}
            activeSupplierId={hoveredSupplierId}
            lockedSupplierId={lockedSupplierId}
            onHoverSupplier={setHoveredSupplierId}
            onSelectSupplier={(id) =>
              setLockedSupplierId((prev) => (prev === id ? null : id))
            }
          />
        </motion.div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(243,245,247,0.52) 0%, rgba(243,245,247,0.02) 22%, rgba(243,245,247,0.02) 72%, rgba(243,245,247,0.78) 100%)',
          }}
        />
      </motion.div>

      {/* Hover Floating Supplier Information Panel */}
      <AnimatePresence>
        {hoveredSupplier && hoveredHotspot && !lockedSupplier && (
          <motion.div
            key={hoveredSupplier.id}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            style={{
              left: hoveredHotspot.tooltipPos.left,
              top: hoveredHotspot.tooltipPos.top,
            }}
            className="hidden md:block pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full w-80 rounded-2xl bg-white/95 backdrop-blur-xl border border-[#E4E8EC] shadow-[0_20px_48px_-12px_rgba(32,38,48,0.22)] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono font-semibold text-[#F47732]">
                    {hoveredSupplier.id}
                  </span>
                  <span className="text-[10px] font-mono text-[#66717E]">
                    • {hoveredHotspot.label}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#202630] mt-0.5">
                  {hoveredSupplier.name}
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium shrink-0 bg-[#202630] text-white">
                {hoveredSupplier.totalShipments} LOADS
              </span>
            </div>

            {hoveredSupplier.origins.length > 0 && (
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#66717E]">
                <MapPin className="w-3 h-3 text-[#F47732] shrink-0" />
                <span className="truncate">{hoveredSupplier.origins[0]}</span>
              </div>
            )}

            {hoveredSupplier.productsSupplied.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1">
                {hoveredSupplier.productsSupplied.slice(0, 2).map((prod) => (
                  <span
                    key={prod}
                    className="px-2 py-0.5 rounded-md bg-[#F3F5F7] border border-[#E4E8EC] text-[10px] text-[#202630] truncate max-w-[260px]"
                  >
                    {prod}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-[#E4E8EC] grid grid-cols-3 gap-2 text-center">
              <div>
                <span className="text-[10px] text-[#66717E] block">Active</span>
                <span className="text-xs font-mono font-semibold text-[#202630]">
                  {hoveredSupplier.activeShipments}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#66717E] block">On-Time</span>
                <span className="text-xs font-mono font-semibold text-[#F47732]">
                  {hoveredSupplier.onTimeDeliveryRate !== null
                    ? `${hoveredSupplier.onTimeDeliveryRate}%`
                    : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#66717E] block">Score</span>
                <span className="text-xs font-mono font-semibold text-[#202630]">
                  {hoveredSupplier.reliabilityScore !== null
                    ? `${hoveredSupplier.reliabilityScore}/100`
                    : 'N/A'}
                </span>
              </div>
            </div>

            <p className="mt-2 text-[10px] font-mono text-[#66717E] flex items-center justify-between">
              <span>Click building to inspect</span>
              <span>LIVE DB</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Locked / Selected Detailed Supplier Panel */}
      <AnimatePresence>
        {lockedSupplier && (
          <motion.aside
            key={lockedSupplier.id}
            initial={{ opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative md:absolute md:right-6 lg:right-8 md:top-24 z-30 w-full md:w-[370px] rounded-2xl bg-white/95 backdrop-blur-xl border border-[#E4E8EC] shadow-[0_24px_56px_-14px_rgba(32,38,48,0.24)] p-5 space-y-4 max-h-[72vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#F47732]/12 text-[#F47732] text-[10px] font-mono font-semibold">
                    {lockedSupplier.id}
                  </span>
                  <span className="text-[10px] font-mono text-[#66717E]">
                    VERIFIED DB
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#202630] mt-1.5">
                  {lockedSupplier.name}
                </h3>
                <p className="text-xs text-[#66717E] flex items-center gap-1.5 mt-0.5">
                  <Building2 className="w-3.5 h-3.5 text-[#F47732]" />
                  {lockedHotspot?.label}
                  {lockedSupplier.origins[0] ? ` • ${lockedSupplier.origins[0]}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLockedSupplierId(null)}
                aria-label="Close supplier panel"
                className="p-1.5 rounded-lg text-[#66717E] hover:text-[#202630] hover:bg-[#F3F5F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#F3F5F7] border border-[#E4E8EC] p-2.5">
                <span className="text-[10px] text-[#66717E] block">On-Time</span>
                <span className="text-sm font-mono font-semibold text-[#F47732]">
                  {lockedSupplier.onTimeDeliveryRate !== null
                    ? `${lockedSupplier.onTimeDeliveryRate}%`
                    : 'N/A'}
                </span>
              </div>
              <div className="rounded-xl bg-[#F3F5F7] border border-[#E4E8EC] p-2.5">
                <span className="text-[10px] text-[#66717E] block">Active Loads</span>
                <span className="text-sm font-mono font-semibold text-[#202630]">
                  {lockedSupplier.activeShipments}
                </span>
              </div>
              <div className="rounded-xl bg-[#F3F5F7] border border-[#E4E8EC] p-2.5">
                <span className="text-[10px] text-[#66717E] block">Avg Delay</span>
                <span className="text-sm font-mono font-semibold text-[#202630]">
                  {lockedSupplier.averageDelayDays !== null
                    ? `${lockedSupplier.averageDelayDays}d`
                    : 'N/A'}
                </span>
              </div>
            </div>

            {lockedSupplier.productsSupplied.length > 0 && (
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#66717E] mb-1.5">
                  Products Supplied
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {lockedSupplier.productsSupplied.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F3F5F7] border border-[#E4E8EC] text-[11px] text-[#202630]"
                    >
                      <Package className="w-3 h-3 text-[#F47732]" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#66717E]">
                  Supplier Shipments ({lockedSupplierShipments.length})
                </p>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#202630]">
                  <ShieldCheck className="w-3 h-3 text-[#F47732]" />
                  {lockedSupplier.totalShipments} TOTAL
                </span>
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {lockedSupplierShipments.length === 0 ? (
                  <p className="text-xs text-[#66717E]">
                    No shipments assigned to this facility.
                  </p>
                ) : (
                  lockedSupplierShipments.slice(0, 3).map((sh) => (
                    <Link
                      key={sh.id}
                      to={`/shipments/${sh.id}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F3F5F7] hover:bg-[#E4E8EC]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-mono font-semibold text-[#F47732]">
                          {sh.id}
                        </span>
                        <p className="text-[11px] text-[#202630] truncate">
                          {sh.product}
                        </p>
                      </div>
                      <StatusBadge status={sh.status} />
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row gap-2">
              <MagneticButton
                variant="primary"
                size="sm"
                onClick={() => navigate('/suppliers')}
                className="flex-1 rounded-xl"
              >
                <span>Explore Suppliers</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </MagneticButton>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() => setLockedSupplierId(null)}
                className="rounded-xl"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Overview</span>
              </MagneticButton>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* TOP MINIMAL SCENE HEADER & INTERACTION HINT */}
      <div className="relative z-20 flex flex-wrap items-start justify-between gap-3 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{
            opacity: hoveredSupplier && !lockedSupplier ? 0.15 : 1,
            y: 0,
          }}
          transition={{ duration: 0.25 }}
          className="pointer-events-auto surface-floating rounded-2xl px-4 py-3 max-w-md"
        >
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'w-2 h-2 rounded-full',
                backendConnected ? 'bg-[#F47732] animate-pulse' : 'bg-[#AAB7C5]'
              )}
            />
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#66717E]">
              {backendConnected
                ? 'INTERACTIVE LOGISTICS WORLD • LIVE API'
                : 'INTERACTIVE LOGISTICS WORLD • BACKEND OFFLINE'}
            </span>
          </div>
          <h1 className="text-base sm:text-lg font-semibold text-[#202630] mt-1 leading-snug">
            Hover or click any warehouse building to inspect live supplier operations.
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.45 }}
          className="pointer-events-auto hidden sm:flex items-center gap-1.5 surface-floating rounded-full px-2.5 py-1.5"
        >
          <span className="text-[10px] font-mono text-[#66717E] px-1.5">
            HUBS:
          </span>
          {hubPillSuppliers.map((sup) => {
            const isSelected = (lockedSupplierId ?? hoveredSupplierId) === sup.id
            return (
              <button
                key={sup.id}
                type="button"
                onMouseEnter={() => setHoveredSupplierId(sup.id)}
                onMouseLeave={() => setHoveredSupplierId(null)}
                onClick={(e) => {
                  e.stopPropagation()
                  setLockedSupplierId((prev) => (prev === sup.id ? null : sup.id))
                }}
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-mono font-medium transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[#F47732] text-white'
                    : 'text-[#202630] hover:bg-[#202630]/[0.06]'
                )}
              >
                {sup.id}
              </button>
            )
          })}
        </motion.div>
      </div>

      {/* BOTTOM FLOATING TELEMETRY STRIP */}
      <div className="relative z-20 mt-auto pt-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.45 }}
          className="pointer-events-auto"
        >
          <SpotlightCard
            onClick={() => navigate('/operations')}
            cursorLabel="OPEN"
            className="surface-floating rounded-2xl p-4 h-full cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#202630]">
                Command Overview
              </span>
              <span className="text-[10px] font-mono text-[#66717E]">
                {suppliers.length} SUPPLIERS
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="text-[10px] text-[#66717E] block">Volume</span>
                <span className="text-base font-semibold font-mono text-[#202630]">
                  <AnimatedNumber value={totalShipments} />
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#66717E] block">On-Time</span>
                <span className="text-base font-semibold font-mono text-[#F47732]">
                  <AnimatedNumber value={onTimeRate} suffix="%" />
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#66717E] block">Delayed</span>
                <span className="text-base font-semibold font-mono text-[#202630]">
                  {delayedCount}
                </span>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.45 }}
          className="pointer-events-auto"
        >
          <SpotlightCard
            onClick={() => navigate('/shipments')}
            cursorLabel="VIEW"
            className="surface-floating rounded-2xl p-4 h-full cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#202630]">
                  Active Shipments
                </p>
                <p className="text-[11px] text-[#66717E] mt-0.5">
                  {inTransitPct}% in transit • Live SQLite
                </p>
              </div>
              <div className="text-right">
                <span className="text-lg font-semibold font-mono text-[#202630]">
                  <AnimatedNumber value={activeShipmentsCount} />
                </span>
                <span className="block text-[10px] font-mono text-[#F47732]">
                  {inTransitCount} EN ROUTE
                </span>
              </div>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E4E8EC] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${inTransitPct}%` }}
                transition={{ delay: 0.4, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-[#F47732]"
              />
            </div>
          </SpotlightCard>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38, duration: 0.45 }}
          className="pointer-events-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="surface-floating rounded-2xl p-4 h-full flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <Truck className="w-3.5 h-3.5 text-[#F47732] shrink-0" />
                {currentTracked && (
                  <Link
                    to={`/shipments/${currentTracked.id}`}
                    className="font-mono text-xs font-semibold text-[#202630] hover:text-[#F47732] truncate"
                  >
                    {currentTracked.id}
                  </Link>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {currentTracked && <StatusBadge status={currentTracked.status} />}
                <button
                  type="button"
                  onClick={() => setTrackedIndex((i) => i + 1)}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F3F5F7] border border-[#E4E8EC] text-[#66717E] hover:text-[#202630] cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
            {currentTracked ? (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#66717E] truncate">
                  {currentTracked.origin.split(',')[0]}
                </span>
                <span className="text-[#F47732] font-mono">→</span>
                <span className="font-medium text-[#202630] truncate">
                  {currentTracked.destination.split(',')[0]}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-[#66717E]">No shipments recorded</p>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.44, duration: 0.45 }}
          className="pointer-events-auto flex items-stretch"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="surface-floating rounded-2xl p-4 w-full flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#66717E]">
                <CheckCircle2 className="w-3 h-3 text-[#F47732]" />
                <span>READY TO DISPATCH</span>
              </div>
              <p className="text-xs font-semibold text-[#202630] mt-0.5 truncate">
                Create verified shipment
              </p>
            </div>
            <MagneticButton
              variant="primary"
              size="sm"
              strength={0.25}
              onClick={() => navigate('/shipments?new=1')}
              className="rounded-xl shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Dispatch</span>
            </MagneticButton>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
