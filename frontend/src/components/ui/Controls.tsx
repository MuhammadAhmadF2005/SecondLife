import type { ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = 'sm',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode; disabled?: boolean }[]
  label: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[9px] border border-white/8 bg-ink-950/70 p-0.5">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            role="radio"
            aria-checked={active}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-[7px] font-medium transition-colors duration-150 disabled:opacity-40',
              size === 'sm' ? 'h-7 px-2.5 text-[12.5px]' : 'h-8 px-3 text-[13px]',
              active ? 'bg-ink-700 text-fg shadow-[inset_0_1px_0_#ffffff10]' : 'text-fg-muted hover:text-fg',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative inline-flex', className)}>
      <select
        className="h-8 w-full appearance-none rounded-[8px] border border-white/10 bg-ink-900 pl-2.5 pr-8 text-[13px] text-fg transition-colors hover:border-white/20 focus-visible:border-cyan"
        {...rest}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-fg-muted" aria-hidden />
    </div>
  )
}

/** Legend item that toggles a chart series. */
export function SeriesToggle({ active, onClick, swatch, children }: { active: boolean; onClick: () => void; swatch: ReactNode; children: ReactNode }) {
  return (
    <button
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center gap-2 rounded-md border px-2 text-[12.5px] transition-colors',
        active ? 'border-white/12 bg-white/[0.04] text-fg' : 'border-transparent text-fg-faint line-through decoration-fg-faint/60',
      )}
    >
      {swatch}
      {children}
    </button>
  )
}

export function LineSwatch({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <svg width="18" height="6" aria-hidden>
      <line x1="1" y1="3" x2="17" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '4 3' : undefined} strokeLinecap="round" />
    </svg>
  )
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[12.5px] text-fg-muted">{label}</span>
      {children}
      {hint && <span className="text-[11.5px] text-fg-faint">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'h-9 w-full rounded-[8px] border border-white/10 bg-ink-950 px-2.5 font-mono text-[13px] text-fg tabular placeholder:text-fg-faint ' +
  'transition-colors hover:border-white/20 focus-visible:border-cyan aria-[invalid=true]:border-rose/60'
