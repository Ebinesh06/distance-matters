import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-[#E4E8EC]/70 border border-[#E4E8EC]',
        className
      )}
    />
  )
}
