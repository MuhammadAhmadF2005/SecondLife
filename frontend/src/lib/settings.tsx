import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type GraphicsQuality = 'high' | 'balanced' | 'off'
export interface Settings {
  graphics: GraphicsQuality
  motion: 'system' | 'reduced'
}

const DEFAULTS: Settings = { graphics: 'high', motion: 'system' }
const KEY = 'secondlifeiq.settings'

const SettingsContext = createContext<{ settings: Settings; update: (patch: Partial<Settings>) => void }>({
  settings: DEFAULTS,
  update: () => {},
})

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }
    } catch {
      return DEFAULTS
    }
  })
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings))
    document.documentElement.dataset.motion = settings.motion
  }, [settings])
  const value = useMemo(() => ({ settings, update: (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })) }), [settings])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export const useSettings = () => useContext(SettingsContext)
