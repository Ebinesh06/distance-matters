import { useRef, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { cn } from '@/lib/utils'

interface TiltCardProps {
  children: ReactNode
  className?: string
  maxTilt?: number
  cursorLabel?: string
}

export function TiltCard({
  children,
  className,
  maxTilt = 4.5,
  cursorLabel,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const rotateX = useMotionValue(0)
  const rotateY = useMotionValue(0)

  const springRX = useSpring(rotateX, { stiffness: 260, damping: 24 })
  const springRY = useSpring(rotateY, { stiffness: 260, damping: 24 })

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    rotateX.set(-py * maxTilt * 2)
    rotateY.set(px * maxTilt * 2)
  }

  const handleMouseLeave = () => {
    rotateX.set(0)
    rotateY.set(0)
  }

  return (
    <div style={{ perspective: 900 }} className="h-full">
      <motion.div
        ref={ref}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        data-cursor-label={cursorLabel}
        style={
          shouldReduceMotion
            ? undefined
            : {
                rotateX: springRX,
                rotateY: springRY,
                transformStyle: 'preserve-3d',
              }
        }
        className={cn('h-full', className)}
      >
        {children}
      </motion.div>
    </div>
  )
}
