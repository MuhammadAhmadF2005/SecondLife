import { useMemo, useState } from 'react'
import { FlaskConical, Sparkles } from 'lucide-react'
import { api } from '@/lib/api/endpoints'
import { useMutation } from '@/lib/hooks/useApi'
import { useModelInfo } from '@/lib/hooks/useData'
import type { CapacityFeature, CapacityPredictionRequest } from '@/lib/api/types'
import { Panel } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Field, inputClass } from '@/components/ui/Controls'
import { ErrorState } from '@/components/ui/States'
import { CAPACITY_FEATURE_META, fmt } from '@/lib/format'

const FIELDS = Object.keys(CAPACITY_FEATURE_META) as CapacityFeature[]
type Draft = Record<CapacityFeature, string>
const EMPTY = Object.fromEntries(FIELDS.map((f) => [f, ''])) as Draft

/** Form for POST /battery/predict-capacity with client-side checks against the training ranges. */
export function EstimateForm() {
  const info = useModelInfo()
  const ranges = info.data?.training_manifest.capacity_feature_ranges
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [exampleNote, setExampleNote] = useState<string | null>(null)
  const example = useMutation(() => api.modelExample())
  const predict = useMutation((body: CapacityPredictionRequest) => api.predictCapacity(body))

  const problems = useMemo(() => {
    const out: Partial<Record<CapacityFeature, string>> = {}
    for (const f of FIELDS) {
      const raw = draft[f].trim()
      if (!raw) { out[f] = 'Required'; continue }
      const v = Number(raw)
      if (!Number.isFinite(v)) { out[f] = 'Enter a number'; continue }
      if (f === 'cycle_index' && (!Number.isInteger(v) || v < 1)) { out[f] = 'Whole number ≥ 1'; continue }
      const r = ranges?.[f]
      if (r && (v < r.min || v > r.max)) out[f] = `Outside training range ${fmt.num(r.min, CAPACITY_FEATURE_META[f].digits)}–${fmt.num(r.max, CAPACITY_FEATURE_META[f].digits)}`
    }
    return out
  }, [draft, ranges])
  const touched = FIELDS.some((f) => draft[f] !== '')
  const valid = Object.keys(problems).length === 0

  const fillExample = async () => {
    const res = await example.run(undefined)
    if (!res) return
    setDraft(Object.fromEntries(FIELDS.map((f) => [f, String(res.input_example[f])])) as Draft)
    setExampleNote(`${res.record}. ${res.note}`)
    predict.reset()
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    void predict.run(Object.fromEntries(FIELDS.map((f) => [f, Number(draft[f])])) as unknown as CapacityPredictionRequest)
  }
  const result = predict.data

  return (
    <Panel
      title="Estimate capacity from a discharge summary"
      description="Enter a completed NASA-protocol discharge. Inputs outside the training ranges are rejected rather than extrapolated."
      meta={<Badge tone="amber">Experimental</Badge>}
      actions={<Button size="sm" variant="ghost" onClick={fillExample} loading={example.status === 'loading'} icon={<FlaskConical className="size-3.5" />}>Fill NASA example</Button>}
    >
      <div id="estimate" className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <form onSubmit={submit} noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {FIELDS.map((f) => {
              const meta = CAPACITY_FEATURE_META[f]
              const problem = touched && draft[f] !== '' ? problems[f] : undefined
              return (
                <Field key={f} label={`${meta.label}${meta.unit ? ` (${meta.unit})` : ''}`} htmlFor={`f-${f}`} hint={problem ? <span className="text-rose">{problem}</span> : undefined}>
                  <input
                    id={`f-${f}`}
                    inputMode="decimal"
                    className={inputClass}
                    value={draft[f]}
                    aria-invalid={!!problem}
                    placeholder={ranges?.[f] ? fmt.num(ranges[f].min, meta.digits) : ''}
                    onChange={(e) => setDraft((d) => ({ ...d, [f]: e.target.value }))}
                  />
                </Field>
              )
            })}
          </div>
          {exampleNote && <p className="mt-3 text-[12px] text-fg-faint">{exampleNote}</p>}
          {example.error && <ErrorState compact className="mt-3" error={example.error} />}
          <div className="mt-4 flex items-center gap-3">
            <Button type="submit" variant="primary" disabled={!valid} loading={predict.status === 'loading'} icon={<Sparkles className="size-4" />}>Estimate capacity</Button>
            {touched && !valid && <span className="text-[12.5px] text-fg-muted">{Object.keys(problems).length} field{Object.keys(problems).length === 1 ? '' : 's'} need attention</span>}
          </div>
        </form>
        <div className="rounded-[12px] border border-white/6 bg-ink-900/70 p-5">
          {predict.status === 'error' && predict.error ? (
            <ErrorState compact error={predict.error} />
          ) : result ? (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-[12px] text-fg-muted">Estimated capacity</p>
                <p className="mt-1 font-display text-[36px] font-medium leading-none tracking-[-0.03em] text-lime tabular">{fmt.num(result.predicted_capacity_ah, 4)}<span className="ml-1.5 font-mono text-sm text-fg-muted">Ah</span></p>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-[12px]">
                <div><dt className="text-fg-muted">Estimated SOH</dt><dd className="mt-1 font-mono text-[14px]">{fmt.pct(result.soh_pct, 2)}</dd></div>
                <div><dt className="text-fg-muted">Lab EOL reached</dt><dd className="mt-1 font-mono text-[14px]">{result.nasa_experimental_eol_threshold.threshold_reached ? 'Yes' : 'No'}</dd></div>
                <div><dt className="text-fg-muted">Model</dt><dd className="mt-1 font-mono text-[12.5px]">{result.model}</dd></div>
                <div><dt className="text-fg-muted">Version</dt><dd className="mt-1 font-mono text-[12.5px]">{result.model_version}</dd></div>
              </dl>
              <p className="text-[11.5px] leading-4 text-fg-faint">{result.nasa_experimental_eol_threshold.meaning} {result.disclaimer}</p>
            </div>
          ) : (
            <p className="text-[13px] leading-5 text-fg-muted">The estimate, its SOH against the 2 Ah rating and the model version appear here.</p>
          )}
        </div>
      </div>
    </Panel>
  )
}
