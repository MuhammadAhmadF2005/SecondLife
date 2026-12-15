import { DOCUMENTED } from '@/lib/facts'
import { SourceTag } from '@/components/ui/SourceTag'
import { Badge } from '@/components/ui/Badge'

const LANES = [
  {
    source: 'local' as const,
    title: 'Local battery packs',
    steps: ['Audit 26 CSVs', 'Normalise and segment', 'Episode features', 'K-Means, PCA, rules', 'Profile retrieval'],
  },
  {
    source: 'nasa' as const,
    title: 'NASA PCoE cells',
    steps: ['Checksum-pinned download', 'Discharge summaries', 'Leave-one-cell-out validation', 'Capacity, forecast, risk', 'FastAPI inference'],
  },
]

export function Methodology() {
  const c = DOCUMENTED.capacity
  return (
    <section id="methodology" className="border-t border-white/6 py-28" aria-labelledby="method-title">
      <div className="mx-auto max-w-[1280px] px-6">
        <h2 id="method-title" className="max-w-[760px] font-display text-[36px] font-medium leading-[1.1] tracking-[-0.035em] text-balance sm:text-[44px]">
          Two pipelines that never share data.
        </h2>
        <p className="mt-4 max-w-[600px] text-[16px] leading-7 text-fg-muted">
          The local packs have no capacity labels, so they are only used for descriptive analysis. Supervised models are
          trained on the NASA cells alone and validated on a cell they have never seen.
        </p>

        <div className="mt-14 flex flex-col gap-4">
          {LANES.map((lane) => (
            <div key={lane.title} className="surface grid gap-4 p-5 md:grid-cols-[200px_1fr] md:items-center">
              <div className="flex flex-col items-start gap-2">
                <SourceTag source={lane.source} />
                <p className="font-display text-[15px] font-medium">{lane.title}</p>
              </div>
              <ol className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {lane.steps.map((step, i) => (
                  <li key={step} className="relative flex items-center gap-2 rounded-[9px] border border-white/6 bg-ink-900/70 px-3 py-2.5 text-[13px] text-fg">
                    <span className="font-mono text-[11px] text-fg-faint">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-[19px] font-medium">Capacity regression, held-out cell</h3>
              <SourceTag source="nasa" />
            </div>
            <table className="mt-5 w-full text-left text-[14px]">
              <caption className="sr-only">Leave-one-cell-out capacity regression results</caption>
              <thead className="text-[12.5px] text-fg-muted">
                <tr className="border-b border-white/8">
                  <th className="py-2.5 font-normal">Model</th>
                  <th className="py-2.5 text-right font-normal">MAE</th>
                  <th className="py-2.5 text-right font-normal">RMSE</th>
                  <th className="py-2.5 text-right font-normal">R²</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular">
                <tr className="border-b border-white/6">
                  <td className="py-3 font-sans text-fg">Linear regression <Badge tone="lime" className="ml-2">Selected</Badge></td>
                  <td className="py-3 text-right">{c.linear.mae.toFixed(4)} Ah</td>
                  <td className="py-3 text-right">{c.linear.rmse.toFixed(4)} Ah</td>
                  <td className="py-3 text-right">{c.linear.r2.toFixed(4)}</td>
                </tr>
                <tr className="border-b border-white/6 text-fg-muted">
                  <td className="py-3 font-sans">Random forest</td>
                  <td className="py-3 text-right">{c.forest.mae.toFixed(4)} Ah</td>
                  <td className="py-3 text-right">{c.forest.rmse.toFixed(4)} Ah</td>
                  <td className="py-3 text-right">{c.forest.r2.toFixed(4)}</td>
                </tr>
                <tr className="text-fg-muted">
                  <td className="py-3 font-sans">Training-fold mean</td>
                  <td className="py-3 text-right">{c.baseline.mae.toFixed(4)} Ah</td>
                  <td className="py-3 text-right">{c.baseline.rmse.toFixed(4)} Ah</td>
                  <td className="py-3 text-right">{c.baseline.r2.toFixed(4)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <aside className="rounded-[14px] border border-amber/20 bg-amber-dim/40 p-5">
            <p className="font-display text-[15px] font-medium text-amber">Read these numbers narrowly</p>
            <ul className="mt-3 list-disc space-y-2 pl-4 text-[14px] leading-6 text-fg-muted">
              <li>All four cells come from one laboratory protocol at a constant 24 °C ambient temperature.</li>
              <li>A high R² here is not evidence that the model works on field batteries or other chemistries.</li>
              <li>
                The future-capacity-loss classifier had {DOCUMENTED.risk.positives} positive labels in {DOCUMENTED.risk.examples} examples
                (precision {DOCUMENTED.risk.precision}). It is experimental and not for operational decisions.
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  )
}
