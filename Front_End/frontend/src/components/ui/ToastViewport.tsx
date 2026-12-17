import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useAppState } from '@/hooks/useAppState'
import { cn } from '@/lib/utils'

export function ToastViewport() {
  const { toasts, dismissToast } = useAppState()

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => {
          const Icon =
            t.variant === 'success'
              ? CheckCircle2
              : t.variant === 'warning'
                ? AlertTriangle
                : t.variant === 'error'
                  ? XCircle
                  : Info

          const iconColor =
            t.variant === 'success'
              ? 'text-[#202630]'
              : t.variant === 'warning' || t.variant === 'error'
                ? 'text-[#F47732]'
                : 'text-[#66717E]'

          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="pointer-events-auto surface-card rounded-xl p-3.5 shadow-lg border border-[#E4E8EC] flex items-start gap-3"
            >
              <Icon className={cn('w-4 h-4 mt-0.5 shrink-0', iconColor)} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#202630]">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-[#66717E] mt-0.5 leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="text-[#66717E] hover:text-[#202630] transition-colors p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
