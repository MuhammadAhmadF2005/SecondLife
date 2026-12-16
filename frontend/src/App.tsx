import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { AppShell } from '@/components/layout/AppShell'
import { SettingsProvider, useSettings } from '@/lib/settings'
import { ApiStatusProvider } from '@/lib/apiStatus'

// Lazy routes keep large chart and 3D dependencies out of the initial landing
// page bundle and preserve a single FastAPI-served SPA entry point.
const Landing = lazy(() => import('@/pages/landing/LandingPage'))
const Overview = lazy(() => import('@/pages/app/OverviewPage'))
const Explorer = lazy(() => import('@/pages/app/ExplorerPage'))
const Analytics = lazy(() => import('@/pages/app/AnalyticsPage'))
const Degradation = lazy(() => import('@/pages/app/DegradationPage'))
const Insights = lazy(() => import('@/pages/app/InsightsPage'))
const Compare = lazy(() => import('@/pages/app/ComparePage'))
const Datasets = lazy(() => import('@/pages/app/DatasetsPage'))
const Models = lazy(() => import('@/pages/app/ModelsPage'))
const Pipeline = lazy(() => import('@/pages/app/PipelinePage'))
const SettingsPage = lazy(() => import('@/pages/app/SettingsPage'))
const NotFound = lazy(() => import('@/pages/NotFoundPage'))

function Motion({ children }: { children: ReactNode }) {
  const { settings } = useSettings()
  return <MotionConfig reducedMotion={settings.motion === 'reduced' ? 'always' : 'user'}>{children}</MotionConfig>
}

export function App() {
  return (
    <SettingsProvider>
      <Motion>
        <ApiStatusProvider>
          <BrowserRouter>
            <Suspense fallback={<div className="min-h-dvh bg-ink-950" />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/app" element={<AppShell />}>
                  <Route index element={<Overview />} />
                  <Route path="explorer" element={<Explorer />} />
                  <Route path="analytics" element={<Analytics />} />
                  <Route path="degradation" element={<Degradation />} />
                  <Route path="insights" element={<Insights />} />
                  <Route path="compare" element={<Compare />} />
                  <Route path="datasets" element={<Datasets />} />
                  <Route path="models" element={<Models />} />
                  <Route path="pipeline" element={<Pipeline />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ApiStatusProvider>
      </Motion>
    </SettingsProvider>
  )
}
