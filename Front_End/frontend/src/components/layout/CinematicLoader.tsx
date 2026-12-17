import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { MagneticButton } from '@/components/ui/MagneticButton'

interface CinematicLoaderProps {
  isAppReady: boolean
  errorMessage?: string | null
  onRetry?: () => void
  onEnter: () => void
}

const LOADING_STEPS = [
  'Preparing your workspace...',
  'Connecting to FastAPI backend...',
  'Initialising command centre...',
]

export function CinematicLoader({
  isAppReady,
  errorMessage,
  onRetry,
  onEnter,
}: CinematicLoaderProps) {
  const shouldReduceMotion = useReducedMotion()
  const [stepIndex, setStepIndex] = useState(0)
  const [progress, setProgress] = useState(18)
  const [stageThreeReady, setStageThreeReady] = useState(false)

  useEffect(() => {
    if (shouldReduceMotion && isAppReady) {
      setProgress(100)
      setStepIndex(2)
      setStageThreeReady(true)
      return
    }

    const t1 = window.setTimeout(() => {
      setStepIndex(1)
      setProgress((p) => Math.max(p, 58))
    }, 300)

    const t2 = window.setTimeout(() => {
      setStepIndex(2)
      setProgress((p) => Math.max(p, 86))
    }, 650)

    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [shouldReduceMotion, isAppReady])

  useEffect(() => {
    if (!isAppReady) return
    const timer = window.setTimeout(() => {
      setProgress(100)
      setStageThreeReady(true)
    }, shouldReduceMotion ? 50 : 750)
    return () => window.clearTimeout(timer)
  }, [isAppReady, shouldReduceMotion])

  return (
    <motion.div
      key="cinematic-loader"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F3F5F7] overflow-hidden px-6"
    >
      {/* Clean architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(32,38,48,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(32,38,48,0.03) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-lg w-full">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center"
        >
          <div className="p-3 rounded-2xl surface-card border border-[#E4E8EC] mb-6">
            <BrandLogo compact className="scale-125" />
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-[0.18em] text-[#202630]">
            DISTANCE MATTERS
          </h1>

          <p className="mt-3 text-xs sm:text-sm text-[#66717E]">
            Every shipment has a journey. Every kilometre matters.
          </p>
        </motion.div>

        <div className="mt-10 w-full flex flex-col items-center min-h-[96px] justify-center">
          <AnimatePresence mode="wait">
            {errorMessage && !isAppReady ? (
              <motion.div
                key="loader-error"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md rounded-2xl bg-white border border-[#F47732]/40 p-4 space-y-3 text-left"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#F47732] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#202630]">
                      Backend Connection Error
                    </p>
                    <p className="text-[11px] text-[#66717E] leading-relaxed">
                      {errorMessage}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  {onRetry && (
                    <MagneticButton variant="secondary" size="xs" onClick={onRetry}>
                      <RefreshCw className="w-3 h-3" />
                      Retry
                    </MagneticButton>
                  )}
                  <MagneticButton variant="primary" size="xs" onClick={onEnter}>
                    Continue Anyway
                    <ArrowRight className="w-3 h-3" />
                  </MagneticButton>
                </div>
              </motion.div>
            ) : !stageThreeReady ? (
              <motion.div
                key="loading-bar"
                layoutId="loader-morph-shell"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="w-full max-w-xs flex flex-col items-center gap-3"
              >
                <div className="w-full h-1.5 rounded-full bg-[#E4E8EC] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-[#F47732]"
                    initial={{ width: '10%' }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>

                <div className="h-5 flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={LOADING_STEPS[stepIndex]}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="text-xs font-mono text-[#66717E]"
                    >
                      {LOADING_STEPS[stepIndex]}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="enter-cta"
                layoutId="loader-morph-shell"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 340, damping: 24 }}
                className="flex flex-col items-center gap-3"
              >
                <MagneticButton
                  variant="primary"
                  size="lg"
                  strength={0.28}
                  onClick={onEnter}
                  className="px-7 py-3 text-xs font-mono tracking-[0.16em] uppercase"
                >
                  <span>ENTER COMMAND CENTRE</span>
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
                <span className="text-[11px] font-mono text-[#66717E]">
                  Powered by KiranaMate
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  )
}
