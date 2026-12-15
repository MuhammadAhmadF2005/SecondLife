import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type Tone = 'neutral' | 'cyan' | 'lime' | 'amber' | 'rose'

const tones: Record<Tone, string> = {
  neutral: 'text-fg-muted bg-white/[0.04] border-white/10',
  cyan: 'text-cyan bg-cyan-dim border-cyan/25',
  lime: 'text-lime bg-lime-dim border-lime/25',
  amber: 'text-amber bg-amber-dim border-amber/30',
  rose: 'text-rose bg-rose/10 border-rose/30',
}

export function Badge({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11.5px] font-medium leading-4', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  )
}
