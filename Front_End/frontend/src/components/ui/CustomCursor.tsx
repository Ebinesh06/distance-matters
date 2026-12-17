import { useEffect, useState } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'

export function CustomCursor() {
  const shouldReduceMotion = useReducedMotion()
  const [enabled, setEnabled] = useState(false)
  const [visible, setVisible] = useState(false)
  const [hoverType, setHoverType] = useState<'default' | 'interactive' | 'magnetic' | 'hidden'>('default')
  const [label, setLabel] = useState<string | null>(null)

  const cursorX = useMotionValue(-100)
  const cursorY = useMotionValue(-100)

  const ringX = useSpring(cursorX, { stiffness: 360, damping: 28, mass: 0.4 })
  const ringY = useSpring(cursorY, { stiffness: 360, damping: 28, mass: 0.4 })

  useEffect(() => {
    if (shouldReduceMotion || typeof window === 'undefined') return
    const isFinePointer = window.matchMedia('(pointer: fine)').matches
    if (!isFinePointer) return
    setEnabled(true)

    const onMouseMove = (e: MouseEvent) => {
      cursorX.set(e.clientX)
      cursorY.set(e.clientY)
      if (!visible) setVisible(true)

      const target = e.target as HTMLElement | null
      if (!target) return

      if (
        target.closest('.leaflet-container') ||
        target.closest('input, textarea, select')
      ) {
        setHoverType('hidden')
        setLabel(null)
        return
      }

      const labelEl = target.closest('[data-cursor-label]') as HTMLElement | null
      if (labelEl) {
        setLabel(labelEl.dataset.cursorLabel || null)
        setHoverType('interactive')
        return
      }
      setLabel(null)

      if (target.closest('[data-magnetic="true"]')) {
        setHoverType('magnetic')
      } else if (target.closest('a, button, [role="button"]')) {
        setHoverType('interactive')
      } else {
        setHoverType('default')
      }
    }

    const onMouseLeave = () => setVisible(false)

    window.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('mouseleave', onMouseLeave)

    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [shouldReduceMotion, cursorX, cursorY, visible])

  if (!enabled || !visible || hoverType === 'hidden') return null

  const size = label ? 50 : hoverType === 'magnetic' ? 34 : hoverType === 'interactive' ? 26 : 14

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x: ringX,
        y: ringY,
        translateX: '-50%',
        translateY: '-50%',
      }}
      animate={{
        width: size,
        height: size,
        backgroundColor: label
          ? 'rgba(32, 38, 48, 0.92)'
          : hoverType === 'magnetic'
            ? 'rgba(244, 119, 50, 0.14)'
            : 'rgba(32, 38, 48, 0.04)',
        borderColor:
          hoverType === 'magnetic'
            ? 'rgba(244, 119, 50, 0.75)'
            : 'rgba(32, 38, 48, 0.25)',
      }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className="pointer-events-none fixed top-0 left-0 z-[9999] rounded-full border flex items-center justify-center"
    >
      {label ? (
        <span className="text-[9px] font-mono font-semibold tracking-wider text-white uppercase">
          {label}
        </span>
      ) : (
        <span className="w-1.5 h-1.5 rounded-full bg-[#F47732]" />
      )}
    </motion.div>
  )
}
