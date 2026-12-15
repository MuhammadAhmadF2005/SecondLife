import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Segmented } from '@/components/ui/Controls'
import { Badge } from '@/components/ui/Badge'
import { SourceTag } from '@/components/ui/SourceTag'
import { ErrorState } from '@/components/ui/States'
import { ChartSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { MiniSeries } from '@/components/ui/MiniSeries'
import { useNasaHistories, cellColor } from '@/lib/hooks/useNasaHistories'
import { useModelInfo } from '@/lib/hooks/useData'
import { api } from '@/lib/api/endpoints'
import { ApiError } from '@/lib/api/client'
import type { ForecastResponse, NasaCheckpoint, RiskResponse } from '@/lib/api/types'
import { CellIllustration } from '@/components/three/CellIllustration'
import { chartColors } from '@/components/charts/theme'
import { fmt } from '@/lib/format'
import { mean } from '@/lib/stats'
import { ForecastChart } from './degradation/ForecastChart'
import { EstimateForm } from './degradation/EstimateForm'

const CellStage = lazy(() => import('@/components/three/CellStage'))

type Range = 'all' | '100' | '50'
const HORIZONS = [5, 10, 20] as const

export default function DegradationPage() {
  const histories = useNasaHistories()
  const info = useModelInfo()
  const [params, setParams] = useSearchParams()
  const cellId = params.get('cell') ?? 'B0005'
  const cell = histories.data?.find((h) => h.battery_id === cellId)
  const records = cell?.records ?? []
  const eol = cell?.end_of_life_capacity_ah ?? 1.4
  const [range, setRange] = useState<Range>('all')
  const [horizon, setHorizon] = useState<number>(10)
  const [origin, setOrigin] = useState<number | null>(null)
  const originIndex = origin ?? Math.max(5, Math.floor(records.length * 0.7))

  const [hoverCycle, setHoverCycle] = useState<number | null>(null)
  useEffect(() => setOrigin(null), [cellId])

  // Debounced forecast and risk requests as the origin moves.
  const [forecast, setForecast] = useState<{ data?: ForecastResponse; error?: ApiError }>({})
  const [risk, setRisk] = useState<{ data?: RiskResponse; error?: ApiError }>({})
  useEffect(() => {
    if (records.length < 6) return
    const history = records.slice(0, originIndex + 1).map((r) => r.measured_capacity_ah)
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      api
        .forecast({ capacity_history_ah: history, horizon }, { signal: controller.signal })
        .then((data) => setForecast({ data }))
        .catch((error) => error.name !== 'AbortError' && setForecast({ error }))
      api
        .classifyRisk({ capacity_history_ah: history.slice(-1000), first_cycle_index: records[0].cycle_index }, { signal: controller.signal })
        .then((data) => setRisk({ data }))
        .catch((error) => error.name !== 'AbortError' && setRisk({ error }))
    }, 220)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [records, originIndex, horizon])

  const windowStart = range === 'all' ? 0 : Math.max(0, records.length - Number(range))
  const realised = useMemo(() => {
    if (!forecast.data) return null
    const pairs = forecast.data.forecast_capacity_ah
      .map((f, i) => ({ f, t: forecast.data!.trend_sensitivity_forecast_ah[i], actual: records[originIndex + 1 + i]?.measured_capacity_ah }))
      .filter((p) => p.actual != null)
    if (!pairs.length) return null
    return { n: pairs.length, forecastMae: mean(pairs.map((p) => Math.abs(p.f - p.actual!))), trendMae: mean(pairs.map((p) => Math.abs(p.t - p.actual!))) }
  }, [forecast.data, records, originIndex])

  const setCell = (id: string) => {
    const next = new URLSearchParams(params)
    next.set('cell', id)
    setParams(next, { replace: true })
  }

  if (histories.status === 'error') return <ErrorState error={histories.error} onRetry={histories.refetch} />

  const originRecord = records[originIndex]
  const validation = info.data?.training_manifest.forecast_chronological_validation

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        {histories.data ? (
          <Segmented size="md" label="NASA cell" value={cellId} onChange={setCell} options={histories.data.map((h) => ({ value: h.battery_id, label: h.battery_id }))} />
        ) : (
          <Skeleton className="h-9 w-72" />
        )}
        <Segmented<Range> size="md" label="Range" value={range} onChange={setRange} options={[{ value: 'all', label: 'All checkpoints' }, { value: '100', label: 'Last 100' }, { value: '50', label: 'Last 50' }]} />
        <SourceTag source="nasa" />
        <span className="ml-auto inline-flex items-center gap-1.5 text-[12px] text-fg-muted">
          <AlertTriangle className="size-3.5 text-amber" aria-hidden /> Forecasts and RUL are experimental trend projections
        </span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Panel title="Capacity versus checkpoint" description="Solid cyan is measured. Dashed lime is the experimental forecast from the origin. Faded cyan shows what was measured afterwards. Click the chart to move the origin." className="min-h-[520px]">
          {cell ? (
            <div className="flex h-[440px] flex-col">
              <ForecastChart
                records={records}
                origin={originIndex}
                forecast={forecast.data}
                eol={eol}
                windowStart={windowStart}
                onHoverCheckpoint={setHoverCycle}
                onPickCheckpoint={(cycle) => {
                  const i = records.findIndex((r) => r.cycle_index >= cycle)
                  if (i >= 0) setOrigin(Math.min(records.length - 1, Math.max(5, i)))
                }}
              />
            </div>
          ) : (
            <ChartSkeleton className="h-[440px]" />
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          <CellAtCheckpoint records={records} hoverCycle={hoverCycle} originIndex={originIndex} forecast={forecast.data} rated={cell?.rated_capacity_ah ?? 2} eol={eol} />
          <Panel title="Forecast setup">
            {originRecord ? (
              <div className="flex flex-col gap-4">
                <div>
                  <div className="flex items-baseline justify-between text-[12.5px]">
                    <label htmlFor="origin" className="text-fg-muted">Forecast from checkpoint</label>
                    <span className="font-mono text-fg">{originRecord.cycle_index}</span>
                  </div>
                  <input id="origin" type="range" min={5} max={records.length - 1} value={originIndex} onChange={(e) => setOrigin(Number(e.target.value))} className="mt-2 w-full accent-[#00D5E8]" />
                  <p className="mt-1 text-[11.5px] text-fg-faint">Uses the {originIndex + 1} measured capacities up to this point.</p>
                </div>
                <div>
                  <p className="text-[12.5px] text-fg-muted">Horizon, in checkpoints ahead</p>
                  <div className="mt-2">
                    <Segmented label="Horizon" value={String(horizon)} onChange={(v) => setHorizon(Number(v))} options={HORIZONS.map((h) => ({ value: String(h), label: String(h) }))} />
                  </div>
                </div>
              </div>
            ) : (
              <Skeleton className="h-28" />
            )}
          </Panel>

          <Panel title="Forecast result" meta={<SourceTag source="model" />}>
            {forecast.error ? (
              <ErrorState compact error={forecast.error} />
            ) : forecast.data ? (
              <div className="flex flex-col gap-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12px]">
                  <div>
                    <dt className="text-fg-muted">Projected RUL</dt>
                    <dd className="mt-1 font-display text-[24px] font-medium leading-none tabular">
                      {forecast.data.rul_checkpoints ?? '—'}
                      {forecast.data.rul_checkpoints != null && <span className="ml-1 font-mono text-[11px] text-fg-muted">checkpoints</span>}
                    </dd>
                  </div>
                  <div><dt className="text-fg-muted">Trend slope</dt><dd className="mt-1 font-mono text-[14px]">{fmt.num(forecast.data.trend_ah_per_checkpoint * 1000, 2)} mAh/ckpt</dd></div>
                  <div><dt className="text-fg-muted">Method</dt><dd className="mt-1 font-mono text-[12.5px]">{forecast.data.forecast_method}</dd></div>
                  <div><dt className="text-fg-muted">Status</dt><dd className="mt-1 font-mono text-[12.5px]">{forecast.data.rul_status.replaceAll('_', ' ')}</dd></div>
                </dl>
                {realised && (
                  <div className="rounded-[9px] border border-white/6 bg-ink-950/60 p-3">
                    <p className="text-[12px] text-fg-muted">Against the next {realised.n} measured checkpoints</p>
                    <dl className="mt-2 grid grid-cols-2 gap-3 text-[12px]">
                      <div><dt className="text-fg-faint">Forecast MAE</dt><dd className="mt-0.5 font-mono text-[13.5px] text-lime">{fmt.ah(realised.forecastMae, 4)}</dd></div>
                      <div><dt className="text-fg-faint">Trend MAE</dt><dd className="mt-0.5 font-mono text-[13.5px]">{fmt.ah(realised.trendMae, 4)}</dd></div>
                    </dl>
                    <p className="mt-2 text-[11px] leading-4 text-fg-faint">One origin on one cell. See the chronological validation below for the aggregate result.</p>
                  </div>
                )}
                <p className="text-[11.5px] leading-4 text-fg-faint">RUL counts checkpoints until the linear trend reaches {forecast.data.end_of_life_capacity_ah} Ah. {forecast.data.disclaimer}</p>
              </div>
            ) : (
              <Skeleton className="h-36" />
            )}
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="State of health trajectory" description="Measured capacity divided by the 2 Ah rating." meta={<SourceTag source="nasa" />} bodyClassName="h-[260px] pt-2">
          {histories.data ? (
            <MiniSeries
              lines={histories.data.map((h, i) => ({ name: h.battery_id, color: h.battery_id === cellId ? cellColor(h.battery_id, i) : `${cellColor(h.battery_id, i)}55`, data: h.records.map((r) => [r.cycle_index, r.soh_pct] as [number, number]) }))}
              unit="%"
              digits={1}
              xLabel="Checkpoint"
              ariaLabel="State of health trajectories for all NASA cells"
            />
          ) : (
            <ChartSkeleton className="h-full" />
          )}
        </Panel>
        <Panel title="Future capacity-loss risk" description={`Probability that capacity falls more than 5% within five checkpoints of the origin.`} meta={<Badge tone="amber">Experimental</Badge>}>
          {risk.error ? (
            <ErrorState compact error={risk.error} />
          ) : risk.data ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[12px] text-fg-muted">Probability, elevated class</p>
                  <p className="mt-1 font-display text-[32px] font-medium leading-none tabular">{fmt.pct(risk.data.probability_elevated * 100, 1)}</p>
                </div>
                <Badge tone={risk.data.label === 'elevated' ? 'amber' : 'neutral'}>{risk.data.label === 'elevated' ? 'Elevated' : 'Not elevated'}</Badge>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink-950">
                <div className="h-full rounded-full" style={{ width: `${risk.data.probability_elevated * 100}%`, background: chartColors.warning }} />
              </div>
              {risk.data.validation_warning && <p className="text-[12px] leading-5 text-amber">{risk.data.validation_warning}.</p>}
              <p className="text-[11.5px] leading-4 text-fg-faint">
                Held-out precision {fmt.num(risk.data.grouped_validation.precision, 3)} and recall {fmt.num(risk.data.grouped_validation.recall, 3)} on {risk.data.grouped_validation.positive_labels} positive labels. {risk.data.disclaimer}
              </p>
            </div>
          ) : (
            <Skeleton className="h-32" />
          )}
        </Panel>
      </div>

      {validation && (
        <Panel title="How the forecast was evaluated" meta={<SourceTag source="nasa" />}>
          <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
            <p className="text-[13.5px] leading-6 text-fg-muted">
              Each cell's history was split at 80%. From every later checkpoint, both methods forecast {validation.horizon_checkpoints} checkpoints ahead and were compared with the measured value, giving {validation.holdout_observations} holdout forecasts. The method with the lower error became the API default.
            </p>
            <table className="w-full text-left text-[13px]">
              <thead className="text-[12px] text-fg-muted"><tr className="border-b border-white/8"><th className="py-2 font-normal">Method</th><th className="py-2 text-right font-normal">MAE</th><th className="py-2 text-right font-normal">RMSE</th></tr></thead>
              <tbody className="font-mono tabular">
                <tr className="border-b border-white/6"><td className="py-2.5 font-sans">Persistence {info.data?.training_manifest.forecast_method === 'persistence' && <Badge tone="lime" className="ml-1.5">Selected</Badge>}</td><td className="py-2.5 text-right">{fmt.ah(validation.persistence_mae_ah, 4)}</td><td className="py-2.5 text-right">{fmt.ah(validation.persistence_rmse_ah, 4)}</td></tr>
                <tr><td className="py-2.5 font-sans">Linear trend {info.data?.training_manifest.forecast_method === 'linear_trend' && <Badge tone="lime" className="ml-1.5">Selected</Badge>}</td><td className="py-2.5 text-right">{fmt.ah(validation.trend_mae_ah, 4)}</td><td className="py-2.5 text-right">{fmt.ah(validation.trend_rmse_ah, 4)}</td></tr>
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <EstimateForm />
    </div>
  )
}

/** A 3D cell filled to the measured capacity at the hovered checkpoint, or at the forecast origin. */
function CellAtCheckpoint({ records, hoverCycle, originIndex, forecast, rated, eol }: { records: NasaCheckpoint[]; hoverCycle: number | null; originIndex: number; forecast?: ForecastResponse; rated: number; eol: number }) {
  const origin = records[originIndex]
  const hovered = hoverCycle != null ? records.find((r) => r.cycle_index === hoverCycle) : undefined
  const record = hovered ?? origin
  if (!record) return <Skeleton className="h-[300px]" />
  const step = record.cycle_index - origin.cycle_index
  const forecastValue = forecast && step >= 1 ? forecast.forecast_capacity_ah[step - 1] : undefined
  const level = record.measured_capacity_ah / rated
  return (
    <Panel
      title={hovered ? `Checkpoint ${record.cycle_index}` : `At the origin, checkpoint ${record.cycle_index}`}
      description={hovered ? 'Following your pointer on the chart.' : 'Hover the chart to follow a checkpoint.'}
      meta={<SourceTag source="nasa" detail="measured" />}
      bodyClassName="pt-2"
    >
      <div className="relative h-[200px] overflow-hidden rounded-[10px] bg-[radial-gradient(ellipse_at_50%_40%,#15232a,transparent_70%)]">
        <Suspense fallback={<div className="grid h-full place-items-center"><CellIllustration level={level} className="h-40" /></div>}>
          <CellStage level={level} autoRotate={false} />
        </Suspense>
        <div className="pointer-events-none absolute left-3 top-3">
          <p className="font-display text-[28px] font-medium leading-none tracking-[-0.04em] tabular">{fmt.ah(record.measured_capacity_ah)}</p>
          <p className="mt-1 text-[11.5px] text-fg-muted">{step > 0 ? 'measured after the origin' : 'measured'}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-[12px]">
        <div><dt className="text-fg-muted">SOH</dt><dd className="mt-0.5 font-mono text-[13.5px] tabular">{fmt.pct(record.soh_pct)}</dd></div>
        <div>
          <dt className="text-fg-muted">{forecastValue != null ? 'Forecast here' : 'Lab EOL margin'}</dt>
          <dd className="mt-0.5 font-mono text-[13.5px] tabular">
            {forecastValue != null ? <span className="text-lime">{fmt.ah(forecastValue)}</span> : `${record.measured_capacity_ah - eol >= 0 ? '+' : ''}${fmt.ah(record.measured_capacity_ah - eol)}`}
          </dd>
        </div>
      </dl>
    </Panel>
  )
}
