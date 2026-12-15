import { cn } from '@/lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-pulse rounded-md bg-[linear-gradient(90deg,#ffffff08,#ffffff10,#ffffff08)] bg-[length:200%_100%]',
        className,
      )}
    />
  )
}

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex h-full min-h-48 flex-col justify-end gap-2', className)} role="status" aria-label="Loading chart">
      <div className="flex h-full items-end gap-1.5">
        {Array.from({ length: 24 }, (_, i) => (
          <Skeleton key={i} className="flex-1" />
        ))}
      </div>
    </div>
  )
}
