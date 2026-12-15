import { useApiStatus } from '@/lib/apiStatus'
import { cn } from '@/lib/cn'

export function ApiStatusPill({ className }: { className?: string }) {
  const status = useApiStatus()
  const models = status.health?.supervised_models
  const label =
    status.state === 'checking'
      ? 'Checking API'
      : status.state === 'offline'
        ? 'API offline'
        : models?.capacity_model_loaded
          ? 'API connected'
          : 'API connected, models missing'
  const color = status.state === 'online' ? (models?.capacity_model_loaded ? 'bg-lime' : 'bg-amber') : status.state === 'offline' ? 'bg-rose' : 'bg-fg-faint'
  return (
    <button
      onClick={status.refresh}
      title={status.checkedAt ? `Last checked ${status.checkedAt.toLocaleTimeString()}. Click to re-check.` : 'Checking'}
      className={cn('inline-flex h-8 items-center gap-2 rounded-md border border-white/8 px-2.5 text-[12.5px] text-fg-muted transition-colors hover:text-fg', className)}
    >
      <span className="relative flex size-2">
        {status.state === 'online' && <span className={cn('absolute inset-0 animate-ping rounded-full opacity-40', color)} />}
        <span className={cn('relative size-2 rounded-full', color)} />
      </span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
