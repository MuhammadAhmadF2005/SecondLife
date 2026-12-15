import { Check, Minus } from 'lucide-react'
import { SourceTag } from '@/components/ui/SourceTag'
import { DOCUMENTED } from '@/lib/facts'
import { fmt } from '@/lib/format'

const DATASETS = [
  {
    source: 'local' as const,
    name: 'Local accelerated-life packs',
    figures: [
      [fmt.int(DOCUMENTED.local.packs), 'battery packs'],
      [fmt.int(DOCUMENTED.local.rawRows), 'raw telemetry rows'],
      [fmt.int(DOCUMENTED.local.episodes), 'processed episodes'],
    ],
    has: ['Pack voltage and current', 'One surface temperature sensor per pack', 'Load-board temperatures during discharge', 'Regular, recommissioned and second-life subsets'],
    lacks: ['Measured capacity', 'State of health or remaining life', 'Per-cell voltage or temperature', 'Validated second-life suitability labels'],
  },
  {
    source: 'nasa' as const,
    name: 'NASA Ames PCoE cells',
    figures: [
      [String(DOCUMENTED.nasa.cells), 'cells (B0005, B0006, B0007, B0018)'],
      [fmt.int(DOCUMENTED.nasa.capacityObservations), 'measured discharge capacities'],
      ['2.0 Ah', 'rated capacity'],
    ],
    has: ['Cell voltage, current and temperature', 'Measured capacity at every discharge', 'One protocol, 24 °C ambient'],
    lacks: ['Field operating conditions', 'Other chemistries or form factors', 'Safety or reuse outcomes'],
  },
]

export function Transparency() {
  return (
    <section id="data" className="border-t border-white/6 py-28" aria-labelledby="data-title">
      <div className="mx-auto max-w-[1280px] px-6">
        <h2 id="data-title" className="max-w-[760px] font-display text-[36px] font-medium leading-[1.1] tracking-[-0.035em] text-balance sm:text-[44px]">
          What the data can and cannot tell you.
        </h2>
        <div className="mt-14 grid gap-4 lg:grid-cols-2">
          {DATASETS.map((d) => (
            <article key={d.name} className="surface flex flex-col p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-[19px] font-medium tracking-[-0.015em]">{d.name}</h3>
                <SourceTag source={d.source} />
              </div>
              <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-white/6 py-5">
                {d.figures.map(([value, label]) => (
                  <div key={label}>
                    <dd className="font-display text-[22px] font-medium tracking-[-0.03em] tabular">{value}</dd>
                    <dt className="mt-1 text-[12.5px] leading-4 text-fg-muted">{label}</dt>
                  </div>
                ))}
              </dl>
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-[12.5px] text-fg-muted">Contains</p>
                  <ul className="mt-2 space-y-2">
                    {d.has.map((item) => (
                      <li key={item} className="flex gap-2 text-[14px] leading-5 text-fg">
                        <Check className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden /> {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[12.5px] text-fg-muted">Does not contain</p>
                  <ul className="mt-2 space-y-2">
                    {d.lacks.map((item) => (
                      <li key={item} className="flex gap-2 text-[14px] leading-5 text-fg-muted">
                        <Minus className="mt-0.5 size-4 shrink-0 text-fg-faint" aria-hidden /> {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
