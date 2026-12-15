import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { SourceTag, type Source } from '@/components/ui/SourceTag'

const CAPABILITIES: { title: string; body: string; to: string; endpoint: string; sources: Source[] }[] = [
  {
    title: 'Battery Explorer',
    body: 'Turn a pack or cell in 3D and see which parts are actually instrumented, and what each sensor recorded.',
    to: '/app/explorer',
    endpoint: 'GET /data/local/profiles',
    sources: ['local', 'nasa'],
  },
  {
    title: 'Degradation analysis',
    body: 'Measured capacity, state of health and an experimental forecast with a projected end-of-life checkpoint.',
    to: '/app/degradation',
    endpoint: 'POST /battery/forecast',
    sources: ['nasa'],
  },
  {
    title: 'Capacity estimation',
    body: 'Estimate capacity from a completed discharge summary, with inputs checked against the training ranges.',
    to: '/app/degradation#estimate',
    endpoint: 'POST /battery/predict-capacity',
    sources: ['nasa', 'model'],
  },
  {
    title: 'Operating patterns',
    body: 'Cluster 854 operating episodes, project them with PCA, and read the descriptive rules they share.',
    to: '/app/analytics',
    endpoint: 'GET /data/local/clusters',
    sources: ['local'],
  },
  {
    title: 'Historical similarity',
    body: 'Find the packs whose operating profile is closest to one you describe, ranked by cosine similarity.',
    to: '/app/compare',
    endpoint: 'POST /battery/recommend',
    sources: ['local'],
  },
  {
    title: 'Model transparency',
    body: 'Every metric comes from grouped or chronological validation and is shown with its limitations.',
    to: '/app/models',
    endpoint: 'GET /model/info',
    sources: ['nasa'],
  },
]

export function Capabilities() {
  return (
    <section className="border-t border-white/6 py-28" aria-labelledby="capabilities-title">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="capabilities-title" className="font-display text-[36px] font-medium leading-[1.1] tracking-[-0.035em] text-balance sm:text-[44px]">
            One workspace for lifecycle research.
          </h2>
          <p className="mt-4 max-w-[420px] text-[16px] leading-7 text-fg-muted">
            Each view is backed by a live API route and labelled with the dataset it reads from.
          </p>
        </div>
        <ul className="divide-y divide-white/6 border-y border-white/6">
          {CAPABILITIES.map((c) => (
            <li key={c.title}>
              <Link to={c.to} className="group grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 py-6 transition-colors hover:bg-white/[0.015] sm:px-3">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-[19px] font-medium tracking-[-0.015em] text-fg">
                    {c.title}
                    <ArrowUpRight className="size-4 text-fg-faint transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cyan" aria-hidden />
                  </h3>
                  <p className="mt-1.5 max-w-[520px] text-[14.5px] leading-6 text-fg-muted">{c.body}</p>
                </div>
                <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:flex-col sm:items-end">
                  <code className="font-mono text-[11.5px] text-fg-faint">{c.endpoint}</code>
                  <div className="flex gap-1.5">
                    {c.sources.map((s) => <SourceTag key={s} source={s} />)}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
