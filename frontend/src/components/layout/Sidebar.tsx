import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import { NAV } from './nav'
import { Logo } from './Logo'
import { cn } from '@/lib/cn'
import { Link } from 'react-router-dom'

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Application" className="flex h-full flex-col gap-6 px-3 py-4">
      <Link to="/" className="px-2 py-1" onClick={onNavigate}>
        <Logo />
      </Link>
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto">
        {NAV.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <p className="px-2.5 pb-1.5 text-[11.5px] font-medium text-fg-faint">{group.label}</p>
            {group.items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/app'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] transition-colors duration-150',
                    isActive ? 'text-fg' : 'text-fg-muted hover:bg-white/[0.03] hover:text-fg',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-md border border-white/8 bg-ink-700/80"
                        transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      />
                    )}
                    {isActive && <span className="absolute -left-3 top-1.5 bottom-1.5 w-0.5 rounded-full bg-lime" aria-hidden />}
                    <Icon className={cn('relative size-4', isActive ? 'text-cyan' : 'text-fg-faint group-hover:text-fg-muted')} aria-hidden />
                    <span className="relative">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
      <div className="rounded-[10px] border border-white/6 bg-ink-900/70 p-3 text-[12px] leading-5 text-fg-muted">
        Research software. Outputs are descriptive or experimental and do not certify safety or second-life suitability.
      </div>
    </nav>
  )
}
