import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { Vector3 } from 'three'
import Viewport from '@/components/three/Viewport'
import { BatteryCell, CELL } from '@/components/three/BatteryCell'
import { CellIllustration } from '@/components/three/CellIllustration'
import { StudioLights } from '@/components/three/StudioLights'
import { FloorGrid } from '@/components/three/FloorGrid'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

export interface LineupCell {
  id: string
  /** Charge-window fill, 0..1 (measured capacity / rated capacity). */
  level: number
  color: string
  /** Readout under the label, e.g. "1.62 Ah". */
  value: string
  /** The cell's run ended before the shared checkpoint. */
  ended: boolean
  belowEol: boolean
}

const SPACING = 2.5

/** Several NASA cells side by side, each filled to its measured capacity at one checkpoint. */
export default function CellLineup({ cells, active, onHover, onSelect }: { cells: LineupCell[]; active: string | null; onHover: (id: string | null) => void; onSelect: (id: string) => void }) {
  const reduced = useReducedMotion()
  const offset = ((cells.length - 1) * SPACING) / 2
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  return (
    <div className="relative h-full w-full">
    <Viewport
      camera={{ position: [0, 1.5, 14.2], fov: 30 }}
      fallback={
        <div className="flex h-full items-end justify-center gap-6 pb-8">
          {cells.map((c) => (
            <button key={c.id} type="button" onClick={() => onSelect(c.id)} className="flex h-[78%] flex-col items-center gap-2">
              <CellIllustration level={c.level} className="h-full" />
              <span className="font-mono text-[11px]" style={{ color: c.color }}>{c.id}</span>
            </button>
          ))}
        </div>
      }
    >
      <StudioLights intensity={0.95} />
      {cells.map((c, i) => {
        const x = i * SPACING - offset
        const on = active === c.id
        return (
          <group key={c.id} position={[x, 0, 0]} rotation={[0, -0.45, 0]} scale={on ? 1.04 : 1}>
            <BatteryCell
              level={c.level}
              spin={false}
              animate={!reduced}
              highlighted={on}
              onPointerOver={() => onHover(c.id)}
              onPointerOut={() => onHover(null)}
              onClick={() => onSelect(c.id)}
            />
          </group>
        )
      })}
      <LabelProjector anchors={cells.map((_, i) => [i * SPACING - offset, CELL.height / 2 + 1.15, 0])} targets={labelRefs} />
      <FloorGrid y={-2.25} size={16} divisions={32} opacity={0.18} />
      <ContactShadows position={[0, -2.24, 0]} opacity={0.6} scale={12} blur={2.4} far={3} />
      <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={1.15} maxPolarAngle={1.62} minAzimuthAngle={-0.5} maxAzimuthAngle={0.5} />
    </Viewport>
      {/* Labels are page elements placed over the cells by LabelProjector each frame. */}
      {cells.map((c, i) => (
        <div
          key={c.id}
          ref={(el) => { labelRefs.current[i] = el }}
          className="pointer-events-none absolute left-0 top-0 flex w-28 flex-col items-center whitespace-nowrap opacity-0"
        >
          <span className="font-mono text-[13px] font-medium" style={{ color: c.color }}>{c.id}</span>
          <span className="font-mono text-[12px] text-fg">{c.value}</span>
          <span className={`text-[10.5px] ${c.ended ? 'text-fg-faint' : c.belowEol ? 'text-amber' : 'text-transparent'}`}>{c.ended ? 'run ended' : 'below 1.4 Ah'}</span>
        </div>
      ))}
    </div>
  )
}

const tmp = new Vector3()

/** Projects 3D anchor points to screen space and moves the matching DOM labels. */
function LabelProjector({ anchors, targets }: { anchors: number[][]; targets: React.RefObject<(HTMLDivElement | null)[]> }) {
  useFrame(({ camera, size }) => {
    anchors.forEach(([x, y, z], i) => {
      const el = targets.current?.[i]
      if (!el) return
      tmp.set(x, y, z).project(camera)
      const sx = (tmp.x * 0.5 + 0.5) * size.width
      const sy = (-tmp.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`
      el.style.opacity = '1'
    })
  })
  return null
}
