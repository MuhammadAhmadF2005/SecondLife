import { useMemo, useState } from 'react'
import { Panel } from '@/components/ui/Panel'
import { Segmented } from '@/components/ui/Controls'
import { SourceTag } from '@/components/ui/SourceTag'
import { ErrorState } from '@/components/ui/States'
import { ChartSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { Chart } from '@/components/charts/LazyChart'
import { baseAxis, baseTooltip, chartColors, fontMono, fontSans } from '@/components/charts/theme'
import { useLocalClusters, useLocalPca, useLocalProfiles, useLocalRules } from '@/lib/hooks/useData'
import type { ProfileFeature } from '@/lib/api/types'
import { fmt, PROFILE_FEATURE_META, SUBSET_LABEL } from '@/lib/format'
import { mean, std } from '@/lib/stats'
import { artifactMissing, ClusterQuality, LocalDataNote, PcaVariance, RuleExplainer, SubsetComposition } from '@/components/local/LocalReport'
import { LOCAL_REPORT } from '@/lib/facts'

const FEATURES = Object.keys(PROFILE_FEATURE_META) as ProfileFeature[]
type ColorBy = 'cluster' | 'subset'
const SUBSET_COLORS: Record<string, string> = { regular: '#00D5E8', recommissioned: '#9C8CFF', second_life: '#B8F36A' }

export default function AnalyticsPage() {
  const profiles = useLocalProfiles()
  const clusters = useLocalClusters()
  if (artifactMissing(profiles) && artifactMissing(clusters)) return <AnalyticsFromReport />
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <SourceTag source="local" />
        <p className="text-[13px] text-fg-muted">
          Descriptive analysis of pack-level operating episodes. These views contain no capacity or health labels.
        </p>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <PcaPanel />
        <ClusterProfilePanel />
      </div>
      <PackHeatmap />
      <RulesPanel />
    </div>
  )
}

function PcaPanel() {
  const pca = useLocalPca()
  const clusters = useLocalClusters()
  const [colorBy, setColorBy] = useState<ColorBy>('cluster')
  const variance = clusters.data?.pca_explained_variance_ratio ?? []
  const option = useMemo(() => {
    const points = pca.data?.points ?? []
    const groups = colorBy === 'cluster' ? [...new Set(points.map((p) => String(p.cluster)))].sort() : ['regular', 'recommissioned', 'second_life']
    return {
      grid: { left: 52, right: 16, top: 16, bottom: 44 },
      tooltip: {
        ...baseTooltip,
        formatter: (p: { data: { value: [number, number]; id: string; subset: string; cluster: number; cycle: string } }) =>
          `<span style="font-family:${fontMono}">${p.data.id}</span> · ${SUBSET_LABEL[p.data.subset]}<br/><span style="color:#8B9AA3">Cluster ${p.data.cluster} · episode ${p.data.cycle}</span>`,
      },
      xAxis: { ...baseAxis(`PC1${variance[0] != null ? ` (${fmt.pct(variance[0] * 100)})` : ''}`), type: 'value', scale: true },
      yAxis: { ...baseAxis(`PC2${variance[1] != null ? ` (${fmt.pct(variance[1] * 100)})` : ''}`), type: 'value', scale: true, nameGap: 38 },
      legend: { show: false },
      series: groups.map((g) => ({
        name: colorBy === 'cluster' ? `Cluster ${g}` : SUBSET_LABEL[g],
        type: 'scatter',
        symbolSize: 5,
        large: points.length > 2000,
        itemStyle: { color: colorBy === 'cluster' ? chartColors.series[Number(g)] : SUBSET_COLORS[g], opacity: 0.75 },
        emphasis: { focus: 'series', itemStyle: { opacity: 1 } },
        data: points
          .filter((p) => (colorBy === 'cluster' ? String(p.cluster) === g : p.subset === g))
          .map((p) => ({ value: [p.pca_1, p.pca_2], id: p.battery_id, subset: p.subset, cluster: p.cluster, cycle: p.cycle_id })),
      })),
    }
  }, [pca.data, colorBy, variance])
  const legend = colorBy === 'cluster'
    ? [...new Set((pca.data?.points ?? []).map((p) => p.cluster))].sort().map((c) => ({ label: `Cluster ${c}`, color: chartColors.series[c] }))
    : Object.entries(SUBSET_COLORS).map(([k, c]) => ({ label: SUBSET_LABEL[k], color: c }))
  return (
    <Panel
      title="Episode map"
      description="Each point is one operating episode projected onto the first two principal components."
      actions={<Segmented<ColorBy> label="Colour by" value={colorBy} onChange={setColorBy} options={[{ value: 'cluster', label: 'Cluster' }, { value: 'subset', label: 'Subset' }]} />}
    >
      {pca.status === 'error' ? (
        <ErrorState error={pca.error} onRetry={pca.refetch} />
      ) : pca.data ? (
        <div className="flex h-[420px] flex-col">
          <div className="flex flex-wrap gap-3 text-[12px] text-fg-muted">
            {legend.map((l) => <span key={l.label} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: l.color }} />{l.label}</span>)}
            <span className="ml-auto font-mono text-fg-faint">{pca.data.points.length} episodes</span>
          </div>
          <div className="min-h-0 flex-1"><Chart option={option} ariaLabel="PCA projection of local operating episodes" /></div>
        </div>
      ) : (
        <ChartSkeleton className="h-[420px]" />
      )}
    </Panel>
  )
}

