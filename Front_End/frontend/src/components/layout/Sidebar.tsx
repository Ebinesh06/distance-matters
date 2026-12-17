import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  Activity,
  Blocks,
  Boxes,
  LayoutDashboard,
  MapPin,
  Package,
  Settings,
  Sparkles,
  Truck,
  X,
} from 'lucide-react'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { MagneticNavItem } from '@/components/ui/MagneticNavItem'
import { cn } from '@/lib/utils'

export const SIDEBAR_NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/operations', label: 'Operations', icon: Activity },
  { to: '/tracking', label: 'Live Tracking', icon: MapPin },
  { to: '/shipments', label: 'Shipments', icon: Package },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/ai', label: 'AI Intelligence', icon: Sparkles },
  { to: '/blockchain', label: 'Blockchain Verification', icon: Blocks },
  { to: '/settings', label: 'Settings', icon: Settings },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const location = useLocation()
  const shouldReduceMotion = useReducedMotion()
  const [hoverOpen, setHoverOpen] = useState(false)

  const isVisible = open || hoverOpen

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isVisible) {
        setHoverOpen(false)
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isVisible, onClose])

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <div className="fixed inset-0 z-50 flex pointer-events-none">
            {/* Click backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setHoverOpen(false)
                onClose()
              }}
              className="fixed inset-0 bg-[#202630]/20 backdrop-blur-[2px] pointer-events-auto"
            />

            {/* Floating Slide-In Sidebar */}
            <motion.aside
              initial={shouldReduceMotion ? { opacity: 0 } : { x: -272, opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: -272, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onMouseLeave={() => setHoverOpen(false)}
              className="relative z-10 w-64 max-w-[85vw] h-full bg-white/95 backdrop-blur-xl border-r border-[#E4E8EC] shadow-2xl flex flex-col pointer-events-auto select-none"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-[#E4E8EC]">
                <NavLink
                  to="/"
                  onClick={() => {
                    setHoverOpen(false)
                    onClose()
                  }}
                  className="focus:outline-none"
                >
                  <BrandLogo />
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setHoverOpen(false)
                    onClose()
                  }}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-[#66717E] hover:text-[#202630] hover:bg-[#F3F5F7] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-3 py-5 flex-1 overflow-y-auto space-y-1">
                <p className="px-3 mb-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#66717E]">
                  Command &amp; Logistics
                </p>
                {SIDEBAR_NAV_ITEMS.map((item) => {
                  const Icon = item.icon
                  const isActive = item.exact
                    ? location.pathname === item.to
                    : location.pathname.startsWith(item.to)

                  return (
                    <MagneticNavItem
                      key={item.to}
                      to={item.to}
                      isActive={isActive}
                      onClick={() => {
                        setHoverOpen(false)
                        onClose()
                      }}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="hidden-sidebar-active-pill"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[#202630]"
                        />
                      )}
                      <Icon
                        className={cn(
                          'relative z-10 w-4 h-4 transition-colors',
                          isActive
                            ? 'text-[#F47732]'
                            : 'text-[#66717E] group-hover:text-[#202630]'
                        )}
                      />
                      <span className="relative z-10 truncate">{item.label}</span>
                    </MagneticNavItem>
                  )
                })}
              </div>

              <div className="p-4 border-t border-[#E4E8EC]">
                <div className="rounded-xl p-3 bg-[#F3F5F7] border border-[#E4E8EC]">
                  <p className="text-xs font-medium text-[#202630]">
                    KiranaMate Core
                  </p>
                  <p className="mt-1 text-[11px] text-[#66717E] leading-relaxed">
                    Hover left edge or press menu anytime to switch modules.
                  </p>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
