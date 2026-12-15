import { useEffect, useState } from 'react'
import { useSettings } from '@/lib/settings'

/** True when the OS asks for reduced motion or the user chose it in Settings. */
export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const { settings } = useSettings()
  const [system, setSystem] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setSystem(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return system || settings.motion === 'reduced'
}
