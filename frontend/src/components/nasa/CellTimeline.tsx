import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import type { NasaCellHistory, NasaCheckpoint } from '@/lib/api/types'
import { Button } from '@/components/ui/Button'
import { cellColor } from '@/lib/hooks/useNasaHistories'
import { fmt } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { LineupCell } from '@/components/three/CellLineup'

const CellLineup = lazy(() => import('@/components/three/CellLineup'))

/** The measured record at a checkpoint, or the cell's last record if its run had ended. */
function recordAt(h: NasaCellHistory, checkpoint: number): { record: NasaCheckpoint; ended: boolean } {
  let found = h.records[0]
  for (const r of h.records) {
    if (r.cycle_index <= checkpoint) found = r
    else break
  }
  return { record: found, ended: checkpoint > h.records[h.records.length - 1].cycle_index }
}

interface Props {
  histories: NasaCellHistory[]
  checkpoint: number
  onCheckpoint: (c: number) => void
  selected: string
  onSelect: (id: string) => void
}

/**
 * All NASA cells at one shared discharge checkpoint. Scrub, play, or hover the
 * capacity chart; every value shown is a measured capacity.
 */
export function CellTimeline({ histories, checkpoint, onCheckpoint, selected, onSelect }: Props) {
  const [playing, setPlaying] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null)
  const rated = histories[0]?.rated_capacity_ah ?? 2
  const eol = histories[0]?.end_of_life_capacity_ah ?? 1.4
  const max = Math.max(...histories.map((h) => h.records[h.records.length - 1].cycle_index))
  const min = Math.min(...histories.map((h) => h.records[0].cycle_index))

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      onCheckpoint(checkpoint >= max ? max : checkpoint + 1)
      if (checkpoint >= max) setPlaying(false)
    }, 70)
    return () => window.clearInterval(id)
  }, [playing, checkpoint, max, onCheckpoint])

  const rows = useMemo(
    () =>
      histories.map((h) => {
        const { record, ended } = recordAt(h, checkpoint)
        const first = h.records[0].measured_capacity_ah
        return { h, record, ended, first, fade: ((first - record.measured_capacity_ah) / first) * 100 }
      }),
    [histories, checkpoint],
  )
  const lineup: LineupCell[] = rows.map(({ h, record, ended }) => ({
    id: h.battery_id,
    level: record.measured_capacity_ah / rated,
    color: cellColor(h.battery_id),
    value: fmt.ah(record.measured_capacity_ah),
    ended,
    belowEol: record.measured_capacity_ah <= eol,
  }))
  const active = hovered ?? selected

  return (
    <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
      <div className="relative h-[360px] overflow-hidden rounded-[12px] bg-[radial-gradient(ellipse_at_50%_45%,#132028,transparent_72%)]">
        <Suspense fallback={null}>
          <CellLineup cells={lineup} active={active} onHover={setHovered} onSelect={onSelect} />
        </Suspense>
        <p className="pointer-events-none absolute bottom-3 left-4 text-[11.5px] text-fg-faint">Drag to turn · click a cell to select it</p>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[12px] text-fg-muted">Discharge checkpoint</p>
            <p className="font-display text-[34px] font-medium leading-none tracking-[-0.04em] tabular">{checkpoint}</p>
          </div>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (checkpoint >= max) onCheckpoint(min)
                setPlaying((p) => !p)
              }}
              icon={playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            >
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Button size="sm" variant="quiet" aria-label="Back to first checkpoint" onClick={() => { setPlaying(false); onCheckpoint(min) }}>
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          value={checkpoint}
          onChange={(e) => { setPlaying(false); onCheckpoint(Number(e.target.value)) }}
          aria-label="Discharge checkpoint"
          className="mt-4 w-full accent-[#00D5E8]"
        />
        <ul className="mt-4 flex flex-col gap-1">
          {rows.map(({ h, record, ended, fade }) => (
            <li key={h.battery_id}>
              <button
                type="button"
                onClick={() => onSelect(h.battery_id)}
                onMouseEnter={() => setHovered(h.battery_id)}
                onMouseLeave={() => setHovered(null)}
                className={cn('grid w-full grid-cols-[72px_1fr_auto] items-center gap-3 rounded-md px-2 py-2 text-left text-[12.5px] transition-colors hover:bg-white/[0.04]', selected === h.battery_id && 'bg-white/[0.05]')}
              >
                <span className="inline-flex items-center gap-2 font-mono"><span className="size-2 rounded-full" style={{ background: cellColor(h.battery_id) }} />{h.battery_id}</span>
                <span className="relative h-1.5 overflow-hidden rounded-full bg-ink-950">
                  <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-150" style={{ width: `${(record.measured_capacity_ah / rated) * 100}%`, background: cellColor(h.battery_id) }} />
                  <span className="absolute inset-y-0 w-px bg-amber" style={{ left: `${(eol / rated) * 100}%` }} />
                </span>
                <span className="w-[118px] text-right font-mono tabular text-fg-muted">
                  {ended ? <span className="text-fg-faint">ended {record.cycle_index}</span> : <><span className="text-fg">{fmt.ah(record.measured_capacity_ah)}</span> −{fade.toFixed(1)}%</>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-3 text-[11.5px] leading-4 text-fg-faint">
          Fill shows measured capacity ÷ {rated} Ah rated. The amber tick marks the {eol} Ah lab end-of-life cutoff, which is not a safety threshold.
        </p>
      </div>
    </div>
  )
}
