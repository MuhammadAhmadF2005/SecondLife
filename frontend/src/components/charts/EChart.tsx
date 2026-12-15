import { useEffect, useRef } from 'react'
import { echarts, type EChartsOption } from './echarts'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import { cn } from '@/lib/cn'

type ECInstance = ReturnType<typeof echarts.init>

interface EChartProps {
  option: EChartsOption
  className?: string
  /** Replace instead of merge, needed when series are added/removed. */
  notMerge?: boolean
  onReady?: (chart: ECInstance) => void
  ariaLabel: string
}

export function EChart({ option, className, notMerge = true, onReady, ariaLabel }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ECInstance | null>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const chart = echarts.init(el, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    onReady?.(chart)
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(el)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    chartRef.current?.setOption(
      { animation: !reduced, animationDuration: 700, animationEasing: 'quarticOut', ...option },
      { notMerge },
    )
  }, [option, notMerge, reduced])

  return <div ref={ref} role="img" aria-label={ariaLabel} className={cn('h-full min-h-48 w-full', className)} />
}

export type { ECInstance }
