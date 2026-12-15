import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { LOCAL_REPORT } from '@/lib/facts'
import { fmt, SUBSET_LABEL } from '@/lib/format'
import { chartColors } from '@/components/charts/theme'
import type { ApiError } from '@/lib/api/client'
import { cn } from '@/lib/cn'

/**
 * Views of the local-pack results recorded in the project report. They stand
 * in for the per-pack and per-episode views when the processed local
 * artifacts are not available, and are always labelled as report figures.
 */

export const SUBSET_COLORS: Record<string, string> = { regular: '#00D5E8', recommissioned: '#9C8CFF', second_life: '#B8F36A' }

/** True when a request failed only because a local artifact has not been generated. */
export function artifactMissing(q: { status: string; error?: ApiError }) {
  return q.status === 'error' && !!q.error?.isArtifactMissing
}

/** One quiet note per page instead of an error in every panel. */
export function LocalDataNote({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div className={cn('flex items-start gap-2 rounded-[10px] border border-white/8 bg-ink-900/60 px-3.5 py-2.5 text-[12.5px] leading-5 text-fg-muted', className)}>
      <FileText className="mt-[3px] size-3.5 shrink-0 text-cyan" aria-hidden />
      <p>
        {children ?? 'Local-pack figures here come from the project report.'} Pack-by-pack detail appears once the 26-pack dataset is processed on this machine.{' '}
        <Link to="/app/pipeline" className="whitespace-nowrap text-cyan hover:underline">How to add it</Link>
      </p>
    </div>
  )
}

