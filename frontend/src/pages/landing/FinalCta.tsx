import { ButtonLink } from '@/components/ui/Button'
import { Logo } from '@/components/layout/Logo'

export function FinalCta() {
  return (
    <>
      <section className="relative overflow-hidden border-t border-white/6 py-32" aria-labelledby="cta-title">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px] bg-[radial-gradient(ellipse_at_50%_100%,#00d5e81a,transparent_60%)]" />
        <div className="relative mx-auto max-w-[880px] px-6 text-center">
          <h2 id="cta-title" className="font-display text-[40px] font-medium leading-[1.05] tracking-[-0.04em] text-balance sm:text-[56px]">
            Start with the data you can trust.
          </h2>
          <p className="mx-auto mt-5 max-w-[520px] text-[16px] leading-7 text-fg-muted">
            Open the workspace to explore packs, cells and models, with the source of every number in view.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/app" variant="primary" size="lg">Explore the Platform</ButtonLink>
            <ButtonLink to="/app/models" variant="ghost" size="lg">See model performance</ButtonLink>
          </div>
        </div>
      </section>
      <footer className="border-t border-white/6">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-6 py-8 text-[12.5px] text-fg-faint sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p className="max-w-[640px] leading-5">
            A research project. SecondLifeIQ does not certify battery safety or second-life suitability. Model outputs are experimental.
          </p>
        </div>
      </footer>
    </>
  )
}
