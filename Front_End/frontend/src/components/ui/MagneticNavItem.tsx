import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { cn } from '@/lib/utils'

interface MagneticNavItemProps {
  to: string
  children: ReactNode
  isActive: boolean
  onClick?: () => void
  strength?: number
  className?: string
}

export function MagneticNavItem({
  to,
  children,
  isActive,
  onClick,
  strength = 0.16,
  className,
}: MagneticNavItemProps) {
  const ref = useRef<HTMLDivElement>(null)
  const shouldReduceMotion = useReducedMotion()
  const [isTouch, setIsTouch] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      setIsTouch(window.matchMedia('(pointer: coarse)').matches)
    }
  }, [])

  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const springX = useSpring(x, { stiffness: 320, damping: 24, mass: 0.35 })
  const springY = useSpring(y, { stiffness: 320, damping: 24, mass: 0.35 })

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || isTouch || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    x.set((e.clientX - cx) * strength)
    y.set((e.clientY - cy) * strength)
  }

  const handleMouseLeave = () => {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={shouldReduceMotion || isTouch ? undefined : { x: springX, y: springY }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
      data-magnetic="true"
    >
      <NavLink
        to={to}
        onClick={onClick}
        className={cn(
          'relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors group',
          isActive
            ? 'text-white'
            : 'text-[#66717E] hover:text-[#202630] hover:bg-[#202630]/[0.04]',
          className
        )}
      >
        {children}
      </NavLink>
    </motion.div>
  )
}
