import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { NasaCellHistory } from '@/lib/api/types'
import { useNasaHistories, cellColor } from '@/lib/hooks/useNasaHistories'
import { chartColors, baseAxis, baseTooltip, fontMono, tooltipRow } from '@/components/charts/theme'
import { ChartSkeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/States'
import { SourceTag } from '@/components/ui/SourceTag'
import { cn } from '@/lib/cn'
import { fmt } from '@/lib/format'

const EChart = lazy(() => import('@/components/charts/EChart').then((m) => ({ default: m.EChart })))

const CELL_IDS = ['B0005', 'B0006', 'B0007', 'B0018']

/** Checkpoints where measured capacity rose by more than 1% over the previous one. */
function recoveries(history: NasaCellHistory) {
  const out: [number, number][] = []
  history.records.forEach((r, i) => {
    const prev = history.records[i - 1]
    if (prev && r.measured_capacity_ah > prev.measured_capacity_ah * 1.01) out.push([r.cycle_index, r.measured_capacity_ah])
  })
  return out
}

export function DegradationStory() {
  const data = useNasaHistories()
  const [step, setStep] = useState(0)
  const stepRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setStep(Number((entry.target as HTMLElement).dataset.step))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    stepRefs.current.forEach((el) => el && observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const histories = data.data ?? []
  const stats = useMemo(() => {
    const recoveryCount = histories.reduce((n, h) => n + recoveries(h).length, 0)
    const crossed = histories.filter((h) => h.records.some((r) => r.measured_capacity_ah <= (h.end_of_life_capacity_ah ?? 1.4)))
    const firsts = histories.map((h) => h.records[0]?.measured_capacity_ah ?? 0)
    return { recoveryCount, crossed: crossed.length, firstMin: Math.min(...firsts), firstMax: Math.max(...firsts) }
  }, [histories])

  const option = useMemo(() => {
    if (!histories.length) return null
    const eol = histories[0].end_of_life_capacity_ah ?? 1.4
    const series = histories.map((h, i) => ({
      name: h.battery_id,
      type: 'line',
      showSymbol: false,
      smooth: false,
      data: h.records.map((r) => [r.cycle_index, r.measured_capacity_ah]),
      lineStyle: { width: 1.8, color: cellColor(h.battery_id, i), opacity: step === 1 ? 0.35 : 0.95 },
      itemStyle: { color: cellColor(h.battery_id, i) },
      emphasis: { disabled: true },
      ...(i === 0 && step === 2
        ? {
            markLine: {
              symbol: 'none',
              silent: true,
              lineStyle: { color: chartColors.warning, type: 'dashed', width: 1.2 },
              label: { color: chartColors.warning, fontFamily: fontMono, fontSize: 11, formatter: `NASA lab EOL ${eol} Ah`, position: 'insideEndTop' },
              data: [{ yAxis: eol }],
            },
          }
        : {}),
    }))
    const extra =
      step === 1
        ? [{ name: 'Recovery', type: 'scatter', symbolSize: 6, data: histories.flatMap(recoveries), itemStyle: { color: chartColors.predicted }, z: 5 }]
        : step === 2
          ? [
              {
                name: 'First EOL crossing',
                type: 'scatter',
                symbolSize: 9,
                symbol: 'diamond',
                itemStyle: { color: chartColors.warning },
                data: histories
                  .map((h) => h.records.find((r) => r.measured_capacity_ah <= eol))
                  .filter(Boolean)
                  .map((r) => [r!.cycle_index, r!.measured_capacity_ah]),
                z: 5,
              },
            ]
          : []
    return {
      grid: { left: 52, right: 18, top: 24, bottom: 44 },
      tooltip: {
        ...baseTooltip,
        trigger: 'axis',
        formatter: (ps: { seriesName: string; seriesType: string; value: [number, number]; color: string }[]) =>
          `<div style="color:#8B9AA3;margin-bottom:4px">Checkpoint <span style="font-family:${fontMono};color:#F2F5F6">${ps[0]?.value[0]}</span></div>` +
          ps.filter((p) => p.seriesType === 'line').map((p) => tooltipRow(p.color, p.seriesName, fmt.ah(p.value[1]))).join(''),
      },
      xAxis: { ...baseAxis('Discharge checkpoint'), type: 'value', min: 0, splitLine: { show: false } },
      yAxis: { ...baseAxis('Measured capacity (Ah)'), type: 'value', min: 1.1, max: 2.1, nameGap: 40 },
      series: [...series, ...extra],
    }
  }, [histories, step])

  const steps = [
    {
      title: 'Four cells, one protocol.',
      body: histories.length
        ? `The NASA cells were cycled at 24 °C under the same load. Their first measured capacities ranged from ${fmt.ah(stats.firstMin)} to ${fmt.ah(stats.firstMax)} against a 2 Ah rating.`
        : 'The NASA cells were cycled at 24 °C under the same load.',
    },
    {
      title: 'Capacity does not fall in a straight line.',
      body: histories.length
        ? `${stats.recoveryCount} times, a cell measured more than 1% higher than at its previous discharge, typically after a rest. Forecasts have to cope with these jumps.`
        : 'Cells sometimes measured higher than at their previous discharge, typically after a rest.',
    },
    {
      title: 'The lab draws a line at 1.4 Ah.',
      body: histories.length
        ? `${stats.crossed} of ${histories.length} cells crossed NASA's experimental end-of-life cutoff. It marks the end of the experiment, not whether a battery is safe or reusable.`
        : "NASA's experimental end-of-life cutoff marks the end of the experiment, not whether a battery is safe or reusable.",
    },
  ]

  return (
    <section id="technology" className="relative border-t border-white/6 py-28" aria-labelledby="story-title">
      <div className="mx-auto max-w-[1280px] px-6">
        <h2 id="story-title" className="max-w-[720px] font-display text-[36px] font-medium leading-[1.1] tracking-[-0.035em] text-balance sm:text-[44px]">
          How a lithium-ion cell loses capacity.
        </h2>
        <div className="mt-14 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="flex flex-col">
            {steps.map((s, i) => (
              <div
                key={s.title}
                ref={(el) => {
                  stepRefs.current[i] = el
                }}
                data-step={i}
                className="flex min-h-[44vh] flex-col justify-center lg:min-h-[62vh]"
              >
                <div className={cn('border-l-2 pl-6 transition-colors duration-500', step === i ? 'border-cyan' : 'border-white/8')}>
                  <p className="font-mono text-[12px] text-fg-faint">{i + 1} of 3</p>
                  <h3 className={cn('mt-2 font-display text-[24px] font-medium tracking-[-0.02em] transition-colors duration-500', step === i ? 'text-fg' : 'text-fg-faint')}>
                    {s.title}
                  </h3>
                  <p className={cn('mt-3 max-w-[440px] text-[15px] leading-7 transition-colors duration-500', step === i ? 'text-fg-muted' : 'text-fg-faint')}>
                    {s.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)] lg:self-start">
            <div className="surface flex h-[420px] flex-col p-5 lg:h-full lg:max-h-[620px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-3">
                  {CELL_IDS.map((id, i) => (
                    <span key={id} className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-fg-muted">
                      <span className="h-0.5 w-3 rounded-full" style={{ background: cellColor(id, i) }} />
                      {id}
                    </span>
                  ))}
                </div>
                <SourceTag source="nasa" detail="measured" />
              </div>
              <div className="mt-3 min-h-0 flex-1">
                {data.status === 'error' ? (
                  <ErrorState error={data.error} onRetry={data.refetch} />
                ) : option ? (
                  <Suspense fallback={<ChartSkeleton />}>
                    <EChart option={option} ariaLabel="Measured capacity versus discharge checkpoint for four NASA cells" />
                  </Suspense>
                ) : (
                  <ChartSkeleton />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
