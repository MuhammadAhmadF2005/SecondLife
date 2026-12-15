import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus, RotateCcw, Search, Sparkles, Tag } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Segmented, Select } from '@/components/ui/Controls'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { SourceTag } from '@/components/ui/SourceTag'
import { ErrorState } from '@/components/ui/States'
import { artifactMissing, SubsetComposition } from '@/components/local/LocalReport'
import { Skeleton } from '@/components/ui/Skeleton'
import { useLocalProfiles } from '@/lib/hooks/useData'
import { useNasaHistories } from '@/lib/hooks/useNasaHistories'
import { useMutation } from '@/lib/hooks/useApi'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import { api } from '@/lib/api/endpoints'
import type { CapacityPredictionRequest, NasaCheckpoint, ProfileFeature, RecommendationRequest } from '@/lib/api/types'
import { chartColors } from '@/components/charts/theme'
import { fmt, PROFILE_FEATURE_META, SUBSET_LABEL } from '@/lib/format'
import { cn } from '@/lib/cn'
import { LOCAL_COMPONENTS, NASA_COMPONENTS, type ComponentId, type ComponentInfo } from './explorer/components'
import type { ExplorerHandle } from './explorer/ExplorerScene'

const ExplorerCanvas = lazy(() => import('./explorer/ExplorerCanvas'))

type Mode = 'local' | 'nasa'

