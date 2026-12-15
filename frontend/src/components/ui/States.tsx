import type { ReactNode } from 'react'
import { AlertTriangle, DatabaseZap, Inbox, PlugZap, RotateCw } from 'lucide-react'
import type { ApiError } from '@/lib/api/client'
import { Button } from './Button'
import { cn } from '@/lib/cn'

/** Explains a failed request and how to recover. Missing artifacts get specific guidance. */
export function ErrorState({ error, onRetry, className, compact }: { error: ApiError; onRetry?: () => void; className?: string; compact?: boolean }) {
  const missing = error.isArtifactMissing
  const offline = error.isNetwork
  const Icon = missing ? DatabaseZap : offline ? PlugZap : AlertTriangle
  const title = missing ? 'Analysis artifact not generated' : offline ? 'API unreachable' : 'Request failed'
  const hint = missing
    ? 'Run the documented training or analysis script, then reload. See the Pipeline status page for the exact commands.'
    : offline
      ? 'Start the FastAPI server (uvicorn app.main:app) or check VITE_API_BASE_URL.'
      : null
  return (
    <div role="alert" className={cn('flex flex-col items-start gap-2 rounded-[10px] border border-dashed border-white/10 bg-ink-900/60', compact ? 'p-3' : 'p-5', className)}>
      <div className="flex items-center gap-2 text-sm font-medium text-fg">
        <Icon className={cn('size-4', missing ? 'text-amber' : 'text-rose')} aria-hidden />
        {title}
      </div>
      <p className="max-w-prose font-mono text-[12px] leading-5 break-words text-fg-muted">{error.detail}</p>
      {hint && <p className="max-w-prose text-[12.5px] leading-5 text-fg-faint">{hint}</p>}
      {onRetry && (
        <Button size="sm" variant="quiet" onClick={onRetry} icon={<RotateCw className="size-3.5" />} className="-ml-2">
          Try again
        </Button>
      )}
    </div>
  )
}

export function EmptyState({ title, children, icon, className }: { title: string; children?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      <div className="grid size-9 place-items-center rounded-lg border border-white/10 bg-ink-900 text-fg-muted">{icon ?? <Inbox className="size-4" />}</div>
      <p className="text-sm font-medium text-fg">{title}</p>
      {children && <div className="max-w-sm text-[13px] leading-5 text-fg-muted">{children}</div>}
    </div>
  )
}
