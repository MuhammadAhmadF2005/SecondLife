import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, CircleCheck, CircleDashed, CircleX } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Stat } from '@/components/ui/Stat'
import { SourceTag } from '@/components/ui/SourceTag'
import { Badge } from '@/components/ui/Badge'
import { Segmented } from '@/components/ui/Controls'
import { ErrorState } from '@/components/ui/States'
import { ChartSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { MiniSeries } from '@/components/ui/MiniSeries'
import { CapacityChart } from '@/components/charts/CapacityChart'
import { Chart } from '@/components/charts/LazyChart'
import { baseAxis, baseTooltip, chartColors, fontMono } from '@/components/charts/theme'
import { CellIllustration } from '@/components/three/CellIllustration'
import { useNasaHistories, cellColor } from '@/lib/hooks/useNasaHistories'
import { useDataSummary, useLocalClusters, useLocalProfiles, useLocalRules, useModelInfo } from '@/lib/hooks/useData'
import { useApiStatus } from '@/lib/apiStatus'
import { localInsights, modelInsights, nasaInsights } from '@/lib/insights'
import { DOCUMENTED } from '@/lib/facts'
import { fmt, SUBSET_LABEL } from '@/lib/format'
import { cn } from '@/lib/cn'

const CellStage = lazy(() => import('@/components/three/CellStage'))

export default function OverviewPage() {
  const histories = useNasaHistories()
  const [cellId, setCellId] = useState('B0005')
  const cell = histories.data?.find((h) => h.battery_id === cellId) ?? histories.data?.[0]
  const last = cell?.records[cell.records.length - 1]

  return (
    <div className="flex flex-col gap-5">
      <DatasetStrip />

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <Panel
          title="Capacity degradation"
          description="Measured discharge capacity at each checkpoint. Drag the slider, or hold Shift and scroll, to zoom."
          meta={<SourceTag source="nasa" detail="measured" />}
          className="min-h-[440px]"
        >
          {histories.status === 'error' ? (
            <ErrorState error={histories.error} onRetry={histories.refetch} />
          ) : histories.data ? (
            <CapacityChart histories={histories.data} />
          ) : (
            <ChartSkeleton className="h-80" />
          )}
        </Panel>

        <Panel
          title="Cell state"
          description="Latest measured state of health of the selected NASA cell."
          meta={<SourceTag source="nasa" />}
          bodyClassName="flex flex-col"
        >
          {histories.data && (
            <Segmented label="Cell" value={cell?.battery_id ?? cellId} onChange={setCellId} options={histories.data.map((h) => ({ value: h.battery_id, label: h.battery_id }))} />
          )}
          <div className="relative mt-3 min-h-[260px] flex-1 overflow-hidden rounded-[10px] bg-[radial-gradient(ellipse_at_50%_40%,#15232a,transparent_70%)]">
            {last ? (
              <Suspense fallback={<div className="grid h-full place-items-center"><CellIllustration level={last.soh_pct / 100} className="h-48" /></div>}>
                <CellStage level={last.soh_pct / 100} />
              </Suspense>
            ) : (
              <Skeleton className="absolute inset-6" />
            )}
            {last && (
              <div className="pointer-events-none absolute left-3 top-3">
                <p className="font-display text-[34px] font-medium leading-none tracking-[-0.04em] tabular">{fmt.pct(last.soh_pct)}</p>
                <p className="mt-1 text-[12px] text-fg-muted">SOH at checkpoint {last.cycle_index}</p>
              </div>
            )}
          </div>
          {cell && last && (
            <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-white/6 pt-4 text-[12px]">
              <div><dt className="text-fg-muted">First</dt><dd className="mt-1 font-mono text-[13.5px] tabular">{fmt.ah(cell.records[0].measured_capacity_ah)}</dd></div>
              <div><dt className="text-fg-muted">Latest</dt><dd className="mt-1 font-mono text-[13.5px] tabular">{fmt.ah(last.measured_capacity_ah)}</dd></div>
              <div>
                <dt className="text-fg-muted">Checkpoints</dt>
                <dd className="mt-1 font-mono text-[13.5px] tabular">{cell.records.length}</dd>
              </div>
            </dl>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <TrendPanel kind="temperature" cellId={cell?.battery_id} />
        <TrendPanel kind="voltage" cellId={cell?.battery_id} />
        <PackThermalPanel />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.25fr_0.9fr]">
        <ClusterPanel />
        <InsightsPanel />
        <StatusPanel />
      </div>
    </div>
  )
}

function DatasetStrip() {
  const summary = useDataSummary()
  const status = useApiStatus()
  const models = status.health?.supervised_models
  const local = summary.data?.local.documented
  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <section className="surface p-5" aria-label="Local dataset figures">
        <GroupHeader source="local" title="Local accelerated-life packs" note="Documented in the dataset audit" />
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Stat label="Battery packs" value={local?.battery_packs ?? DOCUMENTED.local.packs} note="Regular, recommissioned and second-life" />
          <Stat label="Raw telemetry rows" value={local?.raw_rows ?? DOCUMENTED.local.rawRows} note="From the original CSV files" />
          <Stat label="Processed episodes" value={local?.processed_episodes ?? DOCUMENTED.local.episodes} note="No capacity or SOH labels" />
        </div>
      </section>
      <section className="surface p-5" aria-label="NASA dataset figures">
        <GroupHeader source="nasa" title="NASA PCoE cells" note={models?.capacity_observations ? 'From the training manifest' : 'Documented'} />
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Stat label="Cells" value={summary.data?.nasa.battery_ids.length || DOCUMENTED.nasa.cells} note="One lab protocol, 24 °C" />
          <Stat
            label="Capacity observations"
            value={models?.capacity_observations || summary.data?.nasa.capacity_observations || DOCUMENTED.nasa.capacityObservations}
            note="Measured at every discharge"
          />
        </div>
      </section>
    </div>
  )
}

function GroupHeader({ source, title, note }: { source: 'local' | 'nasa'; title: string; note: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/6 pb-3">
      <div className="flex items-center gap-2">
        <SourceTag source={source} />
        <span className="text-[13px] font-medium text-fg">{title}</span>
      </div>
      <span className="text-[12px] text-fg-faint">{note}</span>
    </div>
  )
}

function TrendPanel({ kind, cellId }: { kind: 'temperature' | 'voltage'; cellId?: string }) {
  const histories = useNasaHistories()
  const cell = histories.data?.find((h) => h.battery_id === cellId)
  const lines = useMemo(() => {
    if (!cell) return []
    const color = cellColor(cell.battery_id)
    return kind === 'temperature'
      ? [
          { name: 'Peak', color: chartColors.warning, data: cell.records.map((r) => [r.cycle_index, r.discharge_temperature_max_c] as [number, number]) },
          { name: 'Mean', color, area: true, data: cell.records.map((r) => [r.cycle_index, r.discharge_temperature_mean_c] as [number, number]) },
        ]
      : [
          { name: 'Mean', color, area: true, data: cell.records.map((r) => [r.cycle_index, r.discharge_voltage_mean_v] as [number, number]) },
          { name: 'Minimum', color: '#8B9AA3', data: cell.records.map((r) => [r.cycle_index, r.discharge_voltage_min_v] as [number, number]) },
        ]
  }, [cell, kind])
  return (
    <Panel
      title={kind === 'temperature' ? 'Discharge temperature' : 'Discharge voltage'}
      description={cell ? `${cell.battery_id}, per checkpoint` : 'Per checkpoint'}
      meta={<SourceTag source="nasa" />}
      className="min-h-[300px]"
      bodyClassName="pt-2 h-[230px]"
    >
      {histories.status === 'error' ? (
        <ErrorState compact error={histories.error} />
      ) : cell ? (
        <MiniSeries
          lines={lines}
          unit={kind === 'temperature' ? '°C' : 'V'}
          digits={kind === 'temperature' ? 1 : 3}
          xLabel="Checkpoint"
          ariaLabel={`${kind} per discharge checkpoint for ${cell.battery_id}`}
        />
      ) : (
        <ChartSkeleton className="h-full" />
      )}
    </Panel>
  )
}

const SUBSET_COLORS: Record<string, string> = { regular: '#00D5E8', recommissioned: '#9C8CFF', second_life: '#B8F36A' }

function PackThermalPanel() {
  const profiles = useLocalProfiles()
  const option = useMemo(() => {
    const ps = profiles.data?.profiles ?? []
    const subsets = [...new Set(ps.map((p) => p.subset))]
    return {
      grid: { left: 44, right: 12, top: 10, bottom: 34 },
      tooltip: {
        ...baseTooltip,
        formatter: (p: { data: { id: string; subset: string; value: [number, number] } }) =>
          `<span style="font-family:${fontMono}">${p.data.id}</span> <span style="color:#8B9AA3">${SUBSET_LABEL[p.data.subset]}</span><br/>${p.data.value[0].toFixed(2)} V · ${p.data.value[1].toFixed(1)} °C`,
      },
      xAxis: { ...baseAxis('Charger voltage (V)'), type: 'value', scale: true, nameGap: 22 },
      yAxis: { ...baseAxis(), type: 'value', scale: true },
      series: subsets.map((s) => ({
        name: SUBSET_LABEL[s],
        type: 'scatter',
        symbolSize: 9,
        itemStyle: { color: SUBSET_COLORS[s], opacity: 0.9, borderColor: '#0B0F12', borderWidth: 1 },
        data: ps
          .filter((p) => p.subset === s && p.charger_voltage_v_mean != null && p.battery_temperature_c_mean != null)
          .map((p) => ({ id: p.battery_id, subset: p.subset, value: [p.charger_voltage_v_mean, p.battery_temperature_c_mean] })),
      })),
    }
  }, [profiles.data])
  return (
    <Panel title="Pack voltage and temperature" description="Median per pack, °C against volts" meta={<SourceTag source="local" />} className="min-h-[300px]" bodyClassName="pt-2 min-h-[230px]">
      {profiles.status === 'error' ? (
        <ErrorState compact error={profiles.error} onRetry={profiles.refetch} />
      ) : profiles.data ? (
        <div className="flex h-[230px] flex-col">
          <div className="flex gap-3 text-[11.5px] text-fg-muted">
            {Object.entries(SUBSET_COLORS).map(([k, c]) => (
              <span key={k} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: c }} />{SUBSET_LABEL[k]}</span>
            ))}
          </div>
          <div className="min-h-0 flex-1"><Chart option={option} ariaLabel="Median charger voltage against battery temperature for each local pack" /></div>
        </div>
      ) : (
        <ChartSkeleton className="h-full" />
      )}
    </Panel>
  )
}