function ClusterProfilePanel() {
  const clusters = useLocalClusters()
  const option = useMemo(() => {
    const cs = clusters.data?.clusters ?? []
    // Scale each feature to 0..1 across clusters so the shapes are comparable.
    const indicators = FEATURES.map((f) => ({ name: PROFILE_FEATURE_META[f].label, max: 1, min: 0 }))
    const scaled = cs.map((c) =>
      FEATURES.map((f) => {
        const vals = cs.map((x) => x[f] ?? 0)
        const lo = Math.min(...vals)
        const hi = Math.max(...vals)
        return hi === lo ? 0.5 : ((c[f] ?? 0) - lo) / (hi - lo)
      }),
    )
    return {
      tooltip: { ...baseTooltip, trigger: 'item' },
      radar: {
        indicator: indicators,
        radius: '64%',
        splitNumber: 4,
        axisName: { color: chartColors.label, fontFamily: fontSans, fontSize: 10.5 },
        splitLine: { lineStyle: { color: '#ffffff12' } },
        splitArea: { show: false },
        axisLine: { lineStyle: { color: '#ffffff12' } },
      },
      series: [
        {
          type: 'radar',
          symbol: 'none',
          data: cs.map((c, i) => ({
            name: `Cluster ${c.cluster}`,
            value: scaled[i],
            lineStyle: { color: chartColors.series[c.cluster], width: 1.6 },
            areaStyle: { color: `${chartColors.series[c.cluster]}22` },
          })),
          tooltip: {
            formatter: (p: { name: string; dataIndex: number }) => {
              const c = cs[p.dataIndex]
              return `<b>${p.name}</b><br/>` + FEATURES.slice(5).map((f) => `<span style="color:#8B9AA3">${PROFILE_FEATURE_META[f].label}</span> ${fmt.num(c[f], PROFILE_FEATURE_META[f].digits)} ${PROFILE_FEATURE_META[f].unit}`).join('<br/>')
            },
          },
        },
      ],
    }
  }, [clusters.data])
  const d = clusters.data
  return (
    <Panel title="Cluster profiles" description="Median feature values per cluster, scaled from lowest to highest across clusters.">
      {clusters.status === 'error' ? (
        <ErrorState error={clusters.error} onRetry={clusters.refetch} />
      ) : d ? (
        <div className="flex h-[420px] flex-col">
          <div className="min-h-0 flex-1"><Chart option={option} ariaLabel="Radar chart of cluster median profiles" /></div>
          <dl className="grid grid-cols-3 gap-3 border-t border-white/6 pt-3 text-[12px]">
            <div><dt className="text-fg-muted">Clusters</dt><dd className="mt-1 font-mono text-[13px]">{d.clusters.length}</dd></div>
            <div><dt className="text-fg-muted">Silhouette</dt><dd className="mt-1 font-mono text-[13px]">{fmt.num(d.metrics.silhouette, 4)}</dd></div>
            <div><dt className="text-fg-muted">Davies–Bouldin</dt><dd className="mt-1 font-mono text-[13px]">{fmt.num(d.metrics.davies_bouldin, 4)}</dd></div>
          </dl>
          <p className="mt-2 text-[11.5px] text-fg-faint">Clusters describe operating patterns, not health or quality classes.</p>
        </div>
      ) : (
        <Skeleton className="h-[420px]" />
      )}
    </Panel>
  )
}

