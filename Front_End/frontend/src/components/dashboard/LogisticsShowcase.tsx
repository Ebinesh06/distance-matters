import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import warehouseIsometricImg from '@/assets/warehouse-isometric.jpg'
import warehouseOpsImg from '@/assets/warehouse-operations.jpg'
import orderDispatchImg from '@/assets/order-dispatch.webp'
import transportationImg from '@/assets/transportation-network.jpg'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { cn } from '@/lib/utils'

interface JourneyStage {
  step: string
  shortLabel: string
  title: string
  subtitle: string
  detail: string
  metric: string
  route: string
  image: string
  imageAlt: string
  imageClass: string
  caption: string
  isDiagram?: boolean
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    step: '01',
    shortLabel: 'Registration',
    title: 'Supplier Registration',
    subtitle: 'Facility onboarding & regional compliance verification',
    detail:
      'Every supplier hub is registered with SLA benchmarks, cold-chain or dry-storage certifications, and direct dock telemetry before joining the Distance Matters network.',
    metric: '5 Verified Hubs',
    route: '/suppliers',
    image: warehouseIsometricImg,
    imageAlt: 'Regional supplier warehouse facility complex',
    imageClass: 'object-cover object-[22%_42%] scale-[1.22]',
    caption: 'Regional supplier facility & intake bays',
  },
  {
    step: '02',
    shortLabel: 'Inventory',
    title: 'Warehouse Inventory',
    subtitle: 'High-bay racking, pallet indexing & climate zoning',
    detail:
      'Inbound pallets are barcoded, moisture-checked, and slotted into ambient, dry, or chilled high-bay aisles for rapid pick-and-pack fulfillment.',
    metric: '99.2% SKU Accuracy',
    route: '/operations',
    image: warehouseOpsImg,
    imageAlt: 'Warehouse interior with high-bay racking and forklift operations',
    imageClass: 'object-cover object-[68%_45%]',
    caption: 'High-bay pallet racking & forklift staging',
  },
  {
    step: '03',
    shortLabel: 'Processing',
    title: 'Order Processing',
    subtitle: 'Automated conveyor sorting & digital manifest lock',
    detail:
      'Store replenishment orders are picked, scanned along automated roller conveyors, and verified against live dispatch boards before carrier assignment.',
    metric: '100% Manifested',
    route: '/shipments',
    image: orderDispatchImg,
    imageAlt: 'Operator scanning packages on conveyor in dispatch area',
    imageClass: 'object-cover object-[38%_45%] scale-[1.18]',
    caption: 'Conveyor barcode verification & order queue',
  },
  {
    step: '04',
    shortLabel: 'Dispatch',
    title: 'Dispatch',
    subtitle: 'Expedited bay staging & sealed carrier handoff',
    detail:
      'Palletized cartons move from staging lanes directly into waiting delivery vans with digital seal verification and departure timestamps.',
    metric: '18m Avg Dock Turn',
    route: '/shipments',
    image: orderDispatchImg,
    imageAlt: 'Pallet jack loading expedited orders into delivery van at dispatch bay',
    imageClass: 'object-cover object-[88%_52%] scale-[1.18]',
    caption: 'Expedited bay loading & carrier handoff',
  },
  {
    step: '05',
    shortLabel: 'Transport',
    title: 'Transportation',
    subtitle: 'Multi-modal highway, rail & port corridor movement',
    detail:
      'Line-haul freight traverses regional highway corridors, rail links, and coastal hubs with continuous ETA recalculation and weather-risk monitoring.',
    metric: 'Multi-Modal Flow',
    route: '/tracking',
    image: transportationImg,
    imageAlt: 'Highway semi-truck, freight train, cargo ship and air corridor at sunset',
    imageClass: 'object-cover object-[28%_68%] scale-[1.18]',
    caption: 'Long-haul highway & multi-modal corridor',
  },
  {
    step: '06',
    shortLabel: 'Tracking',
    title: 'Shipment Tracking',
    subtitle: 'Control-tower telemetry & real-time corridor visibility',
    detail:
      'Live telemetry nodes relay GPS coordinates, temperature alerts, and corridor exceptions straight to the Distance Matters command tower.',
    metric: 'Sub-Second Sync',
    route: '/tracking',
    image: transportationImg,
    imageAlt: 'Logistics control tower with real-time global tracking overlay',
    imageClass: 'object-cover object-[88%_25%] scale-[1.42]',
    caption: 'Control-tower telemetry & route exception watch',
  },
  {
    step: '07',
    shortLabel: 'Delivery',
    title: 'Delivery',
    subtitle: 'Last-mile urban routing & neighbourhood drop-off',
    detail:
      'Consolidated regional loads transfer to agile last-mile cargo vans engineered for predictable neighbourhood kirana delivery windows.',
    metric: '94% On-Time SLA',
    route: '/tracking',
    image: warehouseIsometricImg,
    imageAlt: 'Last-mile electric delivery vans navigating urban logistics perimeter',
    imageClass: 'object-cover object-[66%_72%] scale-[1.35]',
    caption: 'Last-mile urban fleet & micro-fulfillment',
  },
  {
    step: '08',
    shortLabel: 'Verification',
    title: 'Delivery Verification',
    subtitle: 'Handheld scan confirmation & immutable Proof of Delivery',
    detail:
      'Receiving teams scan delivered cartons at the storefront, anchoring timestamped Proof of Delivery on the audit ledger to close the chain of custody.',
    metric: 'POD Anchored',
    route: '/blockchain',
    image: warehouseOpsImg,
    imageAlt: 'Logistics operator scanning carton with handheld verifier',
    imageClass: 'object-cover object-[14%_68%] scale-[1.24]',
    caption: 'Handheld receipt scan & digital POD closure',
  },
]

