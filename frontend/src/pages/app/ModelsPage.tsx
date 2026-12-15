import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Badge } from '@/components/ui/Badge'
import { SourceTag } from '@/components/ui/SourceTag'
import { Skeleton } from '@/components/ui/Skeleton'
import { Chart } from '@/components/charts/LazyChart'
import { baseAxis, baseTooltip, chartColors, fontMono } from '@/components/charts/theme'
import { useModelInfo } from '@/lib/hooks/useData'
import type { ForecastValidation, RegressionMetrics, RiskValidation, TrainingManifest } from '@/lib/api/types'
import { DOCUMENTED } from '@/lib/facts'
import { CAPACITY_FEATURE_META, fmt } from '@/lib/format'

const MODEL_LABEL: Record<string, string> = { linear_regression: 'Linear regression', random_forest: 'Random forest', mean_baseline: 'Training-fold mean' }

/** Falls back to the figures documented in the project report when artifacts are absent. */
function useMetrics() {
  const info = useModelInfo()
  const m = info.data?.training_manifest as Partial<TrainingManifest> | undefined
  const live = !!m?.capacity_grouped_validation
  const capacity: Record<string, RegressionMetrics> = live
    ? m!.capacity_grouped_validation!
    : {
        linear_regression: { mae_ah: DOCUMENTED.capacity.linear.mae, rmse_ah: DOCUMENTED.capacity.linear.rmse, r2: DOCUMENTED.capacity.linear.r2 },
        random_forest: { mae_ah: DOCUMENTED.capacity.forest.mae, rmse_ah: DOCUMENTED.capacity.forest.rmse, r2: DOCUMENTED.capacity.forest.r2 },
        mean_baseline: { mae_ah: DOCUMENTED.capacity.baseline.mae, rmse_ah: DOCUMENTED.capacity.baseline.rmse, r2: DOCUMENTED.capacity.baseline.r2 },
      }
  const forecast: ForecastValidation = live && m!.forecast_chronological_validation
    ? m!.forecast_chronological_validation
    : { horizon_checkpoints: 5, holdout_observations: DOCUMENTED.forecast.holdout, persistence_mae_ah: DOCUMENTED.forecast.persistenceMae, trend_mae_ah: DOCUMENTED.forecast.trendMae, persistence_rmse_ah: NaN, trend_rmse_ah: NaN }
  const risk: Partial<RiskValidation> = live && m!.risk_grouped_validation
    ? m!.risk_grouped_validation
    : { precision: DOCUMENTED.risk.precision, recall: DOCUMENTED.risk.recall, f1: DOCUMENTED.risk.f1, pr_auc: DOCUMENTED.risk.prAuc, positive_labels: DOCUMENTED.risk.positives, observations: DOCUMENTED.risk.examples, battery_groups: 4 }
  return { info, manifest: m, live, capacity, forecast, risk, selected: m?.capacity_model ?? 'linear_regression' }
}

