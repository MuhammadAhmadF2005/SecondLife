import type { ReactNode } from 'react'
import { AnimatedNumber } from './AnimatedNumber'
import { SourceTag, type Source } from './SourceTag'
import { cn } from '@/lib/cn'

interface StatProps {
  label: string
  value: number
  format?: (v: number) => string
  unit?: string
  /** Omit when the surrounding group already labels the source. */
  source?: Source
  note?: ReactNode
  className?: string
}

export function Stat({ label, value, format = (v) => Math.round(v).toLocaleString('en-US'), unit, source, note, className }: StatProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12.5px] text-fg-muted">{label}</span>
        {source && <SourceTag source={source} />}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="font-display text-[28px] font-medium leading-none tracking-[-0.03em] text-fg">
          <AnimatedNumber value={value} format={format} />
        </span>
        {unit && <span className="font-mono text-xs text-fg-muted">{unit}</span>}
      </div>
      {note && <p className="text-[12px] leading-4 text-fg-faint">{note}</p>}
    </div>
  )
}
