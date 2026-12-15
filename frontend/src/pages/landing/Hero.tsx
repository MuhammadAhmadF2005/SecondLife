import { lazy, Suspense } from 'react'
import { motion } from 'motion/react'
import { ArrowDown } from 'lucide-react'
import { ButtonLink, buttonClass } from '@/components/ui/Button'
import { SourceTag } from '@/components/ui/SourceTag'
import { DOCUMENTED } from '@/lib/facts'
import { fmt } from '@/lib/format'

const HeroCanvas = lazy(() => import('./HeroCanvas'))

const ease = [0.25, 1, 0.5, 1] as const

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      {/* Restrained backdrop: one cool glow behind the cell, a faint grid, and a vignette. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute right-[-10%] top-[8%] h-[720px] w-[720px] rounded-full bg-[radial-gradient(closest-side,#00d5e822,transparent)]" />
        <div className="grid-backdrop absolute inset-0 [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_70%)]" />
      </div>

      <div className="mx-auto grid min-h-[100svh] max-w-[1280px] grid-cols-1 items-center gap-6 px-6 pb-32 pt-24 lg:grid-cols-[1.05fr_1fr] lg:pb-28">
        <div className="relative z-10 max-w-[640px]">
          <motion.h1
            id="hero-title"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
            className="font-display text-[44px] font-medium leading-[1.02] tracking-[-0.045em] text-balance text-fg sm:text-[60px] lg:text-[76px]"
          >
            Understand the life behind every battery.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease }}
            className="mt-6 max-w-[520px] text-[17px] leading-7 text-fg-muted"
          >
            An intelligent platform for exploring battery behaviour, analysing degradation patterns and investigating battery
            lifecycle data.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.28, ease }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <ButtonLink to="/app" variant="primary" size="lg">
              Explore the Platform
            </ButtonLink>
            <a href="#technology" className={buttonClass('ghost', 'lg')}>
              Discover the Technology
              <ArrowDown className="size-4" aria-hidden />
            </a>
          </motion.div>
        </div>

        <div className="relative -mx-6 h-[460px] sm:h-[560px] lg:mx-0 lg:h-[min(640px,calc(100svh-180px))]">
          <Suspense fallback={null}>
            <HeroCanvas level={0.82} />
          </Suspense>
          <p className="pointer-events-none absolute bottom-6 right-4 text-[11.5px] text-fg-faint lg:bottom-10">
            Illustrative cell. Drag to rotate.
          </p>
        </div>
      </div>

      {/* Facts strip: the two datasets, labelled and never combined. */}
      <div className="absolute inset-x-0 bottom-0 border-t border-white/6 bg-ink-950/70 backdrop-blur-sm">
        <dl className="mx-auto grid max-w-[1280px] grid-cols-1 divide-white/6 px-6 sm:grid-cols-2 sm:divide-x">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 sm:pr-6">
            <SourceTag source="local" />
            <Fact value={fmt.int(DOCUMENTED.local.packs)} label="battery packs" />
            <Fact value={fmt.int(DOCUMENTED.local.rawRows)} label="telemetry rows" />
            <Fact value={fmt.int(DOCUMENTED.local.episodes)} label="episodes" />
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 sm:pl-6">
            <SourceTag source="nasa" />
            <Fact value={String(DOCUMENTED.nasa.cells)} label="cells" />
            <Fact value={fmt.int(DOCUMENTED.nasa.capacityObservations)} label="measured capacities" />
          </div>
        </dl>
      </div>
    </section>
  )
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dd className="font-mono text-[14px] text-fg tabular">{value}</dd>
      <dt className="text-[12.5px] text-fg-muted">{label}</dt>
    </div>
  )
}