export default function ModelsPage() {
  const { info, manifest, live, capacity, forecast, risk, selected } = useMetrics()
  const source = live ? 'nasa' : 'documented'
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3 rounded-[12px] border border-amber/25 bg-amber-dim/50 px-4 py-3">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
        <p className="max-w-[110ch] text-[13px] leading-5 text-fg-muted">
          <span className="text-fg">All supervised results come from four NASA cells tested under one laboratory protocol.</span> Validation holds one cell out at a time, so these numbers show how well the models transfer between near-identical cells. They do not show performance on field batteries, other chemistries or the local packs.
        </p>
      </div>
      {!live && info.status !== 'loading' && (
        <p className="text-[12.5px] text-fg-muted">Model artifacts are not loaded, so the figures below are the results documented in the project report.</p>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <CapacityPanel capacity={capacity} selected={selected} source={source} loading={info.status === 'loading'} />
        <ForecastPanel forecast={forecast} method={manifest?.forecast_method ?? 'persistence'} source={source} />
      </div>
      <RiskPanel risk={risk} source={source} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Validation methodology" meta={<SourceTag source={source} />}>
          <dl className="flex flex-col gap-4 text-[13.5px] leading-6">
            <div><dt className="text-fg">Capacity and risk models</dt><dd className="text-fg-muted">{manifest?.validation_strategy ?? 'Leave-one-battery-out for regression and classification'}. With four cells there are four folds, and each score is pooled over the held-out predictions.</dd></div>
            <div><dt className="text-fg">Forecasting</dt><dd className="text-fg-muted">Chronological split at 80% of each cell history, forecasting {forecast.horizon_checkpoints} checkpoints ahead from every later point.</dd></div>
            <div><dt className="text-fg">Input guards</dt><dd className="text-fg-muted">The API rejects measurements or estimates outside the training ranges instead of extrapolating.</dd></div>
          </dl>
        </Panel>
        <Panel title="Known limitations" meta={<SourceTag source={source} />}>
          <ul className="flex list-disc flex-col gap-2 pl-4 text-[13.5px] leading-6 text-fg-muted">
            {(manifest?.limitations ?? [
              'Only four cells under one laboratory protocol; performance may not generalize to other cells or operating conditions.',
              'The risk label is scarce and is not a safety threshold.',
              'No reuse-suitability or safety labels are present.',
            ]).map((l) => <li key={l}>{l}</li>)}
          </ul>
        </Panel>
      </div>
      {manifest?.capacity_feature_ranges && <TrainingDomain ranges={manifest.capacity_feature_ranges} />}
    </div>
  )
}

function CapacityPanel({ capacity, selected, source, loading }: { capacity: Record<string, RegressionMetrics>; selected: string; source: 'nasa' | 'documented'; loading: boolean }) {
  const entries = Object.entries(capacity).sort((a, b) => a[1].mae_ah - b[1].mae_ah)
  const option = useMemo(
    () => ({
      grid: { left: 130, right: 70, top: 8, bottom: 36 },
      tooltip: { ...baseTooltip, valueFormatter: (v: number) => fmt.ah(v, 4) },
      xAxis: { ...baseAxis('Held-out MAE (Ah)'), nameGap: 24, type: 'value' },
      yAxis: { type: 'category', inverse: true, data: entries.map(([k]) => MODEL_LABEL[k] ?? k), axisLabel: { color: chartColors.label, fontSize: 12 }, axisLine: { show: false }, axisTick: { show: false } },
      series: [{
        type: 'bar',
        barWidth: 14,
        data: entries.map(([k, v]) => ({ value: v.mae_ah, itemStyle: { color: k === selected ? chartColors.predicted : k === 'mean_baseline' ? '#3a4850' : '#5d6b73', borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', color: chartColors.text, fontFamily: fontMono, fontSize: 11, formatter: (p: { value: number }) => p.value.toFixed(4) },
      }],
    }),
    [entries, selected],
  )
  return (
    <Panel title="Capacity regression" description="Leave-one-cell-out error. Lower is better." meta={<SourceTag source={source} />}>
      {loading ? <Skeleton className="h-64" /> : (
        <>
          <div className="mb-2 h-[170px]"><Chart option={option} ariaLabel="Capacity regression MAE by model" /></div>
          <table className="mt-4 w-full text-left text-[13px]">
            <thead className="text-[12px] text-fg-muted"><tr className="border-b border-white/8"><th className="py-2 font-normal">Model</th><th className="py-2 text-right font-normal">MAE</th><th className="py-2 text-right font-normal">RMSE</th><th className="py-2 text-right font-normal">R²</th></tr></thead>
            <tbody className="font-mono tabular">
              {entries.map(([k, v]) => (
                <tr key={k} className="border-b border-white/6 last:border-0">
                  <td className="py-2.5 font-sans">{MODEL_LABEL[k] ?? k} {k === selected && <Badge tone="lime" className="ml-1.5">Selected</Badge>}</td>
                  <td className="py-2.5 text-right">{v.mae_ah.toFixed(4)} Ah</td>
                  <td className="py-2.5 text-right">{v.rmse_ah.toFixed(4)} Ah</td>
                  <td className="py-2.5 text-right">{v.r2.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[12px] leading-5 text-fg-faint">
            The high R² reflects four cells with the same chemistry, load and 24 °C ambient temperature. It is not a guarantee of real-world accuracy.
          </p>
        </>
      )}
    </Panel>
  )
}

function ForecastPanel({ forecast, method, source }: { forecast: ForecastValidation; method: string; source: 'nasa' | 'documented' }) {
  const rows = [
    { key: 'persistence', label: 'Persistence', mae: forecast.persistence_mae_ah, rmse: forecast.persistence_rmse_ah },
    { key: 'linear_trend', label: 'Linear trend', mae: forecast.trend_mae_ah, rmse: forecast.trend_rmse_ah },
  ]
  const max = Math.max(...rows.map((r) => r.mae))
  return (
    <Panel title="Forecast comparison" description={`${forecast.holdout_observations} chronological holdout forecasts, ${forecast.horizon_checkpoints} checkpoints ahead.`} meta={<SourceTag source={source} />}>
      <div className="flex flex-col gap-5">
        {rows.map((r) => (
          <div key={r.key}>
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="text-fg">{r.label} {r.key === method && <Badge tone="lime" className="ml-1.5">Selected</Badge>}</span>
              <span className="font-mono tabular">{fmt.ah(r.mae, 4)}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-950">
              <div className="h-full rounded-full" style={{ width: `${(r.mae / max) * 100}%`, background: r.key === method ? chartColors.predicted : '#5d6b73' }} />
            </div>
            {!Number.isNaN(r.rmse) && <p className="mt-1.5 font-mono text-[11.5px] text-fg-faint">RMSE {fmt.ah(r.rmse, 4)}</p>}
          </div>
        ))}
        <p className="text-[12.5px] leading-5 text-fg-muted">
          Simply repeating the last measured capacity beat a fitted trend. Recoveries after rest periods make short-term trends noisy, so a straight line overshoots.
        </p>
      </div>
    </Panel>
  )
}

function RiskPanel({ risk, source }: { risk: Partial<RiskValidation>; source: 'nasa' | 'documented' }) {
  const positives = risk.positive_labels ?? 0
  const total = risk.observations ?? 0
  // Counts implied by the reported precision and recall on the pooled held-out predictions.
  const tp = Math.round((risk.recall ?? 0) * positives)
  const predicted = risk.precision ? Math.round(tp / risk.precision) : 0
  const fp = predicted - tp
  const fn = positives - tp
  const tn = total - tp - fp - fn
  const cells = [
    { label: 'Correctly flagged', value: tp, color: '#B8F36A' },
    { label: 'False alarms', value: fp, color: '#F5AD48' },
    { label: 'Missed', value: fn, color: '#FF6B7A' },
    { label: 'Correctly not flagged', value: tn, color: '#33414a' },
  ]
  return (
    <Panel
      title="Future capacity-loss classifier"
      description={risk.label ?? 'Measured capacity decreases by more than 5% within five checkpoints.'}
      meta={<><Badge tone="amber">Experimental</Badge><SourceTag source={source} /></>}
    >
      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.5fr_0.9fr]">
        <dl className="grid grid-cols-2 gap-4">
          {[
            ['Precision', risk.precision],
            ['Recall', risk.recall],
            ['F1', risk.f1],
            ['PR-AUC', risk.pr_auc],
          ].map(([k, v]) => (
            <div key={k as string}>
              <dt className="text-[12px] text-fg-muted">{k}</dt>
              <dd className="mt-1 font-display text-[26px] font-medium leading-none tabular">{fmt.num(v as number, 3)}</dd>
            </div>
          ))}
        </dl>
        <OutcomeDots cells={cells} />
        <div className="rounded-[12px] border border-amber/25 bg-amber-dim/40 p-4">
          <p className="text-[13.5px] font-medium text-amber">Not for operational decisions</p>
          <p className="mt-2 text-[13px] leading-5 text-fg-muted">
            Only {positives} of {total} examples ({fmt.pct((positives / Math.max(1, total)) * 100, 2)}) were positive. Most flagged cases were false alarms. The label is a lab capacity-loss definition, not a safety or failure indicator.
          </p>
        </div>
      </div>
    </Panel>
  )
}

function TrainingDomain({ ranges }: { ranges: TrainingManifest['capacity_feature_ranges'] }) {
  return (
    <Panel title="Training domain" description="Inputs to the capacity model must fall inside these measured ranges." meta={<SourceTag source="nasa" />}>
      <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
        {Object.entries(ranges).map(([k, r]) => {
          const meta = CAPACITY_FEATURE_META[k]
          return (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b border-white/6 py-2 text-[13px]">
              <span className="text-fg-muted">{meta?.label ?? k}</span>
              <span className="font-mono text-[12.5px] tabular">{fmt.num(r.min, meta?.digits ?? 2)} – {fmt.num(r.max, meta?.digits ?? 2)} {meta?.unit}</span>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

/** Every held-out example as one dot, grouped by outcome. Hover a group to isolate it. */
function OutcomeDots({ cells }: { cells: { label: string; value: number; color: string }[] }) {
  const [active, setActive] = useState<string | null>(null)
  const dots = cells.flatMap((c) => Array.from({ length: Math.max(0, c.value) }, () => c))
  return (
    <div>
      <p className="text-[12px] text-fg-muted">{dots.length} held-out examples, one dot each</p>
      <div className="mt-2 flex flex-wrap gap-[3px]" role="img" aria-label="Held-out classifier outcomes" onMouseLeave={() => setActive(null)}>
        {dots.map((c, i) => (
          <span
            key={i}
            onMouseEnter={() => setActive(c.label)}
            className="size-[7px] rounded-full transition-all duration-200"
            style={{ background: c.color, opacity: active && active !== c.label ? 0.12 : 1, transform: active === c.label ? 'scale(1.35)' : undefined }}
          />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-1">
        {cells.map((c) => (
          <li key={c.label}>
            <button
              type="button"
              onMouseEnter={() => setActive(c.label)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(c.label)}
              onBlur={() => setActive(null)}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-[12px] transition-colors ${active === c.label ? 'bg-white/[0.05]' : ''}`}
            >
              <span className="inline-flex items-center gap-2 text-fg-muted"><span className="size-2 rounded-full" style={{ background: c.color }} />{c.label}</span>
              <span className="font-mono tabular">{c.value}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] leading-4 text-fg-faint">Counts derived from the reported precision, recall and label counts; rounded.</p>
    </div>
  )
}
