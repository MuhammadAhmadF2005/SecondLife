import { ButtonLink } from '@/components/ui/Button'
import { Logo } from '@/components/layout/Logo'

/** Temporary entry page; the full landing page arrives in the next PR. */
export default function LandingPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-ink-950 px-6">
      <div className="max-w-xl text-center">
        <Logo className="justify-center" />
        <h1 className="mt-8 font-display text-4xl font-semibold tracking-[-0.03em]">Understand the life behind every battery.</h1>
        <p className="mt-4 text-fg-muted">The full landing page is in development.</p>
        <ButtonLink to="/app" variant="primary" className="mt-8">Explore the Platform</ButtonLink>
      </div>
    </div>
  )
}
