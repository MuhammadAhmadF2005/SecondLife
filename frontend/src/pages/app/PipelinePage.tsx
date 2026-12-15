import { useState } from 'react'
import { Check, CircleCheck, CircleDashed, CircleX, Copy } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useApiStatus } from '@/lib/apiStatus'
import { useDataSummary } from '@/lib/hooks/useData'
import { cn } from '@/lib/cn'

interface Stage {
  name: string
  description: string
  command: string
  outputs: { name: string; ok: boolean | undefined }[]
  source: string
}

export default function PipelinePage() {
  const status = useApiStatus()
  const summary = useDataSummary()
  const local = summary.data?.local.artifacts
  const nasa = summary.data?.nasa.artifacts
  const has = (set: Record<string, boolean> | undefined, name: string) => (set ? !!set[name] : undefined)

  const stages: Stage[] = [
    {
      name: 'Download NASA PCoE cells',
      description: 'Fetches B0005, B0006, B0007 and B0018 and verifies each SHA-256 checksum.',
      command: 'python scripts/download_nasa_pcoe.py',
      outputs: [{ name: 'data/raw/nasa_pcoe/*.mat', ok: undefined }],
      source: 'NASA PCoE',
    },
    {
      name: 'Train NASA models',
      description: 'Leave-one-cell-out validation, then fits the capacity and risk models and exports the measured checkpoint table.',
      command: 'PYTHONPATH=src python scripts/train_nasa_models.py',
      outputs: ['capacity_model.joblib', 'risk_model.joblib', 'training_manifest.json', 'nasa_cycles.csv'].map((n) => ({ name: n, ok: has(nasa, n) })),
      source: 'NASA PCoE',
    },
    {
      name: 'Build local episode features',
      description: 'Cleans the 26 raw CSVs, segments operating episodes and extracts battery-local features. Requires the raw local dataset.',
      command: 'PYTHONPATH=src python scripts/build_features.py --raw-root data/raw/battery_alt_dataset --output data/processed/cycle_features.csv',
      outputs: [{ name: 'data/processed/cycle_features.csv', ok: undefined }],
      source: 'Local packs',
    },
    {
      name: 'Run unsupervised analysis',
      description: 'K-Means, PCA, association rules and per-pack profiles.',
      command: 'PYTHONPATH=src python scripts/run_unsupervised.py --input data/processed/cycle_features.csv --output-dir artifacts/unsupervised',
      outputs: ['battery_profiles.csv', 'cluster_assignments.csv', 'cluster_profiles.csv', 'cluster_metrics.csv', 'pca_coordinates.csv', 'pca_variance.csv', 'association_rules.csv'].map((n) => ({ name: n, ok: has(local, n) })),
      source: 'Local packs',
    },
  ]

  const models = status.health?.supervised_models
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <ServiceCard
          title="API service"
          state={status.state === 'online' ? 'ok' : status.state === 'offline' ? 'down' : 'unknown'}
          lines={status.health ? [`status ${status.health.status}`, `version ${status.health.model_version}`] : [status.error?.detail ?? 'Checking…']}
          footer={status.checkedAt ? `Checked ${status.checkedAt.toLocaleTimeString()}` : undefined}
        />
        <ServiceCard
          title="Supervised models"
          state={!models ? 'unknown' : models.capacity_model_loaded && models.risk_model_loaded ? 'ok' : 'down'}
          lines={models ? [`capacity ${models.capacity_model_loaded ? 'loaded' : 'missing'}`, `risk ${models.risk_model_loaded ? 'loaded' : 'missing'}`, `${models.capacity_observations} observations, ${models.battery_groups} cells`] : ['—']}
        />
        <ServiceCard
          title="Historical profiles"
          state={!status.health ? 'unknown' : status.health.profiles_loaded ? 'ok' : 'down'}
          lines={status.health ? [`${status.health.profiles_loaded} pack profiles loaded`] : ['—']}
        />
      </div>

      <Panel title="Pipeline stages" description="Run from the repository root. Generated data and artifacts are ignored by Git and mounted read-only into the Docker container.">
        <ol className="flex flex-col">
          {stages.map((stage, i) => {
            const known = stage.outputs.filter((o) => o.ok !== undefined)
            const done = known.length > 0 && known.every((o) => o.ok)
            const partial = known.some((o) => o.ok) && !done
            return (
              <li key={stage.name} className="grid gap-3 border-b border-white/6 py-5 first:pt-0 last:border-0 last:pb-0 md:grid-cols-[28px_1fr_1.3fr]">
                <span className="font-mono text-[12px] text-fg-faint">{i + 1}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-medium text-fg">{stage.name}</p>
                    <Badge>{stage.source}</Badge>
                    {known.length > 0 && <Badge tone={done ? 'lime' : partial ? 'amber' : 'amber'}>{done ? 'Generated' : partial ? 'Partial' : 'Not generated'}</Badge>}
                  </div>
                  <p className="mt-1 text-[13px] leading-5 text-fg-muted">{stage.description}</p>
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {stage.outputs.map((o) => (
                      <li key={o.name} className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-fg-muted">
                        {o.ok === undefined ? <CircleDashed className="size-3 text-fg-faint" aria-label="Not checked by the API" /> : o.ok ? <CircleCheck className="size-3 text-lime" aria-label="Present" /> : <CircleX className="size-3 text-amber" aria-label="Missing" />}
                        {o.name}
                      </li>
                    ))}
                  </ul>
                </div>
                <CommandBlock command={stage.command} />
              </li>
            )
          })}
        </ol>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Orchestration and CI">
          <ul className="flex flex-col gap-3 text-[13px] leading-5 text-fg-muted">
            <li><span className="text-fg">Prefect flow</span>: <code className="font-mono text-[12px]">prefect/flows/battery_lifecycle.py</code> runs the feature flow locally. Prefect is optional and falls back to a plain wrapper.</li>
            <li><span className="text-fg">GitHub Actions</span>: installs the package, runs the test suite, compiles sources and builds this frontend.</li>
            <li><span className="text-fg">MLflow</span>: declared as a dependency. Experiment logging is not yet wired into training.</li>
          </ul>
        </Panel>
        <Panel title="Run with Docker">
          <CommandBlock command="docker compose up --build" />
          <p className="mt-3 text-[13px] leading-5 text-fg-muted">The image builds this frontend, runs the API as a non-root user and serves both on port 8000. Generate the artifacts above first so the container can mount them.</p>
        </Panel>
      </div>
    </div>
  )
}

