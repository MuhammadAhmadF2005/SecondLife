import { useMemo, useState } from 'react'
import { Info, X } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Segmented, Select } from '@/components/ui/Controls'
import { SourceTag } from '@/components/ui/SourceTag'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/States'
import { ChartSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { Chart } from '@/components/charts/LazyChart'
import { baseAxis, baseTooltip, chartColors, fontMono } from '@/components/charts/theme'
import { useLocalProfiles } from '@/lib/hooks/useData'
import { useNasaHistories, cellColor } from '@/lib/hooks/useNasaHistories'
import { useMutation } from '@/lib/hooks/useApi'
import { api } from '@/lib/api/endpoints'
import type { NasaCheckpoint, ProfileFeature, RecommendationRequest } from '@/lib/api/types'
import { fmt, PROFILE_FEATURE_META, SUBSET_LABEL } from '@/lib/format'
import { artifactMissing, LocalDataNote, SubsetComposition, SUBSET_COLORS } from '@/components/local/LocalReport'
import { LOCAL_REPORT } from '@/lib/facts'
import CsvMatchPanel from './CsvMatchPanel'

type Mode = 'local' | 'nasa'
const PACK_COLORS = ['#00D5E8', '#B8F36A', '#F5AD48', '#9C8CFF']
const FEATURES = Object.keys(PROFILE_FEATURE_META) as ProfileFeature[]

export default function ComparePage() {
  const [mode, setMode] = useState<Mode>('nasa')
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Mode> size="md" label="Comparison type" value={mode} onChange={setMode} options={[{ value: 'nasa', label: 'NASA cells' }, { value: 'local', label: 'Local packs' }]} />
        <SourceTag source={mode} />
      </div>
      <div className="flex items-start gap-2.5 rounded-[10px] border border-white/8 bg-ink-900/60 px-4 py-3 text-[13px] leading-5 text-fg-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden />
        <p>
          Comparisons stay within one dataset. Local packs record pack-level telemetry over mixed missions with no capacity measurement. NASA cells record single-cell discharges at a fixed protocol with measured capacity. Their voltages, temperatures and time scales are not directly comparable.
        </p>
      </div>
      {mode === 'nasa' ? <NasaCompare /> : <><CsvMatchPanel /><LocalCompare /></>}
    </div>
  )
}