export function LogisticsShowcase() {
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()
  const desktopContainerRef = useRef<HTMLDivElement>(null)
  const mobileContainerRef = useRef<HTMLDivElement>(null)

  const [activeIndex, setActiveIndex] = useState(0)
  const [manualLock, setManualLock] = useState(false)

  // Desktop scroll-driven progression across sticky container
  const { scrollYProgress: desktopProgress } = useScroll({
    target: desktopContainerRef,
    offset: ['start start', 'end end'],
  })

  const routeProgress = activeIndex / (JOURNEY_STAGES.length - 1)
  const imageParallaxY = useTransform(desktopProgress, [0, 1], [14, -14])

  useMotionValueEvent(desktopProgress, 'change', (latest) => {
    if (shouldReduceMotion || manualLock) return
    const idx = Math.min(
      JOURNEY_STAGES.length - 1,
      Math.max(0, Math.floor(latest * JOURNEY_STAGES.length * 0.999))
    )
    if (idx !== activeIndex) {
      setActiveIndex(idx)
    }
  })

  // Mobile vertical timeline line progress
  const { scrollYProgress: mobileProgress } = useScroll({
    target: mobileContainerRef,
    offset: ['start 0.7', 'end 0.85'],
  })
  const mobileLineScaleY = useTransform(mobileProgress, [0, 1], [0, 1])

  const activeStage = JOURNEY_STAGES[activeIndex]

  const selectStage = (idx: number) => {
    setManualLock(true)
    setActiveIndex(idx)
    setTimeout(() => setManualLock(false), 900)
  }

  return (
    <section
      id="journey"
      className="w-full bg-white border-y border-[#E4E8EC] relative"
    >
      {/* DESKTOP: Full-Width Sticky Horizontal Scroll-Linked Journey */}
      <div
        ref={desktopContainerRef}
        className={cn(
          'hidden lg:block relative w-full',
          shouldReduceMotion ? 'h-auto' : 'h-[260vh]'
        )}
      >
        <div
          className={cn(
            'w-full flex flex-col justify-between px-8 xl:px-14 py-10 bg-white',
            shouldReduceMotion
              ? 'min-h-[82svh]'
              : 'sticky top-0 min-h-[100svh] pt-24 pb-10'
          )}
        >
          <div className="max-w-[1380px] w-full mx-auto flex-1 flex flex-col justify-between gap-6">
            {/* Top Header + Counter */}
            <div className="flex items-end justify-between gap-6">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#F47732] font-semibold">
                  END-TO-END JOURNEY
                </span>
                <h2 className="text-2xl xl:text-3xl font-semibold tracking-tight text-[#202630] mt-1">
                  Every Kilometre, Sequenced
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-[#66717E]">
                  STAGE{' '}
                  <strong className="text-[#202630]">
                    {activeStage.step}
                  </strong>{' '}
                  / 0{JOURNEY_STAGES.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous journey stage"
                    disabled={activeIndex === 0}
                    onClick={() => selectStage(Math.max(0, activeIndex - 1))}
                    className="w-8 h-8 rounded-full border border-[#E4E8EC] flex items-center justify-center text-[#202630] hover:border-[#F47732] hover:text-[#F47732] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next journey stage"
                    disabled={activeIndex === JOURNEY_STAGES.length - 1}
                    onClick={() =>
                      selectStage(
                        Math.min(JOURNEY_STAGES.length - 1, activeIndex + 1)
                      )
                    }
                    className="w-8 h-8 rounded-full border border-[#E4E8EC] flex items-center justify-center text-[#202630] hover:border-[#F47732] hover:text-[#F47732] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Horizontal Connecting Route Line & 8 Stage Nodes */}
            <div className="relative py-3">
              {/* Base Track */}
              <div className="absolute left-6 right-6 top-[27px] h-[2px] bg-[#E4E8EC]" />
              {/* Scroll-Animated Orange Route Line */}
              <motion.div
                className="absolute left-6 right-6 top-[27px] h-[2px] bg-[#F47732] origin-left"
                animate={{ scaleX: Math.max(0.03, routeProgress) }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 260, damping: 30 }
                }
              />

              <div className="relative z-10 grid grid-cols-8 gap-2">
                {JOURNEY_STAGES.map((stage, idx) => {
                  const isActive = idx === activeIndex
                  const isCompleted = idx < activeIndex

                  return (
                    <button
                      key={stage.step}
                      type="button"
                      onClick={() => selectStage(idx)}
                      className="group flex flex-col items-center text-center cursor-pointer focus:outline-none"
                    >
                      <div
                        className={cn(
                          'w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-mono font-semibold border-2 transition-all duration-300',
                          isActive
                            ? 'bg-[#F47732] border-[#F47732] text-white scale-110 shadow-[0_6px_16px_-4px_rgba(244,119,50,0.55)]'
                            : isCompleted
                              ? 'bg-[#202630] border-[#202630] text-white'
                              : 'bg-white border-[#E4E8EC] text-[#66717E] group-hover:border-[#F47732] group-hover:text-[#202630]'
                        )}
                      >
                        {stage.step}
                      </div>
                      <span
                        className={cn(
                          'mt-2 text-[11px] font-medium transition-colors truncate max-w-full',
                          isActive
                            ? 'text-[#202630] font-semibold'
                            : 'text-[#66717E] group-hover:text-[#202630]'
                        )}
                      >
                        {stage.shortLabel}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Active Stage Split Showcase */}
            <div className="grid grid-cols-12 gap-10 items-center flex-1 min-h-[380px]">
              {/* Left: Stage Content */}
              <div className="col-span-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStage.step}
                    initial={
                      shouldReduceMotion ? false : { opacity: 0, y: 14 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[#F3F5F7] border border-[#E4E8EC] text-xs font-mono">
                      <span className="font-semibold text-[#F47732]">
                        STAGE {activeStage.step}
                      </span>
                      <span className="text-[#AAB7C5]">/</span>
                      <span className="text-[#202630]">{activeStage.metric}</span>
                    </div>

                    <h3 className="text-3xl xl:text-4xl font-semibold tracking-tight text-[#202630]">
                      {activeStage.title}
                    </h3>

                    <p className="text-base font-medium text-[#202630]">
                      {activeStage.subtitle}
                    </p>

                    <p className="text-sm text-[#66717E] leading-relaxed max-w-lg">
                      {activeStage.detail}
                    </p>

                    <div className="pt-2 flex items-center gap-3">
                      <MagneticButton
                        variant="primary"
                        size="md"
                        onClick={() => navigate(activeStage.route)}
                        className="rounded-full"
                      >
                        <span>Explore {activeStage.shortLabel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </MagneticButton>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right: Distinct Stage Visual (Borderless Architectural Frame + Parallax) */}
              <div className="col-span-7">
                <div className="relative w-full aspect-[16/10] max-h-[460px] rounded-2xl overflow-hidden bg-[#F3F5F7]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeStage.step}
                      initial={
                        shouldReduceMotion
                          ? false
                          : { opacity: 0, scale: 1.03 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        shouldReduceMotion
                          ? undefined
                          : { opacity: 0, scale: 0.98 }
                      }
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      style={
                        shouldReduceMotion || activeStage.isDiagram
                          ? undefined
                          : { y: imageParallaxY }
                      }
                      className="absolute inset-0 w-full h-full"
                    >
                      <img
                        src={activeStage.image}
                        alt={activeStage.imageAlt}
                        loading="lazy"
                        className={cn('w-full h-full', activeStage.imageClass)}
                      />
                    </motion.div>
                  </AnimatePresence>

                  {/* Clean Bottom Caption Gradient */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#202630]/70 via-[#202630]/20 to-transparent flex items-end justify-between">
                    <span className="text-xs font-medium text-white">
                      {activeStage.caption}
                    </span>
                    <span className="text-[10px] font-mono text-white/80">
                      {activeStage.step} / 0{JOURNEY_STAGES.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE & TABLET: Vertical Animated Timeline */}
      <div
        ref={mobileContainerRef}
        className="lg:hidden px-4 sm:px-6 py-12 max-w-3xl mx-auto"
      >
        <div className="mb-8">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#F47732] font-semibold">
            END-TO-END JOURNEY
          </span>
          <h2 className="text-2xl font-semibold tracking-tight text-[#202630] mt-1">
            Every Kilometre, Sequenced
          </h2>
          <p className="text-xs sm:text-sm text-[#66717E] mt-1">
            8 connected stages from supplier facility onboarding to verified storefront delivery.
          </p>
        </div>

        <div className="relative pl-8 space-y-10">
          {/* Vertical Track */}
          <div className="absolute left-[11px] top-2 bottom-2 w-[2px] bg-[#E4E8EC]" />
          {/* Animated Vertical Progress Line */}
          <motion.div
            className="absolute left-[11px] top-2 bottom-2 w-[2px] bg-[#F47732] origin-top"
            style={
              shouldReduceMotion ? undefined : { scaleY: mobileLineScaleY }
            }
          />

          {JOURNEY_STAGES.map((stage) => (
            <motion.article
              key={stage.step}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="relative"
            >
              {/* Timeline Node */}
              <div className="absolute -left-8 top-1 w-6 h-6 rounded-full bg-[#202630] text-white text-[10px] font-mono font-semibold flex items-center justify-center ring-4 ring-white">
                {stage.step}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#F47732] font-semibold">
                    STAGE {stage.step} • {stage.metric}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-[#202630]">
                  {stage.title}
                </h3>
                <p className="text-xs font-medium text-[#202630]">
                  {stage.subtitle}
                </p>

                <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-[#F3F5F7]">
                  <img
                    src={stage.image}
                    alt={stage.imageAlt}
                    loading="lazy"
                    className={cn('w-full h-full', stage.imageClass)}
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-[#202630]/65 to-transparent">
                    <span className="text-[11px] text-white">
                      {stage.caption}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#66717E] leading-relaxed">
                  {stage.detail}
                </p>

                <MagneticButton
                  variant="secondary"
                  size="xs"
                  onClick={() => navigate(stage.route)}
                  className="rounded-full"
                >
                  <span>Explore {stage.shortLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </MagneticButton>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}