function ServiceCard({ title, state, lines, footer }: { title: string; state: 'ok' | 'down' | 'unknown'; lines: string[]; footer?: string }) {
  const Icon = state === 'ok' ? CircleCheck : state === 'down' ? CircleX : CircleDashed
  return (
    <section className="surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-semibold">{title}</h2>
        <Icon className={cn('size-5', state === 'ok' ? 'text-lime' : state === 'down' ? 'text-amber' : 'text-fg-faint')} aria-label={state} />
      </div>
      <ul className="mt-3 space-y-1 font-mono text-[12px] text-fg-muted">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
      {footer && <p className="mt-3 text-[11.5px] text-fg-faint">{footer}</p>}
    </section>
  )
}

function CommandBlock({ command }: { command: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-start gap-2 rounded-[9px] border border-white/8 bg-ink-950 p-2.5 pl-3">
      <code className="min-w-0 flex-1 break-all font-mono text-[12px] leading-5 text-fg">{command}</code>
      <Button
        size="sm"
        variant="quiet"
        className="h-7 px-2"
        aria-label="Copy command"
        onClick={() => {
          void navigator.clipboard.writeText(command).then(() => {
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          })
        }}
      >
        {copied ? <Check className="size-3.5 text-lime" /> : <Copy className="size-3.5" />}
      </Button>
    </div>
  )
}