function Picker({ options, selected, onChange, max = 4, colorOf }: { options: { id: string; label: string }[]; selected: string[]; onChange: (ids: string[]) => void; max?: number; colorOf: (id: string, i: number) => string }) {
  const remaining = options.filter((o) => !selected.includes(o.id))
  return (
    <div className="flex flex-wrap items-center gap-2">
      {selected.map((id, i) => (
        <span key={id} className="inline-flex h-8 items-center gap-2 rounded-md border border-white/10 bg-ink-800 pl-2.5 pr-1 text-[13px]">
          <span className="size-2 rounded-full" style={{ background: colorOf(id, i) }} />
          <span className="font-mono">{id}</span>
          <button aria-label={`Remove ${id}`} disabled={selected.length <= 2} onClick={() => onChange(selected.filter((s) => s !== id))} className="rounded p-1 text-fg-faint hover:text-fg disabled:opacity-30">
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      {selected.length < max && remaining.length > 0 && (
        <Select aria-label="Add to comparison" value="" onChange={(e) => e.target.value && onChange([...selected, e.target.value])} className="w-48">
          <option value="">Add…</option>
          {remaining.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </Select>
      )}
      <span className="text-[12px] text-fg-faint">Compare 2 to {max}</span>
    </div>
  )
}

function NasaCompare() {
  const histories = useNasaHistories()
  const [ids, setIds] = useState(['B0005', 'B0018'])
  const selected = (histories.data ?? []).filter((h) => ids.includes(h.battery_id))

  const panel = (key: keyof NasaCheckpoint, label: string, unit: string, digits: number) => ({
    grid: { left: 52, right: 12, top: 12, bottom: 28 },
    tooltip: { ...baseTooltip, trigger: 'axis', valueFormatter: (v: number) => `${v.toFixed(digits)} ${unit}` },
    xAxis: { ...baseAxis(), type: 'value', min: 0, splitLine: { show: false } },
    yAxis: { ...baseAxis(`${label} (${unit})`), type: 'value', scale: true, nameGap: 40 },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    series: selected.map((h) => ({ name: h.battery_id, type: 'line', showSymbol: false, data: h.records.map((r) => [r.cycle_index, r[key] as number]), lineStyle: { width: 1.6, color: cellColor(h.battery_id) }, itemStyle: { color: cellColor(h.battery_id) } })),
  })
  const charts = useMemo(
    () => [
      { title: 'Measured capacity', option: panel('measured_capacity_ah', 'Capacity', 'Ah', 3) },
      { title: 'Discharge duration', option: panel('discharge_duration_s', 'Duration', 's', 0) },
      { title: 'Peak discharge temperature', option: panel('discharge_temperature_max_c', 'Temperature', '°C', 1) },
      { title: 'Mean discharge voltage', option: panel('discharge_voltage_mean_v', 'Voltage', 'V', 3) },
    ],
    [selected], // eslint-disable-line react-hooks/exhaustive-deps
  )
  if (histories.status === 'error') return <ErrorState error={histories.error} onRetry={histories.refetch} />
  if (!histories.data) return <Skeleton className="h-96" />
  return (
    <>
      <Picker options={histories.data.map((h) => ({ id: h.battery_id, label: h.battery_id }))} selected={ids} onChange={setIds} colorOf={(id) => cellColor(id)} />
      <div className="overflow-x-auto surface">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="text-[12px] text-fg-muted"><tr className="border-b border-white/8"><th className="px-5 py-3 font-normal">Cell</th><th className="py-3 text-right font-normal">Checkpoints</th><th className="py-3 text-right font-normal">First capacity</th><th className="py-3 text-right font-normal">Last capacity</th><th className="py-3 text-right font-normal">Fade</th><th className="px-5 py-3 text-right font-normal">Reached lab EOL</th></tr></thead>
          <tbody className="font-mono tabular">
            {selected.map((h) => {
              const first = h.records[0].measured_capacity_ah
              const last = h.records[h.records.length - 1].measured_capacity_ah
              const eolAt = h.records.find((r) => r.measured_capacity_ah <= (h.end_of_life_capacity_ah ?? 1.4))?.cycle_index
              return (
                <tr key={h.battery_id} className="border-b border-white/6 last:border-0">
                  <td className="px-5 py-3 font-sans"><span className="mr-2 inline-block size-2 rounded-full" style={{ background: cellColor(h.battery_id) }} />{h.battery_id}</td>
                  <td className="py-3 text-right">{h.records.length}</td>
                  <td className="py-3 text-right">{fmt.ah(first)}</td>
                  <td className="py-3 text-right">{fmt.ah(last)}</td>
                  <td className="py-3 text-right">{fmt.pct(((first - last) / first) * 100)}</td>
                  <td className="px-5 py-3 text-right">{eolAt ? `checkpoint ${eolAt}` : 'No'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {charts.map((c) => (
          <Panel key={c.title} title={c.title} description="Aligned by discharge checkpoint" meta={<SourceTag source="nasa" />} bodyClassName="h-[240px] pt-2">
            <Chart option={c.option} ariaLabel={`${c.title} by checkpoint for selected NASA cells`} />
          </Panel>
        ))}
      </div>
    </>
  )
}

function LocalCompare() {
  const profiles = useLocalProfiles()
  const all = profiles.data?.profiles ?? []
  const [ids, setIds] = useState<string[] | null>(null)
  const chosen = ids ?? all.slice(0, 2).map((p) => p.battery_id)
  const selected = chosen.map((id) => all.find((p) => p.battery_id === id)).filter((p): p is NonNullable<typeof p> => !!p)
  const similarity = useMutation((body: RecommendationRequest) => api.recommend(body))

  const option = useMemo(() => {
    // Each feature row shows the selected packs against the full 26-pack range.
    const rows = FEATURES.map((f) => {
      const vals = all.map((p) => p[f]).filter((v): v is number => v != null)
      return { f, min: Math.min(...vals), max: Math.max(...vals) }
    })
    return {
      grid: { left: 170, right: 24, top: 8, bottom: 30 },
      tooltip: {
        ...baseTooltip,
        formatter: (p: { seriesName: string; data: { raw: number; f: ProfileFeature } }) => {
          const meta = PROFILE_FEATURE_META[p.data.f]
          return `<span style="font-family:${fontMono}">${p.seriesName}</span><br/>${meta.label}: <span style="font-family:${fontMono}">${fmt.num(p.data.raw, meta.digits)} ${meta.unit}</span>`
        },
      },
      xAxis: { ...baseAxis('Position within the 26-pack range'), nameGap: 22, type: 'value', min: 0, max: 1, axisLabel: { show: false } },
      yAxis: { type: 'category', inverse: true, data: rows.map((r) => PROFILE_FEATURE_META[r.f].label), axisLabel: { color: chartColors.label, fontSize: 11.5 }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: true, lineStyle: { color: '#ffffff08' } } },
      series: selected.map((p, i) => ({
        name: p.battery_id,
        type: 'scatter',
        symbolSize: 11,
        itemStyle: { color: PACK_COLORS[i], borderColor: '#0B0F12', borderWidth: 1.5 },
        data: rows.map((r, y) => ({ value: [p[r.f] == null ? null : (p[r.f]! - r.min) / (r.max - r.min || 1), y], raw: p[r.f], f: r.f })),
      })),
    }
  }, [all, selected])

  const compareSimilarity = () => {
    const base = selected[0]
    void similarity.run({ profile: Object.fromEntries(FEATURES.filter((f) => base[f] != null).map((f) => [f, base[f] as number])), top_k: 20 })
  }

  if (artifactMissing(profiles)) return <LocalCompareFromReport />
  if (profiles.status === 'error') return <ErrorState error={profiles.error} onRetry={profiles.refetch} />
  if (!profiles.data) return <ChartSkeleton className="h-96" />
  return (
    <>
      <Picker
        options={all.map((p) => ({ id: p.battery_id, label: `${p.battery_id} · ${SUBSET_LABEL[p.subset]}` }))}
        selected={chosen}
        onChange={(next) => { setIds(next); similarity.reset() }}
        colorOf={(_, i) => PACK_COLORS[i]}
      />
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Operating profile" description="Median of each pack's episodes, placed between the lowest and highest of all 26 packs." meta={<SourceTag source="local" />} bodyClassName="h-[440px] pt-2">
          <Chart option={option} ariaLabel="Selected packs' operating profiles compared across features" />
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel title="Cluster membership" description="Share of each pack's episodes per operating cluster." meta={<SourceTag source="local" />}>
            <ul className="flex flex-col gap-3">
              {selected.map((p, i) => {
                const counts = Object.entries(p.cluster_episode_counts)
                const total = counts.reduce((n, [, v]) => n + v, 0)
                return (
                  <li key={p.battery_id}>
                    <div className="flex items-baseline justify-between text-[12.5px]">
                      <span className="inline-flex items-center gap-2 font-mono"><span className="size-2 rounded-full" style={{ background: PACK_COLORS[i] }} />{p.battery_id}</span>
                      <span className="text-fg-faint">{SUBSET_LABEL[p.subset]} · {total} episodes</span>
                    </div>
                    <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-ink-950">
                      {counts.map(([k, v]) => <div key={k} title={`Cluster ${k}: ${v}`} style={{ width: `${(v / Math.max(1, total)) * 100}%`, background: chartColors.series[Number(k)] }} />)}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <Panel title="Historical similarity" description={selected[0] ? `Cosine similarity of the other packs to ${selected[0].battery_id}.` : undefined} meta={<SourceTag source="model" />}>
            {similarity.status === 'idle' && <Button size="sm" variant="ghost" onClick={compareSimilarity} disabled={!selected.length}>Compute similarity</Button>}
            {similarity.status === 'loading' && <Skeleton className="h-20" />}
            {similarity.error && <ErrorState compact error={similarity.error} onRetry={compareSimilarity} />}
            {similarity.data && (
              <>
                <ul className="flex flex-col gap-2">
                  {selected.slice(1).map((p, i) => {
                    const match = similarity.data!.results.find((r) => r.battery_id === p.battery_id)
                    return (
                      <li key={p.battery_id} className="flex items-center gap-3 text-[13px]">
                        <span className="w-24 font-mono" style={{ color: PACK_COLORS[i + 1] }}>{p.battery_id}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-950"><div className="h-full rounded-full bg-cyan" style={{ width: `${Math.max(0, match?.similarity ?? 0) * 100}%` }} /></div>
                        <span className="w-14 text-right font-mono text-[12px]">{match ? match.similarity.toFixed(3) : 'n/a'}</span>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-3 text-[11.5px] leading-4 text-fg-faint">{similarity.data.disclaimer}</p>
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}

/** Subset-level comparison from the report when per-pack profiles are not processed. */
function LocalCompareFromReport() {
  const maxPerPack = Math.max(...LOCAL_REPORT.subsets.map((s) => s.rows / s.packs))
  return (
    <>
      <LocalDataNote>Pack-to-pack comparison needs per-pack profiles, so the three subsets are compared here using figures from the project report.</LocalDataNote>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Telemetry by subset" description="Hover a subset to see its share." meta={<SourceTag source="documented" />}>
          <SubsetComposition />
        </Panel>
        <Panel title="Rows recorded per pack" description="Average raw rows per pack in each subset, a rough proxy for how long packs were logged." meta={<SourceTag source="documented" />}>
          <ul className="flex flex-col gap-4">
            {LOCAL_REPORT.subsets.map((s) => {
              const perPack = s.rows / s.packs
              return (
                <li key={s.name}>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: SUBSET_COLORS[s.name] }} />{SUBSET_LABEL[s.name]}</span>
                    <span className="font-mono text-[12.5px] tabular">{fmt.compact(perPack)} rows/pack</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-950">
                    <div className="h-full rounded-full" style={{ width: `${(perPack / maxPerPack) * 100}%`, background: SUBSET_COLORS[s.name] }} />
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-[11.5px] leading-4 text-fg-faint">Sampling rates and mission profiles differ between packs, so row counts are not a measure of age or health.</p>
        </Panel>
      </div>
    </>
  )
}
