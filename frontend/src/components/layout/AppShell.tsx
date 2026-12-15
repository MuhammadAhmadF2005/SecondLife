import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Menu, X } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { ApiStatusPill } from './ApiStatusPill'
import { ALL_NAV_ITEMS } from './nav'
import { API_BASE_URL } from '@/lib/api/client'
import { Skeleton } from '@/components/ui/Skeleton'

function PageFallback() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Loading page">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-96" />
    </div>
  )
}

export function AppShell() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const current = [...ALL_NAV_ITEMS].sort((a, b) => b.to.length - a.to.length).find((item) => location.pathname.startsWith(item.to))

  useEffect(() => {
    document.title = current ? `${current.label} · SecondLifeIQ` : 'SecondLifeIQ'
  }, [current])

  return (
    <div className="flex min-h-dvh bg-ink-950">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-md focus:bg-ink-700 focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-white/6 bg-ink-900/60 lg:block">
        <Sidebar />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-64 border-r border-white/8 bg-ink-900 lg:hidden"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            >
              <button className="absolute right-3 top-4 rounded-md p-1 text-fg-muted hover:text-fg" onClick={() => setOpen(false)} aria-label="Close navigation">
                <X className="size-4" />
              </button>
              <Sidebar onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/6 bg-ink-950/80 px-4 backdrop-blur-md md:px-6">
          <button className="rounded-md p-1.5 text-fg-muted hover:text-fg lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Menu className="size-4.5" />
          </button>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h1 className="truncate font-display text-[15px] font-semibold tracking-[-0.01em]">{current?.label ?? 'SecondLifeIQ'}</h1>
            <p className="hidden truncate text-[13px] text-fg-faint md:block">{current?.description}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ApiStatusPill />
            <a
              href={`${API_BASE_URL}/docs`}
              target="_blank"
              rel="noreferrer"
              className="hidden h-8 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] text-fg-muted transition-colors hover:bg-white/5 hover:text-fg sm:inline-flex"
            >
              <BookOpen className="size-3.5" aria-hidden /> API reference
            </a>
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-6 md:px-6 lg:px-8">
          <Suspense fallback={<PageFallback />}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.25, 1, 0.5, 1] }}
              className="mx-auto max-w-[1440px]"
            >
              <Outlet />
            </motion.div>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