/** Raw rows by subset as an interactive stacked bar, with discharge coverage below. */
export function SubsetComposition({ compact = false }: { compact?: boolean }) {
  const [active, setActive] = useState<string | null>(null)
  const { subsets, totalRows, dischargeRows } = LOCAL_REPORT
  const focus = subsets.find((s) => s.name === active)
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-baseline justify-between">
          <p className="font-display text-[28px] font-medium leading-none tracking-[-0.03em] tabular">
            {fmt.int(focus ? focus.rows : totalRows)}
          </p>
          <p className="text-[12px] text-fg-muted">{focus ? `${SUBSET_LABEL[focus.name]} rows · ${focus.packs} packs` : 'raw rows · 26 packs'}</p>
        </div>
        <div className="mt-3 flex h-3 gap-[2px] overflow-hidden rounded-full" onMouseLeave={() => setActive(null)}>
          {subsets.map((s) => (
            <button
              key={s.name}
              type="button"
              aria-label={`${SUBSET_LABEL[s.name]}: ${fmt.int(s.rows)} rows`}
              onMouseEnter={() => setActive(s.name)}
              onFocus={() => setActive(s.name)}
              onBlur={() => setActive(null)}
              className="h-full transition-opacity duration-200 focus-visible:outline-none"
              style={{ width: `${(s.rows / totalRows) * 100}%`, background: SUBSET_COLORS[s.name], opacity: active && active !== s.name ? 0.25 : 1 }}
            />
          ))}
        </div>
      </div>
      <ul className={cn('grid gap-2', compact ? 'grid-cols-1' : 'grid-cols-3')}>
        {subsets.map((s) => (
          <li
            key={s.name}
            onMouseEnter={() => setActive(s.name)}
            onMouseLeave={() => setActive(null)}
            className={cn('flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[12.5px] transition-colors', active === s.name && 'bg-white/[0.04]', !compact && 'flex-col items-start')}
          >
            <span className="inline-flex items-center gap-2 text-fg"><span className="size-2 rounded-full" style={{ background: SUBSET_COLORS[s.name] }} />{SUBSET_LABEL[s.name]}</span>
            <span className="font-mono text-[11.5px] text-fg-muted tabular">{s.packs} packs · {fmt.pct((s.rows / totalRows) * 100)}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-white/6 pt-3">
        <div className="flex items-baseline justify-between text-[12px]">
          <span className="text-fg-muted">Rows with load-board measurements</span>
          <span className="font-mono tabular">{fmt.pct((dischargeRows / totalRows) * 100, 2)}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-950">
          <div className="h-full rounded-full bg-cyan/70" style={{ width: `${(dischargeRows / totalRows) * 100}%` }} />
        </div>
        <p className="mt-2 text-[11.5px] leading-4 text-fg-faint">Load-board fields are recorded only while discharging, so they are missing by design during charge and rest.</p>
      </div>
    </div>
  )
}

/** Explained variance of the two retained principal components. */
export function PcaVariance() {
  const [active, setActive] = useState<number | null>(null)
  const parts = [
    { label: 'PC1', value: LOCAL_REPORT.pca[0], color: chartColors.measured },
    { label: 'PC2', value: LOCAL_REPORT.pca[1], color: '#9C8CFF' },
    { label: 'Not retained', value: 1 - LOCAL_REPORT.pca[0] - LOCAL_REPORT.pca[1], color: '#2a353c' },
  ]
  return (
    <div onMouseLeave={() => setActive(null)}>
      <div className="flex h-10 gap-[3px] overflow-hidden rounded-[8px]">
        {parts.map((p, i) => (
          <button
            key={p.label}
            type="button"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            aria-label={`${p.label}: ${fmt.pct(p.value * 100, 2)} of variance`}
            className="relative h-full transition-opacity duration-200"
            style={{ width: `${p.value * 100}%`, background: p.color, opacity: active != null && active !== i ? 0.3 : 1 }}
          >
            <span className={cn('absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[11.5px]', i === 2 ? 'text-fg-muted' : 'text-ink-950')}>{p.label}</span>
          </button>
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-[12px]">
        {parts.map((p, i) => (
          <div key={p.label} className={cn('transition-opacity', active != null && active !== i && 'opacity-40')}>
            <dt className="text-fg-muted">{p.label}</dt>
            <dd className="mt-0.5 font-mono text-[14px] tabular">{fmt.pct(p.value * 100, 2)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[12px] leading-5 text-fg-muted">
        Two components keep <span className="font-mono text-fg">{fmt.pct((LOCAL_REPORT.pca[0] + LOCAL_REPORT.pca[1]) * 100, 2)}</span> of the variation in the 854 standardised episode features.
      </p>
    </div>
  )
}

/** Silhouette score on its −1 to 1 scale, with the conventional reading bands. */
export function ClusterQuality() {
  const s = LOCAL_REPORT.silhouette
  const pos = ((s + 1) / 2) * 100
  const bands = [
    { from: -1, to: 0.25, label: 'No real structure' },
    { from: 0.25, to: 0.5, label: 'Weak' },
    { from: 0.5, to: 0.7, label: 'Reasonable' },
    { from: 0.7, to: 1, label: 'Strong' },
  ]
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] text-fg-muted">Silhouette, {LOCAL_REPORT.clusters} clusters</span>
        <span className="font-mono text-[20px] tabular">{s.toFixed(4)}</span>
      </div>
      <div className="relative mt-3 h-7">
        <div className="absolute inset-x-0 top-2.5 flex h-2 gap-[2px] overflow-hidden rounded-full">
          {bands.map((b, i) => (
            <div key={b.label} title={b.label} style={{ width: `${((b.to - b.from) / 2) * 100}%`, background: ['#1d272d', '#2b3d45', '#2f5960', '#2f7f86'][i] }} />
          ))}
        </div>
        <div className="absolute top-0 h-7 w-[2px] rounded-full bg-lime shadow-[0_0_10px_#B8F36A]" style={{ left: `${pos}%` }} />
      </div>
      <div className="flex justify-between font-mono text-[10.5px] text-fg-faint"><span>−1</span><span>0</span><span>1</span></div>
      <p className="mt-2 text-[12px] leading-5 text-fg-muted">
        Falls in the <span className="text-fg">weak structure</span> band: operating patterns overlap, so clusters describe tendencies rather than distinct pack types.
      </p>
      <div className="mt-3 flex items-baseline justify-between border-t border-white/6 pt-3 text-[12px]">
        <span className="text-fg-muted">Davies–Bouldin (lower is better)</span>
        <span className="font-mono text-[14px] tabular">{LOCAL_REPORT.daviesBouldin.toFixed(4)}</span>
      </div>
    </div>
  )
}

type RuleGroup = 'both' | 'antecedent' | 'consequent' | 'neither'

/**
 * The documented association rule, drawn per 100 episodes. Group sizes are
 * derived from support, confidence and lift:
 *   P(A and B) = support, P(A) = support / confidence, P(B) = confidence / lift.
 */
export function RuleExplainer() {
  const r = LOCAL_REPORT.exampleRule
  const both = Math.round(r.support * 100)
  const a = Math.round((r.support / r.confidence) * 100)
  const b = Math.round((r.confidence / r.lift) * 100)
  const groups: { key: RuleGroup; label: string; n: number; color: string }[] = [
    { key: 'both', label: 'Both', n: both, color: chartColors.predicted },
    { key: 'antecedent', label: `${r.antecedent} only`, n: a - both, color: chartColors.measured },
    { key: 'consequent', label: `${r.consequent} only`, n: b - both, color: '#9C8CFF' },
    { key: 'neither', label: 'Neither', n: 100 - a - b + both, color: '#2a353c' },
  ]
  const [active, setActive] = useState<RuleGroup | null>(null)
  const cells = groups.flatMap((g) => Array.from({ length: g.n }, () => g))
  return (
    <div className="grid gap-5 md:grid-cols-[auto_1fr]">
      <div className="grid w-[220px] grid-cols-10 gap-[3px]" role="img" aria-label="100 episodes grouped by the rule's antecedent and consequent" onMouseLeave={() => setActive(null)}>
        {cells.map((g, i) => (
          <div
            key={i}
            onMouseEnter={() => setActive(g.key)}
            className="aspect-square rounded-[3px] transition-all duration-200"
            style={{ background: g.color, opacity: active && active !== g.key ? 0.18 : 1, transform: active === g.key ? 'scale(1.08)' : undefined }}
          />
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-[14px] leading-6">
          <span className="rounded bg-cyan/12 px-1.5 py-0.5 text-cyan">{r.antecedent}</span>
          <span className="mx-2 text-fg-faint">tends to come with</span>
          <span className="rounded bg-[#9C8CFF]/15 px-1.5 py-0.5 text-[#c3b9ff]">{r.consequent}</span>
        </p>
        <ul className="flex flex-col gap-1">
          {groups.map((g) => (
            <li
              key={g.key}
              onMouseEnter={() => setActive(g.key)}
              onMouseLeave={() => setActive(null)}
              className={cn('flex items-center justify-between gap-3 rounded-md px-2 py-1 text-[12.5px] transition-colors', active === g.key && 'bg-white/[0.05]')}
            >
              <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-[3px]" style={{ background: g.color }} />{g.label}</span>
              <span className="font-mono text-fg-muted tabular">{g.n}</span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-3 gap-3 border-t border-white/6 pt-3 text-[12px]">
          <div><dt className="text-fg-muted">Support</dt><dd className="mt-0.5 font-mono text-[14px]">{r.support.toFixed(3)}</dd></div>
          <div><dt className="text-fg-muted">Confidence</dt><dd className="mt-0.5 font-mono text-[14px]">{r.confidence.toFixed(3)}</dd></div>
          <div><dt className="text-fg-muted">Lift</dt><dd className="mt-0.5 font-mono text-[14px]">{r.lift.toFixed(3)}</dd></div>
        </dl>
        <p className="text-[11.5px] leading-4 text-fg-faint">
          Squares are a per-100-episode view derived from the reported support, confidence and lift. When an episode has many discharge rows, low load current is {r.lift.toFixed(2)}× more likely than its base rate. This is co-occurrence, not cause.
        </p>
      </div>
    </div>
  )
}
