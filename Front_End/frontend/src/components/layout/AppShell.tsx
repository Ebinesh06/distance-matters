import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import { useReducedMotion } from 'motion/react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { ToastViewport } from '@/components/ui/ToastViewport'
import { CustomCursor } from '@/components/ui/CustomCursor'
import { cn } from '@/lib/utils'

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const shouldReduceMotion = useReducedMotion()
  const isOverview = location.pathname === '/'

  useEffect(() => {
    if (shouldReduceMotion || typeof window === 'undefined') return
    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      prevent: (node) =>
        Boolean(node.closest('.leaflet-container') || node.closest('[data-lenis-prevent]')),
    })

    let rafId = 0
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [shouldReduceMotion])

  return (
    <div className="min-h-screen bg-[#F3F5F7] text-[#202630] flex flex-col relative">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <Navbar onOpenSidebar={() => setSidebarOpen(true)} />

      <main
        className={cn(
          'flex-1 w-full relative z-10',
          isOverview
            ? 'p-0'
            : 'pt-24 pb-8 px-4 sm:px-6 lg:px-8 max-w-[1440px] mx-auto'
        )}
      >
        {children}
      </main>

      <Footer />
      <ToastViewport />
      <CustomCursor />
    </div>
  )
}
