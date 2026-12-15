import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface PanelProps {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  as?: 'section' | 'div' | 'article'
}

export function Panel({ title, description, actions, meta, children, className, bodyClassName, as: Tag = 'section' }: PanelProps) {
  return (
    <Tag className={cn('surface flex min-w-0 flex-col', className)}>
      {(title || actions || meta) && (
        <header className="px-5 pt-4">
          <div className="flex items-start justify-between gap-3">
            {title && <h2 className="min-w-0 pt-0.5 font-display text-[15px] font-semibold tracking-[-0.01em] text-fg">{title}</h2>}
            <div className="flex shrink-0 items-center gap-2">
              {meta}
              {actions}
            </div>
          </div>
          {description && <p className="mt-1 max-w-[72ch] text-[13px] leading-5 text-fg-muted">{description}</p>}
        </header>
      )}
      <div className={cn('min-h-0 flex-1 px-5 pb-5 pt-4', bodyClassName)}>{children}</div>
    </Tag>
  )
}
