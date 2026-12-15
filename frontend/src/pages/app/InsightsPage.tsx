import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, ChevronDown, Info } from 'lucide-react'
import { Segmented } from '@/components/ui/Controls'
import { SourceTag } from '@/components/ui/SourceTag'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/States'
import { Skeleton } from '@/components/ui/Skeleton'
import { MiniSeries } from '@/components/ui/MiniSeries'
import { useNasaHistories } from '@/lib/hooks/useNasaHistories'
import { useLocalClusters, useLocalProfiles, useLocalRules, useModelInfo } from '@/lib/hooks/useData'
import { localInsights, modelInsights, nasaInsights, type Insight, type InsightKind } from '@/lib/insights'
import { chartColors } from '@/components/charts/theme'
import { cn } from '@/lib/cn'

type Filter = 'all' | InsightKind
const KIND_LABEL: Record<InsightKind, string> = { degradation: 'Degradation', pattern: 'Pattern', cluster: 'Cluster', anomaly: 'Unusual', model: 'Model' }

export default function InsightsPage() {
  const histories = useNasaHistories()
  const info = useModelInfo()
  const profiles = useLocalProfiles()
  const clusters = useLocalClusters()
  const rules = useLocalRules()
  const { hash } = useLocation()
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<string | null>(hash ? hash.slice(1) : null)

  const insights = useMemo(
    () => [
      ...nasaInsights(histories.data ?? []),
      ...localInsights(profiles.data, clusters.data, rules.data?.rules),
      ...(info.data ? modelInsights(info.data) : []),
    ],
    [histories.data, info.data, profiles.data, clusters.data, rules.data],
  )
  useEffect(() => {
    if (hash && insights.length) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' })
  }, [hash, insights.length])

  const loading = [histories, info].some((q) => q.status === 'loading')
  const localMissing = profiles.status === 'error' || clusters.status === 'error' || rules.status === 'error'
  const shown = insights.filter((i) => filter === 'all' || i.kind === filter)
  const kinds = [...new Set(insights.map((i) => i.kind))]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[80ch] text-[13.5px] leading-6 text-fg-muted">
          Findings computed in the browser from the API's data and model outputs. Open one to see the values it was derived from. They describe associations, not causes, and say nothing about safety or second-life suitability.
        </p>
        <Segmented<Filter> label="Filter insights" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))]} />
      </div>
      {localMissing && (
        <div className="flex items-center gap-2 rounded-[10px] border border-white/8 bg-ink-900/60 px-3 py-2 text-[12.5px] text-fg-muted">
          <Info className="size-4 text-amber" aria-hidden /> Local-pack insights are hidden because the unsupervised artifacts have not been generated.
          <Link to="/app/pipeline" className="text-cyan hover:underline">How to generate them</Link>
        </div>
      )}
      {loading && !insights.length ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : shown.length ? (
        <ul className="flex flex-col gap-3">
          {shown.map((insight) => (
            <InsightCard key={insight.id} insight={insight} open={open === insight.id} onToggle={() => setOpen(open === insight.id ? null : insight.id)} />
          ))}
        </ul>
      ) : (
        <EmptyState title="No insights available">Generate the analysis artifacts or check the API connection.</EmptyState>
      )}
    </div>
  )
}

function InsightCard({ insight, open, onToggle }: { insight: Insight; open: boolean; onToggle: () => void }) {
  return (
    <li id={insight.id} className={cn('surface overflow-hidden transition-colors', open && 'border-white/12')}>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-4 p-5 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={insight.kind === 'anomaly' ? 'amber' : insight.kind === 'model' ? 'neutral' : 'cyan'}>{KIND_LABEL[insight.kind]}</Badge>
            <SourceTag source={insight.source} />
          </div>
          <h3 className="mt-2.5 font-display text-[16px] font-medium tracking-[-0.01em] text-fg">{insight.title}</h3>
          <p className="mt-1.5 max-w-[90ch] text-[13.5px] leading-6 text-fg-muted">{insight.body}</p>
        </div>
        <ChevronDown className={cn('mt-1 size-4 shrink-0 text-fg-faint transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}>
            <div className="border-t border-white/6 bg-ink-900/50 px-5 py-4">
              <p className="text-[12px] text-fg-muted">Method</p>
              <p className="mt-1 text-[13px] text-fg">{insight.method}</p>
              <div className="mt-4"><EvidenceView insight={insight} /></div>
              {insight.caution && <p className="mt-4 text-[12.5px] leading-5 text-amber">{insight.caution}</p>}
              {insight.link && (
                <Link to={insight.link.to} className="mt-4 inline-flex items-center gap-1 text-[13px] text-cyan hover:underline">
                  {insight.link.label} <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

function EvidenceView({ insight }: { insight: Insight }) {
  const e = insight.evidence
  if (e.type === 'series') {
    const highlight = new Set(e.highlight ?? [])
    return (
      <div className="h-56">
        <MiniSeries
          lines={[
            { name: e.label, color: chartColors.measured, data: e.x.map((x, i) => [x, e.y[i]] as [number, number]) },
            ...(highlight.size ? [{ name: 'Rise > 10 mAh', color: chartColors.predicted, data: e.x.map((x, i) => [x, e.y[i]] as [number, number]).filter(([x]) => highlight.has(x)), points: true }] : []),
          ]}
          unit={e.yLabel}
          digits={3}
          xLabel={e.xLabel}
          ariaLabel={e.label}
        />
      </div>
    )
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-[12.5px]">
        <thead className="text-fg-muted"><tr className="border-b border-white/8">{e.columns.map((c) => <th key={c} className="py-2 pr-4 font-normal">{c}</th>)}</tr></thead>
        <tbody className="font-mono tabular">
          {e.rows.map((row, i) => (
            <tr key={i} className="border-b border-white/6 last:border-0">{row.map((cell, j) => <td key={j} className={cn('py-2 pr-4', j === 0 ? 'font-sans text-fg' : 'text-fg-muted')}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
