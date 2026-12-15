import { Check, CircleCheck, CircleX, Minus } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { SourceTag } from '@/components/ui/SourceTag'
import { ErrorState } from '@/components/ui/States'
import { Skeleton } from '@/components/ui/Skeleton'
import { useDataSummary } from '@/lib/hooks/useData'
import type { MeasurementField } from '@/lib/api/types'
import { CAPACITY_FEATURE_META, fmt, PROFILE_FEATURE_META, SUBSET_LABEL } from '@/lib/format'

const SUBSET_COLORS: Record<string, string> = { regular: '#00D5E8', recommissioned: '#9C8CFF', second_life: '#B8F36A' }

export default function DatasetsPage() {
  const summary = useDataSummary()
  if (summary.status === 'error') return <ErrorState error={summary.error} onRetry={summary.refetch} />
  if (!summary.data) return <Skeleton className="h-[600px]" />
  const { local, nasa, separation_note } = summary.data
  const totalRows = local.documented.subsets.reduce((n, s) => n + s.raw_rows, 0)
  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-[90ch] text-[13.5px] leading-6 text-fg-muted">{separation_note}</p>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title={local.name} description={`License ${local.license}. Figures from ${local.documented.source_document}.`} meta={<SourceTag source="local" />}>
          <dl className="grid grid-cols-3 gap-4 border-b border-white/6 pb-5">
            <Figure value={fmt.int(local.documented.battery_packs)} label="battery packs" />
            <Figure value={fmt.int(local.documented.raw_rows)} label="raw rows" />
            <Figure value={fmt.int(local.documented.processed_episodes)} label="processed episodes" />
          </dl>
          <div className="mt-5">
            <p className="text-[12px] text-fg-muted">Raw rows by subset</p>
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-ink-950">
              {local.documented.subsets.map((s) => <div key={s.name} style={{ width: `${(s.raw_rows / totalRows) * 100}%`, background: SUBSET_COLORS[s.name] }} title={`${SUBSET_LABEL[s.name]}: ${fmt.int(s.raw_rows)}`} />)}
            </div>
            <ul className="mt-3 grid grid-cols-3 gap-3 text-[12px]">
              {local.documented.subsets.map((s) => (
                <li key={s.name}>
                  <span className="inline-flex items-center gap-1.5 text-fg"><span className="size-2 rounded-full" style={{ background: SUBSET_COLORS[s.name] }} />{SUBSET_LABEL[s.name]}</span>
                  <p className="mt-1 font-mono text-fg-muted">{s.packs} packs · {fmt.compact(s.raw_rows)} rows</p>
                </li>
              ))}
            </ul>
          </div>
          <Lists supports={local.supports} lacks={local.does_not_contain} />
          <Measurements title="Raw measurements (pack level)" fields={local.measurements} />
          <FeatureDictionary title="Profile features used for clustering and similarity" keys={local.profile_features} meta={PROFILE_FEATURE_META} />
          <Artifacts artifacts={local.artifacts} />
        </Panel>

        <Panel title={nasa.name} description="Four cells from the NASA Ames Prognostics Center of Excellence, downloaded from a checksum-pinned source." meta={<SourceTag source="nasa" />}>
          <dl className="grid grid-cols-3 gap-4 border-b border-white/6 pb-5">
            <Figure value={String(nasa.battery_ids.length || 4)} label={nasa.battery_ids.length ? nasa.battery_ids.join(', ') : 'cells'} />
            <Figure value={nasa.capacity_observations ? fmt.int(nasa.capacity_observations) : '636'} label="measured capacities" />
            <Figure value={`${nasa.rated_capacity_ah ?? 2} Ah`} label={`rated, EOL at ${nasa.end_of_life_capacity_ah ?? 1.4} Ah`} />
          </dl>
          <Lists supports={nasa.supports} lacks={['Field operating conditions', 'Other chemistries or form factors', 'Safety or reuse outcomes']} />
          <Measurements title="Raw measurements (cell level)" fields={nasa.measurements} />
          <FeatureDictionary title="Discharge summary features used by the capacity model" keys={nasa.capacity_features.length ? nasa.capacity_features : Object.keys(CAPACITY_FEATURE_META)} meta={CAPACITY_FEATURE_META} />
          <Artifacts artifacts={nasa.artifacts} />
        </Panel>
      </div>
    </div>
  )
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <dd className="font-display text-[22px] font-medium tracking-[-0.03em] tabular">{value}</dd>
      <dt className="mt-1 truncate text-[12px] text-fg-muted" title={label}>{label}</dt>
    </div>
  )
}

function Lists({ supports, lacks }: { supports: string[]; lacks: string[] }) {
  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-2">
      <div>
        <p className="text-[12px] text-fg-muted">Supports</p>
        <ul className="mt-2 space-y-1.5">{supports.map((s) => <li key={s} className="flex gap-2 text-[13px]"><Check className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden />{s}</li>)}</ul>
      </div>
      <div>
        <p className="text-[12px] text-fg-muted">Does not contain</p>
        <ul className="mt-2 space-y-1.5">{lacks.map((s) => <li key={s} className="flex gap-2 text-[13px] text-fg-muted"><Minus className="mt-0.5 size-3.5 shrink-0 text-fg-faint" aria-hidden />{s}</li>)}</ul>
      </div>
    </div>
  )
}

function Measurements({ title, fields }: { title: string; fields: MeasurementField[] }) {
  return (
    <div className="mt-6">
      <p className="text-[12px] text-fg-muted">{title}</p>
      <table className="mt-2 w-full text-left text-[12.5px]">
        <tbody>
          {fields.map((f) => (
            <tr key={f.field} className="border-b border-white/6 last:border-0">
              <td className="py-2 pr-3 font-mono text-fg">{f.field}</td>
              <td className="py-2 pr-3 font-mono text-fg-faint">{f.unit}</td>
              <td className="py-2 text-fg-muted">{f.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FeatureDictionary({ title, keys, meta }: { title: string; keys: string[]; meta: Record<string, { label: string; unit: string }> }) {
  return (
    <details className="group mt-6 rounded-[9px] border border-white/6 bg-ink-900/60 px-3 py-2">
      <summary className="cursor-pointer text-[12.5px] text-fg-muted marker:text-fg-faint">{title} ({keys.length})</summary>
      <ul className="mt-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        {keys.map((k) => (
          <li key={k} className="flex items-baseline justify-between gap-2 border-b border-white/6 py-1.5 text-[12px] last:border-0">
            <span className="font-mono text-fg">{k}</span>
            <span className="text-right text-fg-muted">{meta[k]?.label}{meta[k]?.unit ? `, ${meta[k].unit}` : ''}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

function Artifacts({ artifacts }: { artifacts: Record<string, boolean> }) {
  return (
    <div className="mt-6">
      <p className="text-[12px] text-fg-muted">Processing status</p>
      <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {Object.entries(artifacts).map(([name, ok]) => (
          <li key={name} className="flex items-center gap-2 font-mono text-[12px]">
            {ok ? <CircleCheck className="size-3.5 text-lime" aria-label="Generated" /> : <CircleX className="size-3.5 text-amber" aria-label="Missing" />}
            <span className={ok ? 'text-fg' : 'text-fg-muted'}>{name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
