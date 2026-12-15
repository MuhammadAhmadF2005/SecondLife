import { useMemo, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { ForecastResponse, NasaCheckpoint } from '@/lib/api/types'
import { Chart } from '@/components/charts/LazyChart'
import type { ECInstance } from '@/components/charts/EChart'
import { baseAxis, baseTooltip, chartColors, fontMono, tooltipRow } from '@/components/charts/theme'
import { LineSwatch, SeriesToggle } from '@/components/ui/Controls'
import { Button } from '@/components/ui/Button'
import { fmt } from '@/lib/format'

type SeriesKey = 'history' | 'heldout' | 'forecast' | 'trend' | 'eol'

const LABELS: Record<SeriesKey, string> = {
  history: 'Measured (forecast input)',
  heldout: 'Measured after origin',
  forecast: 'Forecast (API method)',
  trend: 'Linear trend sensitivity',
  eol: 'NASA lab EOL',
}

interface Props {
  records: NasaCheckpoint[]
  origin: number // index into records of the last checkpoint given to the forecast
  forecast?: ForecastResponse
  eol: number
  windowStart: number
  /** Checkpoint under the pointer. */
  onHoverCheckpoint?: (checkpoint: number | null) => void
  /** Checkpoint clicked in the plot area. */
  onPickCheckpoint?: (checkpoint: number) => void
}

/** Measured capacity with an experimental forecast from a chosen origin checkpoint. */
export function ForecastChart({ records, origin, forecast, eol, windowStart, onHoverCheckpoint, onPickCheckpoint }: Props) {
  const handlers = useRef({ onHoverCheckpoint, onPickCheckpoint })
  handlers.current = { onHoverCheckpoint, onPickCheckpoint }
  const [hidden, setHidden] = useState<Set<SeriesKey>>(new Set())
  const chart = useRef<ECInstance | null>(null)
  const originCycle = records[origin]?.cycle_index ?? 0

  const option = useMemo(() => {
    const shown = (k: SeriesKey) => !hidden.has(k)
    const visible = records.slice(windowStart)
    const history = visible.filter((r) => r.cycle_index <= originCycle).map((r) => [r.cycle_index, r.measured_capacity_ah])
    const heldout = visible.filter((r) => r.cycle_index > originCycle).map((r) => [r.cycle_index, r.measured_capacity_ah])
    const step = (i: number) => originCycle + i + 1
    const anchor = [originCycle, records[origin]?.measured_capacity_ah]
    const series: Record<string, unknown>[] = []
    if (shown('history')) series.push({ name: LABELS.history, type: 'line', data: history, showSymbol: false, symbolSize: 5, lineStyle: { width: 2, color: chartColors.measured }, itemStyle: { color: chartColors.measured }, z: 3 })
    if (shown('heldout')) series.push({ name: LABELS.heldout, type: 'line', data: heldout, showSymbol: false, symbolSize: 5, lineStyle: { width: 1.5, color: chartColors.measured, opacity: 0.38 }, itemStyle: { color: chartColors.measured, opacity: 0.5 } })
    if (forecast && shown('forecast'))
      series.push({ name: LABELS.forecast, type: 'line', data: [anchor, ...forecast.forecast_capacity_ah.map((v, i) => [step(i), v])], showSymbol: true, symbol: 'circle', symbolSize: 4, lineStyle: { width: 2, type: [6, 4], color: chartColors.predicted }, itemStyle: { color: chartColors.predicted }, z: 4 })
    if (forecast && shown('trend'))
      series.push({ name: LABELS.trend, type: 'line', data: [anchor, ...forecast.trend_sensitivity_forecast_ah.map((v, i) => [step(i), v])], showSymbol: false, lineStyle: { width: 1.2, type: [2, 3], color: '#8B9AA3' }, itemStyle: { color: '#8B9AA3' } })
    const marks: Record<string, unknown>[] = [{ xAxis: originCycle, lineStyle: { color: '#ffffff40', type: 'solid' }, label: { formatter: 'Origin', color: chartColors.label, position: 'end' } }]
    if (forecast?.rul_checkpoints != null && forecast.rul_checkpoints > 0)
      marks.push({ xAxis: originCycle + forecast.rul_checkpoints, lineStyle: { color: chartColors.predicted, type: 'dashed' }, label: { formatter: `Projected EOL +${forecast.rul_checkpoints}`, color: chartColors.predicted, position: 'insideStartTop' } })
    const markLineHost = { name: '__marks', type: 'line', data: [], markLine: { symbol: 'none', silent: true, label: { fontFamily: fontMono, fontSize: 10.5, position: 'insideEndTop' }, data: [...marks, ...(shown('eol') ? [{ yAxis: eol, lineStyle: { color: chartColors.warning, type: 'dashed' }, label: { formatter: `EOL ${eol} Ah`, color: chartColors.warning, position: 'insideStartTop' } }] : [])] } }
    return {
      grid: { left: 56, right: 20, top: 24, bottom: 72 },
      tooltip: {
        ...baseTooltip,
        trigger: 'axis',
        formatter: (ps: { seriesName: string; value: [number, number]; color: string }[]) => {
          const rows = ps.filter((p) => p.seriesName !== '__marks')
          if (!rows.length) return ''
          return `<div style="color:#8B9AA3;margin-bottom:4px">Checkpoint <span style="font-family:${fontMono};color:#F2F5F6">${rows[0].value[0]}</span></div>` +
            rows.map((p) => tooltipRow(p.color, p.seriesName, fmt.ah(p.value[1], 4), p.seriesName.startsWith('Forecast') || p.seriesName.startsWith('Linear'))).join('')
        },
      },
      xAxis: { ...baseAxis('Discharge checkpoint'), nameGap: 26, type: 'value', min: 'dataMin', max: (v: { max: number }) => Math.max(v.max, originCycle + (forecast?.forecast_capacity_ah.length ?? 0)), splitLine: { show: false } },
      yAxis: { ...baseAxis('Capacity (Ah)'), type: 'value', scale: true, nameGap: 44 },
      dataZoom: [
        { type: 'inside', filterMode: 'none', zoomOnMouseWheel: 'shift', moveOnMouseWheel: false },
        { type: 'slider', height: 16, bottom: 4, borderColor: 'transparent', backgroundColor: '#ffffff06', fillerColor: '#00d5e81a', handleStyle: { color: '#00D5E8', borderColor: '#00D5E8' }, textStyle: { color: chartColors.axis, fontFamily: fontMono, fontSize: 10 }, dataBackground: { lineStyle: { color: '#ffffff20' }, areaStyle: { color: '#ffffff08' } } },
      ],
      series: [...series, markLineHost],
    }
  }, [records, origin, originCycle, forecast, eol, hidden, windowStart])

  const toggle = (k: SeriesKey) => setHidden((prev) => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const swatches: Record<SeriesKey, React.ReactNode> = {
    history: <LineSwatch color={chartColors.measured} />,
    heldout: <LineSwatch color="#00D5E866" />,
    forecast: <LineSwatch color={chartColors.predicted} dashed />,
    trend: <LineSwatch color="#8B9AA3" dashed />,
    eol: <LineSwatch color={chartColors.warning} dashed />,
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(LABELS) as SeriesKey[]).map((k) => (
            <SeriesToggle key={k} active={!hidden.has(k)} onClick={() => toggle(k)} swatch={swatches[k]}>{LABELS[k]}</SeriesToggle>
          ))}
        </div>
        <Button size="sm" variant="quiet" title="Reset zoom" aria-label="Reset zoom" onClick={() => chart.current?.dispatchAction({ type: 'dataZoom', start: 0, end: 100 })}>
          <RotateCcw className="size-3.5" />
        </Button>
      </div>
      <div className="mt-2 min-h-0 flex-1">
        <Chart option={option} onReady={(c) => {
            chart.current = c
            c.on('updateAxisPointer', (e: unknown) => {
              const value = (e as { axesInfo?: { value: number }[] }).axesInfo?.[0]?.value
              if (value != null) handlers.current.onHoverCheckpoint?.(Math.round(value))
            })
            c.getZr().on('globalout', () => handlers.current.onHoverCheckpoint?.(null))
            c.getZr().on('click', (e: { offsetX: number; offsetY: number }) => {
              if (!c.containPixel({ gridIndex: 0 }, [e.offsetX, e.offsetY])) return
              const [x] = c.convertFromPixel({ gridIndex: 0 }, [e.offsetX, e.offsetY]) as number[]
              handlers.current.onPickCheckpoint?.(Math.round(x))
            })
          }} ariaLabel="Measured capacity and experimental forecast" />
      </div>
    </div>
  )
}
