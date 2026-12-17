import { cn } from '@/lib/utils'

export function BrandLogo({
  compact = false,
  className,
}: {
  compact?: boolean
  className?: string
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-[#202630] text-white shadow-sm">
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 17L12 4L20 17H4Z"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="14" r="2.2" fill="#F47732" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col">
          <span className="text-xs font-semibold tracking-[0.14em] text-[#202630] leading-none">
            DISTANCE MATTERS
          </span>
          <span className="text-[10px] font-mono tracking-wider text-[#66717E] mt-1 leading-none">
            BY KIRANAMATE
          </span>
        </div>
      )}
    </div>
  )
}
