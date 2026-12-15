import { cn } from '@/lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6', className)} aria-hidden>
      <rect x="8.5" y="1.8" width="7" height="2.4" rx="0.8" fill="#8B9AA3" />
      <rect x="5.2" y="4.2" width="13.6" height="18" rx="3" fill="none" stroke="#F2F5F6" strokeWidth="1.5" />
      <rect x="7.6" y="12.6" width="8.8" height="7.2" rx="1.1" fill="#00D5E8" />
      <rect x="7.6" y="9.6" width="8.8" height="1.7" rx="0.85" fill="#B8F36A" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className="font-display text-[15px] font-semibold tracking-[-0.02em] text-fg">
        SecondLife<span className="text-fg-muted">IQ</span>
      </span>
    </span>
  )
}