function ClusterPanel() {
  const clusters = useLocalClusters()
  const data = clusters.data
  const total = data?.clusters.reduce((n, c) => n + c.episode_count, 0) ?? 0
  return (
    <Panel title="Operating patterns" description="K-Means clusters of processed episodes" meta={<SourceTag source="local" />} actions={<PanelLink to="/app/analytics" />}>
      {clusters.status === 'error' ? (
        <ErrorState compact error={clusters.error} onRetry={clusters.refetch} />
      ) : data ? (
        <div className="flex flex-col gap-4">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-ink-950">
            {data.clusters.map((c) => (
              <div key={c.cluster} style={{ width: `${(c.episode_count / total) * 100}%`, background: chartColors.series[c.cluster] }} title={`Cluster ${c.cluster}`} />
            ))}
          </div>
          <ul className="flex flex-col gap-2.5">
            {data.clusters.map((c) => (
              <li key={c.cluster} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
                  <span className="size-2 rounded-sm" style={{ background: chartColors.series[c.cluster] }} />
                  Cluster {c.cluster}
                </span>
                <span className="font-mono text-[12px] text-fg-muted tabular">
                  {c.episode_count} ep · {c.battery_count} packs · {fmt.num(c.battery_temperature_c_mean, 1)} °C
                </span>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-2 gap-3 border-t border-white/6 pt-3 text-[12px]">
            <div><dt className="text-fg-muted">Silhouette</dt><dd className="mt-1 font-mono text-[13px]">{fmt.num(data.metrics.silhouette, 4)}</dd></div>
            <div><dt className="text-fg-muted">Davies–Bouldin</dt><dd className="mt-1 font-mono text-[13px]">{fmt.num(data.metrics.davies_bouldin, 4)}</dd></div>
          </dl>
        </div>
      ) : (
        <Skeleton className="h-40" />
      )}
    </Panel>
  )
}

function InsightsPanel() {
  const histories = useNasaHistories()
  const info = useModelInfo()
  const profiles = useLocalProfiles()
  const clusters = useLocalClusters()
  const rules = useLocalRules()
  const insights = useMemo(
    () => [
      ...nasaInsights(histories.data ?? []).slice(0, 2),
      ...localInsights(profiles.data, clusters.data, rules.data?.rules).slice(0, 1),
      ...(info.data ? modelInsights(info.data).slice(0, 1) : []),
    ],
    [histories.data, info.data, profiles.data, clusters.data, rules.data],
  )
  const loading = histories.status === 'loading' || info.status === 'loading'
  return (
    <Panel title="Research insights" description="Derived from data and model outputs; open one for its evidence" actions={<PanelLink to="/app/insights" />}>
      {loading && !insights.length ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : insights.length ? (
        <ul className="-mx-2 flex flex-col">
          {insights.map((insight) => (
            <li key={insight.id}>
              <Link to={`/app/insights#${insight.id}`} className="group flex flex-col gap-1 rounded-md px-2 py-2.5 transition-colors hover:bg-white/[0.03]">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-fg group-hover:text-cyan">{insight.title}</span>
                  <SourceTag source={insight.source} />
                </span>
                <span className="line-clamp-2 text-[12.5px] leading-5 text-fg-muted">{insight.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-fg-muted">No insights yet. Generate the analysis artifacts to see findings here.</p>
      )}
    </Panel>
  )
}

function StatusPanel() {
  const status = useApiStatus()
  const summary = useDataSummary()
  const models = status.health?.supervised_models
  const rows: { label: string; state: 'ok' | 'missing' | 'unknown'; detail: string }[] = [
    { label: 'API', state: status.state === 'online' ? 'ok' : status.state === 'offline' ? 'missing' : 'unknown', detail: status.health?.model_version ?? '—' },
    { label: 'Capacity model', state: models ? (models.capacity_model_loaded ? 'ok' : 'missing') : 'unknown', detail: 'NASA PCoE' },
    { label: 'Risk model', state: models ? (models.risk_model_loaded ? 'ok' : 'missing') : 'unknown', detail: 'Experimental' },
    { label: 'NASA checkpoints', state: summary.data ? (summary.data.nasa.artifacts['nasa_cycles.csv'] ? 'ok' : 'missing') : 'unknown', detail: 'nasa_cycles.csv' },
    { label: 'Pack profiles', state: status.health ? (status.health.profiles_loaded ? 'ok' : 'missing') : 'unknown', detail: `${status.health?.profiles_loaded ?? 0} loaded` },
    { label: 'Clusters and PCA', state: summary.data ? (summary.data.local.artifacts['cluster_profiles.csv'] ? 'ok' : 'missing') : 'unknown', detail: 'unsupervised' },
  ]
  return (
    <Panel title="Services and artifacts" actions={<PanelLink to="/app/pipeline" />}>
      <ul className="flex flex-col gap-2.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="inline-flex items-center gap-2">
              {row.state === 'ok' ? <CircleCheck className="size-4 text-lime" aria-label="Available" /> : row.state === 'missing' ? <CircleX className="size-4 text-amber" aria-label="Missing" /> : <CircleDashed className="size-4 text-fg-faint" aria-label="Unknown" />}
              {row.label}
            </span>
            <span className={cn('font-mono text-[11.5px]', row.state === 'missing' ? 'text-amber' : 'text-fg-faint')}>{row.state === 'missing' ? 'Not generated' : row.detail}</span>
          </li>
        ))}
      </ul>
      {models && !models.capacity_model_loaded && <Badge tone="amber" className="mt-4">Run scripts/train_nasa_models.py</Badge>}
    </Panel>
  )
}

function PanelLink({ to }: { to: string }) {
  return (
    <Link to={to} className="rounded-md p-1 text-fg-faint transition-colors hover:bg-white/5 hover:text-cyan" aria-label="Open full view">
      <ArrowUpRight className="size-4" />
    </Link>
  )
}
