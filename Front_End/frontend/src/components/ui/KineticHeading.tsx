import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

interface KineticHeadingProps {
  text: string
  className?: string
  as?: 'h1' | 'h2' | 'h3'
}

export function KineticHeading({
  text,
  className,
  as = 'h2',
}: KineticHeadingProps) {
  const shouldReduceMotion = useReducedMotion()
  const words = text.split(' ')
  const Tag = as

  if (shouldReduceMotion) {
    return <Tag className={className}>{text}</Tag>
  }

  return (
    <Tag className={cn('flex flex-wrap gap-x-[0.28em]', className)}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden">
          <motion.span
            className="inline-block"
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration: 0.45,
              delay: idx * 0.045,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  )
}
