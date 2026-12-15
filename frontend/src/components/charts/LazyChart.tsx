import { lazy, Suspense, type ComponentProps } from 'react'
import { ChartSkeleton } from '@/components/ui/Skeleton'

const EChartImpl = lazy(() => import('./EChart').then((m) => ({ default: m.EChart })))

/** Code-split ECharts so pages without charts do not load it. */
export function Chart(props: ComponentProps<typeof EChartImpl>) {
  return (
    <Suspense fallback={<ChartSkeleton className={props.className} />}>
      <EChartImpl {...props} />
    </Suspense>
  )
}
