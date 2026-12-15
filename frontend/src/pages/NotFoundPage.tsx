import { ButtonLink } from '@/components/ui/Button'

export default function NotFoundPage() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <p className="font-mono text-sm text-fg-faint">404</p>
        <h1 className="mt-2 font-display text-2xl font-semibold">This page does not exist</h1>
        <p className="mt-2 text-sm text-fg-muted">Check the address, or go back to the overview.</p>
        <ButtonLink to="/app" variant="secondary" className="mt-6">Open the overview</ButtonLink>
      </div>
    </div>
  )
}
