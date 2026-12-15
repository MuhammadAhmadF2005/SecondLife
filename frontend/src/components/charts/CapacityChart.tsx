import { useMemo, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { NasaCellHistory } from '@/lib/api/types'
import { Chart } from './LazyChart'
import type { ECInstance } from './EChart'
import { baseAxis, baseTooltip, chartColors, fontMono, tooltipRow } from './theme'
import { cellColor } from '@/lib/hooks/useNasaHistories'
import { LineSwatch, Segmented, SeriesToggle } from '@/components/ui/Controls'
import { Button } from '@/components/ui/Button'
import { fmt } from '@/lib/format'

type Metric = 'capacity' | 'soh'

/** Measured capacity (or SOH) for several NASA cells with toggles, zoom and reset. */
export function CapacityChart({ histories, height = 'h-80', onHoverCheckpoint }: { histories: NasaCellHistory[]; height?: string; onHoverCheckpoint?: (checkpoint: number) => void }) {
  const hoverRef = useRef(onHoverCheckpoint)
  hoverRef.current = onHoverCheckpoint
  const [metric, setMetric] = useState<Metric>('capacity')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const chart = useRef<ECInstance | null>(null)
  const eol = histories[0]?.end_of_life_capacity_ah ?? 1.4
  const rated = histories[0]?.rated_capacity_ah ?? 2

  const option = useMemo(() => {
    const visible = histories.filter((h) => !hidden.has(h.battery_id))
    const value = (c: number, soh: number) => (metric === 'capacity' ? c : soh)
    return {
      grid: { left: 54, right: 16, top: 16, bottom: 72 },
      tooltip: {
        ...baseTooltip,
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: '#ffffff30' } },
        formatter: (params: { seriesName: string; value: [number, number]; color: string }[]) => {
          if (!params.length) return ''
          const head = `<div style="color:#8B9AA3;margin-bottom:4px">Checkpoint <span style="font-family:${fontMono};color:#F2F5F6">${params[0].value[0]}</span></div>`
          return head + params.map((p) => tooltipRow(p.color, p.seriesName, metric === 'capacity' ? fmt.ah(p.value[1]) : fmt.pct(p.value[1]))).join('')
        },
      },
      xAxis: { ...baseAxis('Discharge checkpoint'), nameGap: 26, type: 'value', min: 0, splitLine: { show: false } },
      yAxis: {
        ...baseAxis(metric === 'capacity' ? 'Measured capacity (Ah)' : 'State of health (%)'),
        type: 'value',
        scale: true,
        nameGap: 42,
      },
      dataZoom: [
        { type: 'inside', xAxisIndex: 0, filterMode: 'none', zoomOnMouseWheel: 'shift', moveOnMouseWheel: false, moveOnMouseMove: true },
        {
          type: 'slider',
          xAxisIndex: 0,
          height: 16,
          bottom: 4,
          borderColor: 'transparent',
          backgroundColor: '#ffffff06',
          fillerColor: '#00d5e81a',
          handleStyle: { color: '#00D5E8', borderColor: '#00D5E8' },
          moveHandleStyle: { color: '#ffffff20' },
          dataBackground: { lineStyle: { color: '#ffffff20' }, areaStyle: { color: '#ffffff08' } },
          textStyle: { color: chartColors.axis, fontFamily: fontMono, fontSize: 10 },
        },
      ],
      series: visible.map((h, i) => ({
        name: h.battery_id,
        type: 'line',
        showSymbol: false,
        symbolSize: 5,
        data: h.records.map((r) => [r.cycle_index, value(r.measured_capacity_ah, r.soh_pct)]),
        lineStyle: { width: 1.8, color: cellColor(h.battery_id, i) },
        itemStyle: { color: cellColor(h.battery_id, i) },
        emphasis: { focus: 'series' },
        ...(i === 0
          ? {
              markLine: {
                symbol: 'none',
                silent: true,
                lineStyle: { color: chartColors.warning, type: 'dashed', width: 1 },
                label: { color: chartColors.warning, fontFamily: fontMono, fontSize: 10.5, position: 'insideEndTop', formatter: 'NASA lab EOL' },
                data: [{ yAxis: metric === 'capacity' ? eol : (eol / rated) * 100 }],
              },
            }
          : {}),
      })),
    }
  }, [histories, hidden, metric, eol, rated])

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {histories.map((h, i) => (
            <SeriesToggle
              key={h.battery_id}
              active={!hidden.has(h.battery_id)}
              onClick={() =>
                setHidden((prev) => {
                  const next = new Set(prev)
                  if (next.has(h.battery_id)) next.delete(h.battery_id)
                  else next.add(h.battery_id)
                  return next
                })
              }
              swatch={<LineSwatch color={cellColor(h.battery_id, i)} />}
            >
              <span className="font-mono text-[12px]">{h.battery_id}</span>
            </SeriesToggle>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Segmented<Metric> label="Metric" value={metric} onChange={setMetric} options={[{ value: 'capacity', label: 'Capacity' }, { value: 'soh', label: 'SOH' }]} />
          <Button size="sm" variant="quiet" aria-label="Reset zoom" title="Reset zoom" onClick={() => chart.current?.dispatchAction({ type: 'dataZoom', start: 0, end: 100 })}>
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>
      <div className={`mt-3 ${height} min-h-0 flex-1`}>
        <Chart
          option={option}
          onReady={(c) => {
            chart.current = c
            // Report the checkpoint under the axis pointer so other views can follow it.
            c.on('updateAxisPointer', (e: unknown) => {
              const value = (e as { axesInfo?: { value: number }[] }).axesInfo?.[0]?.value
              if (value != null) hoverRef.current?.(Math.round(value))
            })
          }}
          ariaLabel="Measured capacity by discharge checkpoint for NASA cells" />
      </div>
    </div>
  )
}
