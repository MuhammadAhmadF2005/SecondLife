import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { ACESFilmicToneMapping } from 'three'
import { hasWebGL } from './webgl'
import { useSettings } from '@/lib/settings'
import { cn } from '@/lib/cn'

interface ViewportProps {
  children: ReactNode
  fallback: ReactNode
  camera?: { position: [number, number, number]; fov?: number }
  className?: string
  shadows?: boolean
}

/**
 * Canvas wrapper used by every 3D view. It falls back to a static
 * illustration without WebGL or when 3D is turned off in Settings, caps the
 * pixel ratio by quality level, and pauses rendering while off-screen.
 */
export default function Viewport({ children, fallback, camera = { position: [0, 0.6, 7.5], fov: 35 }, className, shadows }: ViewportProps) {
  const { settings } = useSettings()
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const [lost, setLost] = useState(false)
  const supported = hasWebGL() && settings.graphics !== 'off' && !lost

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '120px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className={cn('relative h-full w-full', className)}>
      {supported ? (
        <Canvas
          frameloop={visible ? 'always' : 'never'}
          dpr={settings.graphics === 'high' ? [1, 2] : [1, 1.25]}
          shadows={shadows && settings.graphics === 'high'}
          camera={{ position: camera.position, fov: camera.fov ?? 35, near: 0.1, far: 100 }}
          gl={{ antialias: settings.graphics === 'high', alpha: true, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', () => setLost(true), { once: true })
          }}
        >
          <Suspense fallback={null}>{children}</Suspense>
        </Canvas>
      ) : (
        fallback
      )}
    </div>
  )
}
