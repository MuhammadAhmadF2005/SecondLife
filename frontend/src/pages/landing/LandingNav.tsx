import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/layout/Logo'
import { ButtonLink } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

const LINKS = [
  { href: '#demo', label: 'Platform' },
  { href: '#technology', label: 'Technology' },
  { href: '#data', label: 'Data' },
  { href: '#methodology', label: 'Methodology' },
]

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled ? 'border-b border-white/6 bg-ink-950/75 backdrop-blur-md' : 'border-b border-transparent',
      )}
    >
      <nav className="mx-auto flex h-16 max-w-[1280px] items-center gap-8 px-6" aria-label="Main">
        <Link to="/" aria-label="SecondLifeIQ home">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="rounded-md px-3 py-2 text-[13.5px] text-fg-muted transition-colors hover:text-fg">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          <ButtonLink to="/app/datasets" variant="quiet" size="sm" className="hidden md:inline-flex">
            Read the data notes
          </ButtonLink>
          <ButtonLink to="/app" variant="secondary" size="sm">
            Open the app
          </ButtonLink>
        </div>
      </nav>
    </header>
  )
}
