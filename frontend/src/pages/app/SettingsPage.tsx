import { useState } from 'react'
import { Panel } from '@/components/ui/Panel'
import { Segmented } from '@/components/ui/Controls'
import { Button } from '@/components/ui/Button'
import { useSettings, type GraphicsQuality } from '@/lib/settings'
import { useApiStatus } from '@/lib/apiStatus'
import { API_BASE_URL } from '@/lib/api/client'
import { hasWebGL } from '@/components/three/webgl'

export default function SettingsPage() {
  const { settings, update } = useSettings()
  const status = useApiStatus()
  const [cleared, setCleared] = useState(false)
  return (
    <div className="grid max-w-[920px] gap-5">
      <Panel title="3D graphics" description="Lower quality caps the pixel ratio and turns off shadows and antialiasing. Off replaces 3D views with static illustrations.">
        <Segmented<GraphicsQuality>
          size="md"
          label="3D graphics quality"
          value={settings.graphics}
          onChange={(graphics) => update({ graphics })}
          options={[{ value: 'high', label: 'High' }, { value: 'balanced', label: 'Balanced' }, { value: 'off', label: 'Off' }]}
        />
        <p className="mt-3 text-[12.5px] text-fg-faint">WebGL is {hasWebGL() ? 'available' : 'not available'} in this browser.</p>
      </Panel>
      <Panel title="Motion" description="Reduced motion stops auto-rotation, particles and chart animation. The system setting is always respected.">
        <Segmented size="md" label="Motion" value={settings.motion} onChange={(motion) => update({ motion })} options={[{ value: 'system', label: 'Follow system' }, { value: 'reduced', label: 'Always reduce' }]} />
      </Panel>
      <Panel title="API connection" description="The backend URL is set at build time with VITE_API_BASE_URL. Empty means the same origin as this page.">
        <dl className="grid gap-3 text-[13px] sm:grid-cols-[180px_1fr]">
          <dt className="text-fg-muted">Base URL</dt>
          <dd className="font-mono text-[12.5px]">{API_BASE_URL || `${window.location.origin} (same origin)`}</dd>
          <dt className="text-fg-muted">Status</dt>
          <dd className="font-mono text-[12.5px]">{status.state}{status.error ? `: ${status.error.detail}` : ''}</dd>
        </dl>
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="secondary" onClick={status.refresh}>Check connection</Button>
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              window.location.reload()
              setCleared(true)
            }}
          >
            {cleared ? 'Reloading…' : 'Reload data'}
          </Button>
        </div>
      </Panel>
    </div>
  )
}
