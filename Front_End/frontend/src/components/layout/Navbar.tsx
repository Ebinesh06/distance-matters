import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowUpRight,
  Bell,
  Menu,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react'
import { useAppState } from '@/hooks/useAppState'
import { useWebSocketStatus } from '@/hooks/useRealtimeSync'
import { useShipments } from '@/hooks/useShipments'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { MagneticButton } from '@/components/ui/MagneticButton'
import { cn, formatDateTime } from '@/lib/utils'

interface NavbarProps {
  onOpenSidebar: () => void
}

interface NavItemConfig {
  id: string
  label: string
  to: string
  exact?: boolean
  hash?: string
}

const TOP_NAV_LINKS: NavItemConfig[] = [
  { id: 'command', to: '/', label: 'Command', exact: true },
  { id: 'operations', to: '/operations', label: 'Operations' },
  { id: 'inventory', to: '/inventory', label: 'Inventory' },
  { id: 'tracking', to: '/tracking', label: 'Live Tracking' },
  { id: 'insights', to: '/ai', label: 'Insights' },
]

export function Navbar({ onOpenSidebar }: NavbarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()
  const wsState = useWebSocketStatus()
  const { data: shipments = [] } = useShipments()
  const {
    settings,
    notifications,
    unreadCount,
    markAllRead,
    markRead,
    globalSearch,
    setGlobalSearch,
  } = useAppState()

  const [scrolled, setScrolled] = useState(false)
  const [searchExpanded, setSearchExpanded] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  const searchRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchExpanded(true)
        setTimeout(() => searchInputRef.current?.focus(), 50)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        if (!globalSearch.trim()) {
          setSearchExpanded(false)
        }
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [globalSearch])

  const suggestions = useMemo(() => {
    const q = globalSearch.trim().toLowerCase()
    if (!q) return []
    return shipments
      .filter(
        (s) =>
          s.id.toLowerCase().includes(q) ||
          s.product.toLowerCase().includes(q) ||
          s.supplierName.toLowerCase().includes(q)
      )
      .slice(0, 5)
  }, [shipments, globalSearch])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (suggestions[0]) {
      navigate(`/shipments/${suggestions[0].id}`)
      setSearchExpanded(false)
    } else if (location.pathname !== '/shipments') {
      navigate('/shipments')
    }
  }

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: NavItemConfig
  ) => {
    if (item.hash) {
      e.preventDefault()
      const scrollToJourney = () => {
        const el = document.getElementById('journey')
        if (el) {
          el.scrollIntoView({
            behavior: shouldReduceMotion ? 'auto' : 'smooth',
            block: 'start',
          })
        }
      }
      if (location.pathname !== '/') {
        navigate('/')
        setTimeout(scrollToJourney, 220)
      } else {
        scrollToJourney()
      }
    }
  }

  const isHeroRoute = location.pathname === '/'

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-3 sm:px-6 pt-3 sm:pt-4 pointer-events-none">
      <div
        className={cn(
          'pointer-events-auto mx-auto max-w-[1380px] rounded-full px-3 sm:px-4 h-14 flex items-center justify-between gap-3 transition-all duration-300',
          scrolled
            ? 'bg-white/94 backdrop-blur-xl border border-[#E4E8EC] shadow-[0_14px_36px_-12px_rgba(32,38,48,0.14)]'
            : isHeroRoute
              ? 'bg-white/76 backdrop-blur-lg border border-white/80 shadow-[0_8px_28px_-10px_rgba(32,38,48,0.09)]'
              : 'bg-white/90 backdrop-blur-lg border border-[#E4E8EC] shadow-[0_8px_24px_-10px_rgba(32,38,48,0.08)]'
        )}
      >
        {/* Left: Mobile Menu + Brand */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <MagneticButton
            variant="ghost"
            size="xs"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden h-8 w-8 p-0 rounded-full text-[#202630]"
          >
            <Menu className="w-4 h-4" />
          </MagneticButton>

          <Link
            to="/"
            onClick={() => {
              if (location.pathname === '/') {
                window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })
              }
            }}
            className="focus:outline-none pl-1"
          >
            <BrandLogo />
          </Link>
        </div>

        {/* Center: Clean Horizontal Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1"
        >
          {TOP_NAV_LINKS.map((item) => {
            const isActive = item.hash
              ? location.pathname === '/' && location.hash === item.hash
              : item.exact
                ? location.pathname === item.to && location.hash !== '#journey'
                : location.pathname.startsWith(item.to)

            return (
              <NavLink
                key={item.id}
                to={item.to}
                onClick={(e) => handleNavClick(e, item)}
                data-magnetic="true"
                className={cn(
                  'relative px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors duration-200 whitespace-nowrap',
                  isActive
                    ? 'text-white'
                    : 'text-[#66717E] hover:text-[#202630]'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="top-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#202630]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        {/* Right: Utility Actions + Live WS Status + Primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span
            title={`Realtime channel: ${wsState}`}
            className={cn(
              'hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border',
              wsState === 'CONNECTED'
                ? 'bg-[#202630] text-white border-[#202630]'
                : wsState === 'POLLING_FALLBACK'
                  ? 'bg-[#F47732]/12 text-[#B44A12] border-[#F47732]/30'
                  : 'bg-[#F3F5F7] text-[#66717E] border-[#E4E8EC]'
            )}
          >
            <span
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                wsState === 'CONNECTED'
                  ? 'bg-[#F47732] animate-pulse'
                  : wsState === 'POLLING_FALLBACK'
                    ? 'bg-[#F47732]'
                    : 'bg-[#AAB7C5]'
              )}
            />
            {wsState === 'CONNECTED'
              ? 'LIVE WS'
              : wsState === 'POLLING_FALLBACK'
                ? 'POLLING'
                : 'SYNCING'}
          </span>
          {/* Compact Search */}
          <div ref={searchRef} className="relative hidden sm:block">
            <form
              onSubmit={handleSearchSubmit}
              className={cn(
                'flex items-center transition-all duration-300 rounded-full',
                searchExpanded
                  ? 'w-48 md:w-56 bg-[#F3F5F7] border border-[#E4E8EC] px-3 py-1.5'
                  : 'w-8 h-8 justify-center hover:bg-[#202630]/[0.05]'
              )}
            >
              <button
                type="button"
                onClick={() => {
                  setSearchExpanded(true)
                  setTimeout(() => searchInputRef.current?.focus(), 60)
                }}
                aria-label="Search shipments"
                className="text-[#202630] shrink-0 cursor-pointer flex items-center justify-center"
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              {searchExpanded && (
                <>
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    placeholder="ID or supplier... (⌘K)"
                    aria-label="Search shipments"
                    className="w-full ml-2 bg-transparent text-xs text-[#202630] placeholder:text-[#66717E] focus:outline-none"
                  />
                  {globalSearch && (
                    <button
                      type="button"
                      onClick={() => setGlobalSearch('')}
                      aria-label="Clear search"
                      className="ml-1 text-[#66717E] hover:text-[#202630] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </>
              )}
            </form>

            <AnimatePresence>
              {searchExpanded && suggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="absolute right-0 mt-3 w-72 rounded-2xl surface-card border border-[#E4E8EC] shadow-xl overflow-hidden z-50"
                >
                  <div className="px-3 py-2 border-b border-[#E4E8EC] bg-[#F3F5F7] text-[10px] font-mono uppercase text-[#66717E]">
                    Matching Shipments
                  </div>
                  <div className="divide-y divide-[#E4E8EC]">
                    {suggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          navigate(`/shipments/${s.id}`)
                          setSearchExpanded(false)
                        }}
                        className="w-full text-left px-3 py-2.5 hover:bg-[#F3F5F7] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-[#F47732]">
                            {s.id}
                          </span>
                          <span className="text-[10px] font-mono text-[#66717E]">
                            {s.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#202630] truncate mt-0.5">
                          {s.product}
                        </p>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <MagneticButton
              variant="ghost"
              size="xs"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative h-8 w-8 p-0 rounded-full hover:bg-[#202630]/[0.05]"
            >
              <Bell className="w-3.5 h-3.5 text-[#202630]" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[13px] h-3.5 px-1 rounded-full bg-[#F47732] text-[9px] font-semibold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </MagneticButton>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 mt-3 w-80 sm:w-96 rounded-2xl surface-card border border-[#E4E8EC] shadow-xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-[#E4E8EC] flex items-center justify-between bg-[#F3F5F7]">
                    <span className="text-xs font-semibold text-[#202630]">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-medium text-[#F47732] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E4E8EC]">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#66717E] text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markRead(n.id)
                            setNotifOpen(false)
                            if (n.shipmentId) {
                              navigate(`/shipments/${n.shipmentId}`)
                            }
                          }}
                          className={cn(
                            'w-full text-left px-4 py-3 hover:bg-[#F3F5F7] transition-colors cursor-pointer flex items-start gap-2.5',
                            !n.read && 'bg-[#F47732]/[0.04]'
                          )}
                        >
                          <span
                            className={cn(
                              'w-2 h-2 rounded-full mt-1.5 shrink-0',
                              n.type === 'error' || n.type === 'warning'
                                ? 'bg-[#F47732]'
                                : 'bg-[#202630]'
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#202630] truncate">
                              {n.title}
                            </p>
                            <p className="text-[11px] text-[#66717E] mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                            <p className="text-[10px] font-mono text-[#66717E] mt-1">
                              {formatDateTime(n.timestamp)}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="px-3 py-2 border-t border-[#E4E8EC] bg-[#F3F5F7]/70 flex items-center justify-between text-[11px]">
                    <Link
                      to="/ai"
                      onClick={() => setNotifOpen(false)}
                      className="inline-flex items-center gap-1.5 text-[#202630] hover:text-[#F47732]"
                    >
                      <Sparkles className="w-3 h-3 text-[#F47732]" />
                      AI Intelligence
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setNotifOpen(false)}
                      className="inline-flex items-center gap-1 text-[#66717E] hover:text-[#202630]"
                    >
                      <Settings className="w-3 h-3" />
                      {settings.storeName}
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Primary Orange Action on the Right */}
          <MagneticButton
            variant="primary"
            size="sm"
            strength={0.22}
            onClick={() => navigate('/suppliers')}
            className="rounded-full px-3 sm:px-4 h-8 sm:h-9 text-[11px] sm:text-xs font-semibold whitespace-nowrap"
          >
            <span className="sm:hidden">Network</span>
            <span className="hidden sm:inline">Explore Network</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          </MagneticButton>
        </div>
      </div>
    </header>
  )
}