export default function ExplorerPage() {
  const [params, setParams] = useSearchParams()
  const initialMode: Mode = params.get('cell') ? 'nasa' : 'local'
  const [mode, setMode] = useState<Mode>(initialMode)
  const [selected, setSelected] = useState<ComponentId | null>(null)
  const [hovered, setHovered] = useState<ComponentId | null>(null)
  const [showLabels, setShowLabels] = useState(true)
  const reduced = useReducedMotion()
  const scene = useRef<ExplorerHandle>(null)

  const profiles = useLocalProfiles()
  const histories = useNasaHistories()
  const packId = params.get('pack') ?? profiles.data?.profiles[0]?.battery_id ?? null
  const cellId = params.get('cell') ?? 'B0005'
  const pack = profiles.data?.profiles.find((p) => p.battery_id === packId)
  const cell = histories.data?.find((h) => h.battery_id === cellId)
  const [checkpointIndex, setCheckpointIndex] = useState<number | null>(null)
  const records = cell?.records ?? []
  const checkpoint = records.length ? records[Math.min(checkpointIndex ?? records.length - 1, records.length - 1)] : undefined

  useEffect(() => setCheckpointIndex(null), [cellId])
  useEffect(() => setSelected(null), [mode])

  const components = mode === 'local' ? LOCAL_COMPONENTS : NASA_COMPONENTS
  const level = mode === 'nasa' && checkpoint ? checkpoint.soh_pct / 100 : 0.8

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Mode>
          size="md"
          label="Dataset"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'local', label: 'Local battery pack' },
            { value: 'nasa', label: 'NASA cell' },
          ]}
        />
        {mode === 'local' ? (
          <Select aria-label="Battery pack" value={packId ?? ''} onChange={(e) => setParam('pack', e.target.value)} disabled={!profiles.data} className="w-56">
            {!profiles.data && <option>{artifactMissing(profiles) ? 'All 26 packs (not processed)' : 'Loading packs…'}</option>}
            {profiles.data?.profiles.map((p) => (
              <option key={p.battery_id} value={p.battery_id}>
                {p.battery_id} · {SUBSET_LABEL[p.subset]}
              </option>
            ))}
          </Select>
        ) : (
          <Select aria-label="NASA cell" value={cellId} onChange={(e) => setParam('cell', e.target.value)} disabled={!histories.data} className="w-40">
            {(histories.data ?? []).map((h) => <option key={h.battery_id} value={h.battery_id}>{h.battery_id}</option>)}
          </Select>
        )}
        <SourceTag source={mode} />
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant={showLabels ? 'secondary' : 'quiet'} aria-pressed={showLabels} onClick={() => setShowLabels((v) => !v)} icon={<Tag className="size-3.5" />}>
            Labels
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="surface relative h-[min(720px,calc(100dvh-180px))] min-h-[460px] overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,#15222a,#0b0f12_75%)]">
          <Suspense fallback={<Skeleton className="absolute inset-6" />}>
            <ExplorerCanvas
              ref={scene}
              mode={mode}
              components={components}
              selected={selected}
              hovered={hovered}
              onSelect={setSelected}
              onHover={setHovered}
              level={level}
              showLabels={showLabels}
              reducedMotion={reduced}
            />
          </Suspense>
          <div className="absolute left-4 top-4 flex flex-col gap-1">
            <p className="font-mono text-[12px] text-fg-muted">{mode === 'local' ? packId ?? 'Local battery pack' : cellId}</p>
            <p className="text-[12px] text-fg-faint">{mode === 'local' ? 'Conceptual pack model' : 'Conceptual cell model'}</p>
          </div>
          <div className="absolute bottom-4 left-4 flex items-center gap-3 rounded-md border border-white/8 bg-ink-950/70 px-2.5 py-1.5 text-[11.5px] text-fg-muted backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-cyan" />Measured</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-fg-faint" />Illustrative</span>
            <span className="hidden text-fg-faint sm:inline">Drag to orbit · scroll to zoom</span>
          </div>
          <div className="absolute bottom-4 right-4 flex flex-col overflow-hidden rounded-[9px] border border-white/8 bg-ink-950/70 backdrop-blur-md">
            <IconButton label="Zoom in" onClick={() => scene.current?.zoom(1)}><Plus className="size-4" /></IconButton>
            <IconButton label="Zoom out" onClick={() => scene.current?.zoom(-1)}><Minus className="size-4" /></IconButton>
            <IconButton label="Reset camera" onClick={() => scene.current?.reset()}><RotateCcw className="size-3.5" /></IconButton>
          </div>
        </div>

        <aside className="flex flex-col gap-4" aria-label="Details">
          <ComponentList components={components} selected={selected} hovered={hovered} onSelect={setSelected} onHover={setHovered} />
          <AnimatePresence mode="wait">
            <motion.div key={`${mode}-${selected ?? 'none'}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
              {mode === 'local' ? (
                <LocalDetails selected={components.find((c) => c.id === selected)} profiles={profiles} packId={packId} />
              ) : (
                <NasaDetails
                  selected={components.find((c) => c.id === selected)}
                  loading={histories.status === 'loading'}
                  error={histories.error}
                  retry={histories.refetch}
                  cellId={cellId}
                  records={records}
                  checkpoint={checkpoint}
                  index={checkpointIndex ?? records.length - 1}
                  setIndex={setCheckpointIndex}
                />
              )}
            </motion.div>
          </AnimatePresence>
          {mode === 'local' && pack && <SimilarPacks profile={pack} />}
          {mode === 'nasa' && checkpoint && <CapacityCheck checkpoint={checkpoint} />}
        </aside>
      </div>
    </div>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="grid size-9 place-items-center text-fg-muted transition-colors hover:bg-white/5 hover:text-cyan active:bg-white/10 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-white/8">
      {children}
    </button>
  )
}

function ComponentList({ components, selected, hovered, onSelect, onHover }: { components: ComponentInfo[]; selected: ComponentId | null; hovered: ComponentId | null; onSelect: (id: ComponentId | null) => void; onHover: (id: ComponentId | null) => void }) {
  return (
    <Panel title="Components" description="Select a part in the model or in this list." bodyClassName="pt-3 pb-3 px-3">
      <ul className="flex flex-col">
        {components.map((c) => (
          <li key={c.id}>
            <button
              onClick={() => onSelect(selected === c.id ? null : c.id)}
              onMouseEnter={() => onHover(c.id)}
              onMouseLeave={() => onHover(null)}
              aria-pressed={selected === c.id}
              className={cn(
                'flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors',
                selected === c.id ? 'bg-lime-dim text-fg' : hovered === c.id ? 'bg-white/[0.04] text-fg' : 'text-fg-muted hover:text-fg',
              )}
            >
              <span className="inline-flex items-center gap-2">
                <span className={cn('size-1.5 rounded-full', selected === c.id ? 'bg-lime' : c.measured ? 'bg-cyan' : 'bg-fg-faint')} />
                {c.label}
              </span>
              <span className="text-[11.5px] text-fg-faint">{c.measured ? `${c.fields.length} field${c.fields.length === 1 ? '' : 's'}` : 'Illustrative'}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function FieldRows({ fields, values }: { fields: ComponentInfo['fields']; values: Record<string, number | null | undefined> }) {
  return (
    <dl className="divide-y divide-white/6">
      {fields.map((f) => (
        <div key={f.key} className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-[13px] text-fg-muted">{f.label}</dt>
          <dd className="font-mono text-[13.5px] text-fg tabular">
            {values[f.key] == null ? '—' : `${fmt.num(values[f.key] as number, f.digits)} ${f.unit}`}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function LocalDetails({ selected, profiles, packId }: { selected?: ComponentInfo; profiles: ReturnType<typeof useLocalProfiles>; packId: string | null }) {
  const pack = profiles.data?.profiles.find((p) => p.battery_id === packId)
  if (artifactMissing(profiles)) return <LocalDetailsFromReport selected={selected} />
  if (profiles.status === 'error') return <ErrorState error={profiles.error} onRetry={profiles.refetch} />
  if (!pack) return <Skeleton className="h-48" />
  const values = pack as unknown as Record<string, number | null>
  if (selected && !selected.measured) {
    return (
      <Panel title={selected.label} meta={<Badge>Illustrative</Badge>}>
        <p className="text-[13px] leading-5 text-fg-muted">{selected.description}</p>
      </Panel>
    )
  }
  const fields = selected ? selected.fields : LOCAL_COMPONENTS.flatMap((c) => c.fields)
  const clusterCounts = Object.entries(pack.cluster_episode_counts)
  const total = clusterCounts.reduce((n, [, v]) => n + v, 0)
  return (
    <Panel
      title={selected ? selected.label : pack.battery_id}
      description={selected ? selected.description : `${SUBSET_LABEL[pack.subset]} pack. Values are medians of its processed operating episodes.`}
      meta={<SourceTag source="local" />}
    >
      <FieldRows fields={fields} values={values} />
      {!selected && (
        <div className="mt-4 grid grid-cols-2 gap-3 text-[12px]">
          <div><p className="text-fg-muted">Episode duration</p><p className="mt-1 font-mono text-[13px]">{fmt.duration(pack.episode_duration_s)}</p></div>
          <div><p className="text-fg-muted">Discharge rows</p><p className="mt-1 font-mono text-[13px]">{fmt.int(pack.discharge_row_count ?? 0)}</p></div>
        </div>
      )}
      {!selected && total > 0 && (
        <div className="mt-4 border-t border-white/6 pt-4">
          <p className="text-[12px] text-fg-muted">Episodes by operating cluster</p>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-ink-950">
            {clusterCounts.map(([k, v]) => <div key={k} title={`Cluster ${k}: ${v}`} style={{ width: `${(v / total) * 100}%`, background: chartColors.series[Number(k)] }} />)}
          </div>
          <p className="mt-2 font-mono text-[11.5px] text-fg-faint">{clusterCounts.map(([k, v]) => `C${k} ${v}`).join('  ')}</p>
        </div>
      )}
    </Panel>
  )
}

/** What each part records, with the dataset's composition, when per-pack values are not processed. */
function LocalDetailsFromReport({ selected }: { selected?: ComponentInfo }) {
  if (selected && !selected.measured) {
    return (
      <Panel title={selected.label} meta={<Badge>Illustrative</Badge>}>
        <p className="text-[13px] leading-5 text-fg-muted">{selected.description}</p>
      </Panel>
    )
  }
  const groups = selected ? [selected] : LOCAL_COMPONENTS.filter((c) => c.measured)
  return (
    <Panel
      title={selected ? selected.label : 'What the pack records'}
      description={selected ? selected.description : 'Every local pack logs the same fields. Select a part to see what is measured there.'}
      meta={<SourceTag source="documented" />}
    >
      <ul className="flex flex-col gap-3">
        {groups.map((g) => (
          <li key={g.id}>
            {!selected && <p className="mb-1 text-[12px] text-fg-muted">{g.label}</p>}
            <ul className="divide-y divide-white/6">
              {g.fields.map((f) => (
                <li key={f.key} className="flex items-baseline justify-between gap-3 py-1.5 text-[13px]">
                  <span>{f.label}</span>
                  <span className="font-mono text-[12px] text-fg-faint">{f.unit}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {!selected && (
        <div className="mt-5 border-t border-white/6 pt-4">
          <SubsetComposition compact />
        </div>
      )}
      <p className="mt-4 text-[11.5px] leading-4 text-fg-faint">Per-pack medians and similar-pack search appear once the 26-pack dataset is processed on this machine.</p>
    </Panel>
  )
}

interface NasaDetailsProps {
  selected?: ComponentInfo
  loading: boolean
  error?: import('@/lib/api/client').ApiError
  retry: () => void
  cellId: string
  records: NasaCheckpoint[]
  checkpoint?: NasaCheckpoint
  index: number
  setIndex: (i: number) => void
}

function NasaDetails({ selected, loading, error, retry, cellId, records, checkpoint, index, setIndex }: NasaDetailsProps) {
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (loading || !checkpoint) return <Skeleton className="h-56" />
  const fields = selected ? selected.fields : NASA_COMPONENTS.flatMap((c) => c.fields).filter((f) => !['discharge_voltage_min_v', 'discharge_temperature_end_c'].includes(f.key))
  return (
    <Panel title={selected ? selected.label : cellId} description={selected ? selected.description : 'Measured values at the selected discharge checkpoint.'} meta={<SourceTag source="nasa" />}>
      <div>
        <div className="flex items-baseline justify-between text-[12px]">
          <label htmlFor="explorer-checkpoint" className="text-fg-muted">Checkpoint</label>
          <span className="font-mono text-fg">{checkpoint.cycle_index} / {records.length}</span>
        </div>
        <input id="explorer-checkpoint" type="range" min={0} max={records.length - 1} value={index} onChange={(e) => setIndex(Number(e.target.value))} className="mt-2 w-full accent-[#00D5E8]" />
      </div>
      <div className="mt-3">
        <FieldRows fields={fields} values={checkpoint as unknown as Record<string, number>} />
      </div>
    </Panel>
  )
}

/** Runs POST /battery/recommend with this pack's profile. The pack itself is returned first. */
function SimilarPacks({ profile }: { profile: NonNullable<ReturnType<typeof useLocalProfiles>['data']>['profiles'][number] }) {
  const mutation = useMutation((body: RecommendationRequest) => api.recommend(body))
  useEffect(() => mutation.reset(), [profile.battery_id]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => {
    const fields = Object.keys(PROFILE_FEATURE_META) as ProfileFeature[]
    const body: RecommendationRequest = { profile: Object.fromEntries(fields.filter((f) => profile[f] != null).map((f) => [f, profile[f] as number])), top_k: 6 }
    void mutation.run(body)
  }
  const results = mutation.data?.results.filter((r) => r.battery_id !== profile.battery_id).slice(0, 5)
  return (
    <Panel title="Historical similarity" description="Packs with the closest operating profile." meta={<SourceTag source="model" />}>
      {mutation.status === 'idle' && (
        <Button size="sm" variant="ghost" onClick={run} icon={<Search className="size-3.5" />}>Find similar packs</Button>
      )}
      {mutation.status === 'loading' && <Skeleton className="h-32" />}
      {mutation.status === 'error' && mutation.error && <ErrorState compact error={mutation.error} onRetry={run} />}
      {results && (
        <>
          <ol className="flex flex-col gap-2">
            {results.map((r) => (
              <li key={r.battery_id} className="flex items-center gap-3 text-[13px]">
                <span className="w-24 font-mono text-fg">{r.battery_id}</span>
                <span className="w-24 text-[12px] text-fg-muted">{SUBSET_LABEL[r.subset]}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-950">
                  <div className="h-full rounded-full bg-cyan" style={{ width: `${Math.max(0, r.similarity) * 100}%` }} />
                </div>
                <span className="w-12 text-right font-mono text-[12px] tabular">{r.similarity.toFixed(3)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11.5px] leading-4 text-fg-faint">{mutation.data?.disclaimer}</p>
        </>
      )}
    </Panel>
  )
}

/** Runs POST /battery/predict-capacity on the selected checkpoint and compares it with the measurement. */
function CapacityCheck({ checkpoint }: { checkpoint: NasaCheckpoint }) {
  const mutation = useMutation((body: CapacityPredictionRequest) => api.predictCapacity(body))
  useEffect(() => mutation.reset(), [checkpoint.battery_id, checkpoint.cycle_index]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => {
    const { battery_id: _id, measured_capacity_ah: _m, soh_pct: _s, ...features } = checkpoint
    void mutation.run(features)
  }
  const result = mutation.data
  const residual = result ? result.predicted_capacity_ah - checkpoint.measured_capacity_ah : null
  return (
    <Panel title="Capacity estimate" description="Run the trained model on this checkpoint's discharge summary." meta={<Badge tone="amber">Experimental</Badge>}>
      {mutation.status === 'idle' && <Button size="sm" variant="ghost" onClick={run} icon={<Sparkles className="size-3.5" />}>Estimate capacity</Button>}
      {mutation.status === 'loading' && <Skeleton className="h-20" />}
      {mutation.status === 'error' && mutation.error && <ErrorState compact error={mutation.error} onRetry={run} />}
      {result && residual != null && (
        <>
          <dl className="grid grid-cols-3 gap-3">
            <div><dt className="text-[12px] text-fg-muted">Measured</dt><dd className="mt-1 font-mono text-[14px] text-cyan">{fmt.ah(checkpoint.measured_capacity_ah)}</dd></div>
            <div><dt className="text-[12px] text-fg-muted">Estimated</dt><dd className="mt-1 font-mono text-[14px] text-lime">{fmt.ah(result.predicted_capacity_ah)}</dd></div>
            <div><dt className="text-[12px] text-fg-muted">Difference</dt><dd className="mt-1 font-mono text-[14px]">{residual >= 0 ? '+' : ''}{fmt.num(residual * 1000, 1)} mAh</dd></div>
          </dl>
          <p className="mt-3 text-[11.5px] leading-4 text-fg-faint">
            This cell was part of the training data, so this is an in-sample check, not a validation result. {result.disclaimer}
          </p>
        </>
      )}
    </Panel>
  )
}
