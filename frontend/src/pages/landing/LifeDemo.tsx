import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useNasaCell, useNasaCells } from '@/lib/hooks/useData'
import { Segmented } from '@/components/ui/Controls'
import { SourceTag } from '@/components/ui/SourceTag'
import { ErrorState } from '@/components/ui/States'
import { Skeleton } from '@/components/ui/Skeleton'
import { fmt } from '@/lib/format'
import { cn } from '@/lib/cn'

const DemoCanvas = lazy(() => import('@/components/three/CellStage'))

/**
 * Scrub through a real NASA cell's measured discharge history. The cell's
 * charge window shows measured capacity divided by the 2 Ah rating (SOH).
 */
export function LifeDemo() {
  const cells = useNasaCells()
  const [cellId, setCellId] = useState('B0005')
  const history = useNasaCell(cellId)
  const records = history.data?.records ?? []
  const [index, setIndex] = useState(0)

  useEffect(() => setIndex(0), [cellId])
  const record = records[Math.min(index, records.length - 1)]
  const rated = history.data?.rated_capacity_ah ?? 2
  const eol = history.data?.end_of_life_capacity_ah ?? 1.4
  const level = record ? Math.min(1, record.measured_capacity_ah / rated) : 0.82

  const sparkPath = useMemo(() => {
    if (!records.length) return ''
    const caps = records.map((r) => r.measured_capacity_ah)
    const min = Math.min(...caps, eol) - 0.03
    const max = Math.max(...caps) + 0.03
    return caps
      .map((c, i) => `${i === 0 ? 'M' : 'L'}${(i / (caps.length - 1)) * 100},${40 - ((c - min) / (max - min)) * 40}`)
      .join(' ')
  }, [records, eol])

  const cellOptions = (cells.data?.cells ?? []).map((c) => ({ value: c.battery_id, label: c.battery_id }))

  return (
    <section id="demo" className="relative border-t border-white/6 py-28" aria-labelledby="demo-title">
      <div className="mx-auto grid max-w-[1280px] gap-12 px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div className="relative h-[440px] overflow-hidden rounded-[20px] border border-white/6 bg-[radial-gradient(ellipse_at_50%_35%,#16242b,#0b0f12_70%)] lg:h-[560px]">
          <Suspense fallback={null}>
            <DemoCanvas level={level} />
          </Suspense>
          <div className="pointer-events-none absolute left-5 top-5 flex flex-col gap-1">
            <span className="font-mono text-[12px] text-fg-muted">{cellId}</span>
            <span className="font-display text-[40px] font-medium leading-none tracking-[-0.04em] tabular">
              {record ? fmt.pct(record.soh_pct, 1) : '—'}
            </span>
            <span className="text-[12px] text-fg-faint">State of health, measured</span>
          </div>
        </div>

        <div>
          <h2 id="demo-title" className="font-display text-[36px] font-medium leading-[1.1] tracking-[-0.035em] text-balance sm:text-[44px]">
            Scrub through a real cell's life.
          </h2>
          <p className="mt-4 max-w-[520px] text-[16px] leading-7 text-fg-muted">
            Each step is one measured discharge from the NASA Ames ageing experiment. The window on the cell fills to
            its measured capacity against the 2 Ah rating.
          </p>

          <div className="mt-9 surface p-5">
            {cells.status === 'error' || history.status === 'error' ? (
              <ErrorState compact error={(cells.error ?? history.error)!} onRetry={() => { cells.refetch(); history.refetch() }} />
            ) : !record ? (
              <div className="flex flex-col gap-4">
                <Skeleton className="h-8 w-60" />
                <Skeleton className="h-12" />
                <Skeleton className="h-16" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Segmented label="NASA cell" value={cellId} onChange={setCellId} options={cellOptions} />
                  <SourceTag source="nasa" />
                </div>
                <div className="mt-6">
                  <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-14 w-full overflow-visible" aria-hidden>
                    <path d={sparkPath} fill="none" stroke="#00D5E8" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
                    <line
                      x1={(index / Math.max(1, records.length - 1)) * 100}
                      x2={(index / Math.max(1, records.length - 1)) * 100}
                      y1="0"
                      y2="40"
                      stroke="#B8F36A"
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  <label htmlFor="checkpoint" className="sr-only">Discharge checkpoint</label>
                  <input
                    id="checkpoint"
                    type="range"
                    min={0}
                    max={records.length - 1}
                    value={index}
                    onChange={(e) => setIndex(Number(e.target.value))}
                    className="mt-2 w-full accent-[#00D5E8]"
                    aria-valuetext={`Checkpoint ${record.cycle_index}, ${fmt.ah(record.measured_capacity_ah)}`}
                  />
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
                  <Readout label="Checkpoint" value={`${record.cycle_index} / ${records.length}`} />
                  <Readout label="Capacity" value={fmt.ah(record.measured_capacity_ah)} tone={record.measured_capacity_ah <= eol ? 'amber' : undefined} />
                  <Readout label="Discharge time" value={fmt.duration(record.discharge_duration_s)} />
                  <Readout label="Peak temperature" value={`${fmt.num(record.discharge_temperature_max_c, 1)} °C`} />
                </dl>
                <p className={cn('mt-5 text-[12.5px] leading-5', record.measured_capacity_ah <= eol ? 'text-amber' : 'text-fg-faint')}>
                  {record.measured_capacity_ah <= eol
                    ? `Below the ${eol} Ah end-of-life threshold used in the NASA experiment. This is a lab cutoff, not a safety or reuse criterion.`
                    : `NASA's experiment used ${eol} Ah as its end-of-life cutoff.`}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function Readout({ label, value, tone }: { label: string; value: string; tone?: 'amber' }) {
  return (
    <div>
      <dt className="text-[12px] text-fg-muted">{label}</dt>
      <dd className={cn('mt-1 font-mono text-[15px] tabular', tone === 'amber' ? 'text-amber' : 'text-fg')}>{value}</dd>
    </div>
  )
}
