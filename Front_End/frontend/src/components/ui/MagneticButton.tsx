import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { cn } from '@/lib/utils'

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  strength?: number
}

export function MagneticButton({
  children,
  className,
  variant = 'primary',
  size = 'md',
  strength = 0.22,
  disabled,
  onClick,
  type = 'button',
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const shouldReduceMotion = useReducedMotion()
  const [isTouch, setIsTouch] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      setIsTouch(window.matchMedia('(pointer: coarse)').matches)
    }
  }, [])

  const x = useMotionValue(0)
  const y = useMotionValue(0)

  const springX = useSpring(x, { stiffness: 340, damping: 24, mass: 0.4 })
  const springY = useSpring(y, { stiffness: 340, damping: 24, mass: 0.4 })

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (shouldReduceMotion || isTouch || disabled || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    x.set((e.clientX - centerX) * strength)
    y.set((e.clientY - centerY) * strength)
  }

  const handleMouseLeave = () => {
    x.set(0)
    y.set(0)
  }

  const variants = {
    primary:
      'bg-[#F47732] hover:bg-[#DF6420] text-white border border-[#DF6420]/30 shadow-[0_6px_18px_-6px_rgba(244,119,50,0.48)]',
    secondary:
      'bg-white hover:bg-[#F3F5F7] text-[#202630] border border-[#E4E8EC]',
    ghost:
      'bg-transparent hover:bg-[#202630]/[0.05] text-[#66717E] hover:text-[#202630] border border-transparent',
    danger:
      'bg-[#202630] hover:bg-[#2D3542] text-white border border-[#202630]',
  }

  const sizes = {
    xs: 'h-7 px-2.5 text-[11px] gap-1 rounded-md',
    sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
    md: 'h-9 px-4 text-sm gap-2 rounded-lg',
    lg: 'h-11 px-6 text-sm gap-2.5 rounded-xl',
  }

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      data-magnetic="true"
      style={shouldReduceMotion || isTouch ? undefined : { x: springX, y: springY }}
      whileHover={shouldReduceMotion || disabled ? undefined : { scale: 1.02 }}
      whileTap={shouldReduceMotion || disabled ? undefined : { scale: 0.96 }}
      className={cn(
        'relative inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47732] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F5F7] disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  )
}