function PackHeatmap() {
  const profiles = useLocalProfiles()
  const option = useMemo(() => {
    const ps = [...(profiles.data?.profiles ?? [])].sort((a, b) => a.subset.localeCompare(b.subset) || a.battery_id.localeCompare(b.battery_id))
    const stats = FEATURES.map((f) => {
      const vals = ps.map((p) => p[f]).filter((v): v is number => v != null)
      return { m: mean(vals), s: std(vals) || 1 }
    })
    const data: [number, number, number | null][] = []
    ps.forEach((p, x) => FEATURES.forEach((f, y) => data.push([x, y, p[f] == null ? null : (p[f]! - stats[y].m) / stats[y].s])))
    return {
      grid: { left: 150, right: 16, top: 10, bottom: 70 },
      tooltip: {
        ...baseTooltip,
        formatter: (p: { value: [number, number, number | null] }) => {
          const pack = ps[p.value[0]]
          const f = FEATURES[p.value[1]]
          const meta = PROFILE_FEATURE_META[f]
          return `<span style="font-family:${fontMono}">${pack.battery_id}</span> · ${SUBSET_LABEL[pack.subset]}<br/>${meta.label}: <span style="font-family:${fontMono}">${fmt.num(pack[f], meta.digits)} ${meta.unit}</span><br/><span style="color:#8B9AA3">z = ${p.value[2] == null ? '—' : p.value[2].toFixed(2)}</span>`
        },
      },
      xAxis: { type: 'category', data: ps.map((p) => p.battery_id.replace('battery', 'b')), axisLabel: { color: chartColors.axis, fontFamily: fontMono, fontSize: 10, rotate: 60 }, axisLine: { show: false }, axisTick: { show: false }, splitArea: { show: false } },
      yAxis: { type: 'category', data: FEATURES.map((f) => PROFILE_FEATURE_META[f].label), axisLabel: { color: chartColors.label, fontFamily: fontSans, fontSize: 11 }, axisLine: { show: false }, axisTick: { show: false } },
      visualMap: { min: -2.5, max: 2.5, show: false, inRange: { color: ['#2a6cf0', '#16202a', '#171F25', '#3a2d16', '#F5AD48'] } },
      series: [{ type: 'heatmap', data, itemStyle: { borderColor: '#0B0F12', borderWidth: 2, borderRadius: 2 }, emphasis: { itemStyle: { borderColor: '#00D5E8', borderWidth: 1 } } }],
    }
  }, [profiles.data])
  return (
    <Panel
      title="Pack fingerprints"
      description="Each pack's median value per feature, as standard deviations from the 26-pack mean. Packs are grouped by subset."
      meta={<span className="inline-flex items-center gap-2 text-[11.5px] text-fg-faint">below<span className="h-2 w-16 rounded-full bg-[linear-gradient(90deg,#2a6cf0,#171F25,#F5AD48)]" />above</span>}
    >
      {profiles.status === 'error' ? (
        <ErrorState error={profiles.error} onRetry={profiles.refetch} />
      ) : profiles.data ? (
        <div className="h-[420px]"><Chart option={option} ariaLabel="Heatmap of standardised pack profile features" /></div>
      ) : (
        <ChartSkeleton className="h-[420px]" />
      )}
    </Panel>
  )
}

function RulesPanel() {
  const rules = useLocalRules()
  const pretty = (item: string) => {
    const [field, level] = item.split('=')
    return (
      <span>
        <span className="text-fg-muted">{PROFILE_FEATURE_META[field]?.label ?? field}</span> <span className="font-mono text-fg">{level}</span>
      </span>
    )
  }
  const maxLift = Math.max(...(rules.data?.rules.map((r) => r.lift) ?? [1]))
  return (
    <Panel title="Association rules" description={rules.data?.note ?? 'Co-occurring discretised feature levels across episodes.'}>
      <div id="rules">
        {rules.status === 'error' ? (
          <ErrorState error={rules.error} onRetry={rules.refetch} />
        ) : rules.data ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="text-[12px] text-fg-muted">
                <tr className="border-b border-white/8">
                  <th className="py-2 font-normal">If an episode has</th>
                  <th className="py-2 font-normal">it also tends to have</th>
                  <th className="py-2 text-right font-normal">Support</th>
                  <th className="py-2 text-right font-normal">Confidence</th>
                  <th className="w-48 py-2 pl-6 font-normal">Lift</th>
                </tr>
              </thead>
              <tbody>
                {rules.data.rules.map((r, i) => (
                  <tr key={i} className="border-b border-white/6 last:border-0">
                    <td className="py-2.5">{pretty(r.antecedent)}</td>
                    <td className="py-2.5">{pretty(r.consequent)}</td>
                    <td className="py-2.5 text-right font-mono tabular">{r.support.toFixed(3)}</td>
                    <td className="py-2.5 text-right font-mono tabular">{r.confidence.toFixed(3)}</td>
                    <td className="py-2.5 pl-6">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-950"><div className="h-full rounded-full bg-cyan" style={{ width: `${(r.lift / maxLift) * 100}%` }} /></div>
                        <span className="w-10 text-right font-mono text-[12px] tabular">{r.lift.toFixed(2)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Skeleton className="h-48" />
        )}
      </div>
    </Panel>
  )
}

/** Analytics built from the report's recorded results when local artifacts are absent. */
function AnalyticsFromReport() {
  return (
    <div className="flex flex-col gap-5">
      <LocalDataNote>Showing the local-pack analysis recorded in the project report.</LocalDataNote>
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Dataset composition" description="Hover a subset to see its share of the raw telemetry." meta={<SourceTag source="documented" />}>
          <SubsetComposition compact />
        </Panel>
        <Panel title="Principal components" description={`PCA on ${LOCAL_REPORT.episodes} standardised episode records.`} meta={<SourceTag source="documented" />}>
          <PcaVariance />
        </Panel>
        <Panel title="Cluster quality" description="K-Means on the same standardised features." meta={<SourceTag source="documented" />}>
          <ClusterQuality />
        </Panel>
      </div>
      <Panel
        title="Association rule"
        description={`One of ${LOCAL_REPORT.rulesRetained} retained rules over discretised ${LOCAL_REPORT.ruleItems.join(', ')}. Hover the squares or the legend.`}
        meta={<SourceTag source="documented" />}
      >
        <RuleExplainer />
      </Panel>
    </div>
  )
}
