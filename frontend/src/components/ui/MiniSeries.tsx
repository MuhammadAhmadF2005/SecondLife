import { useMemo } from 'react'
import { Chart } from '@/components/charts/LazyChart'
import { baseAxis, baseTooltip } from '@/components/charts/theme'

interface Line { name: string; color: string; data: [number, number][]; dashed?: boolean; area?: boolean; points?: boolean }

/** Compact multi-line trend chart used for temperature and voltage panels. */
export function MiniSeries({ lines, unit, xLabel, ariaLabel, digits = 2 }: { lines: Line[]; unit: string; xLabel: string; ariaLabel: string; digits?: number }) {
  const option = useMemo(
    () => ({
      grid: { left: 44, right: 10, top: 10, bottom: 30 },
      tooltip: { ...baseTooltip, trigger: 'axis', valueFormatter: (v: number) => `${v.toFixed(digits)} ${unit}` },
      xAxis: { ...baseAxis(), type: 'value', min: 'dataMin', max: 'dataMax', splitLine: { show: false }, name: xLabel, nameGap: 22 },
      yAxis: { ...baseAxis(), type: 'value', scale: true },
      series: lines.map((l) => l.points ? { name: l.name, type: 'scatter', symbolSize: 6, data: l.data, itemStyle: { color: l.color } } : ({
        name: l.name,
        type: 'line',
        showSymbol: false,
        data: l.data,
        lineStyle: { width: 1.5, color: l.color, type: l.dashed ? 'dashed' : 'solid' },
        itemStyle: { color: l.color },
        areaStyle: l.area ? { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: `${l.color}26` }, { offset: 1, color: `${l.color}00` }] } } : undefined,
      })),
    }),
    [lines, unit, xLabel, digits],
  )
  return <Chart option={option} ariaLabel={ariaLabel} />
}
