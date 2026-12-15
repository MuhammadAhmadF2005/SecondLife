import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode } from 'react'
import { CameraControls, ContactShadows, Edges, Html, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Color, Vector3, type MeshStandardMaterial } from 'three'
import { BatteryCell, CELL } from '@/components/three/BatteryCell'
import { StudioLights } from '@/components/three/StudioLights'
import { FloorGrid } from '@/components/three/FloorGrid'
import type { ComponentId, ComponentInfo } from './components'

export interface ExplorerHandle {
  reset: () => void
  zoom: (direction: 1 | -1) => void
}

interface SceneProps {
  mode: 'local' | 'nasa'
  components: ComponentInfo[]
  selected: ComponentId | null
  hovered: ComponentId | null
  onSelect: (id: ComponentId | null) => void
  onHover: (id: ComponentId | null) => void
  level: number
  showLabels: boolean
  reducedMotion: boolean
}

const MEASURED = new Color('#00D5E8')
const ILLUSTRATIVE = new Color('#8B9AA3')
const SELECTED = new Color('#B8F36A')

/** Material whose emissive glow follows hover/selection state smoothly. */
function GlowMaterial({ base, state, measured, opacity = 1, metalness = 0.6, roughness = 0.35 }: { base: string; state: 'idle' | 'hover' | 'selected'; measured: boolean; opacity?: number; metalness?: number; roughness?: number }) {
  const ref = useRef<MeshStandardMaterial>(null)
  const target = state === 'selected' ? 0.9 : state === 'hover' ? 0.55 : 0
  useFrame((_, dt) => {
    const m = ref.current
    if (!m) return
    m.emissiveIntensity += (target - m.emissiveIntensity) * Math.min(1, dt * 10)
    m.emissive.copy(state === 'selected' ? SELECTED : measured ? MEASURED : ILLUSTRATIVE)
  })
  return <meshStandardMaterial ref={ref} color={base} metalness={metalness} roughness={roughness} transparent={opacity < 1} opacity={opacity} emissiveIntensity={0} toneMapped />
}

interface PartProps {
  id: ComponentId
  info?: ComponentInfo
  state: 'idle' | 'hover' | 'selected'
  labelPosition: [number, number, number]
  showLabel: boolean
  onSelect: SceneProps['onSelect']
  onHover: SceneProps['onHover']
  children: (state: 'idle' | 'hover' | 'selected') => ReactNode
}

function Part({ id, info, state, labelPosition, showLabel, onSelect, onHover, children }: PartProps) {
  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover(id)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        onHover(null)
        document.body.style.cursor = ''
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(state === 'selected' ? null : id)
      }}
    >
      {children(state)}
      {info && (showLabel || state !== 'idle') && (
        <Html position={labelPosition} center distanceFactor={6} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium shadow-lg backdrop-blur-md transition-colors ${
              state === 'selected' ? 'border-lime/50 bg-ink-950/90 text-lime' : 'border-white/12 bg-ink-950/80 text-fg'
            }`}
          >
            <span className={`size-1.5 rounded-full ${info.measured ? 'bg-cyan' : 'bg-fg-faint'}`} />
            {info.label}
            <span className="text-fg-faint">{info.measured ? 'measured' : 'illustrative'}</span>
          </div>
        </Html>
      )}
    </group>
  )
}

/** Conceptual pack: illustrative cells and enclosure, with the instrumented points marked. */
function PackModel(props: SceneProps) {
  const { components, selected, hovered, onSelect, onHover, showLabels } = props
  const info = (id: ComponentId) => components.find((c) => c.id === id)
  const st = (id: ComponentId): 'idle' | 'hover' | 'selected' => (selected === id ? 'selected' : hovered === id ? 'hover' : 'idle')
  const cells = useMemo(() => {
    const out: [number, number, number][] = []
    for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) out.push([-1.35 + col * 0.9, 0, -0.45 + row * 0.9])
    return out
  }, [])
  const common = { onSelect, onHover, showLabel: showLabels }

  return (
    <group position={[0, -0.2, 0]}>
      <Part id="pack-enclosure" info={info('pack-enclosure')} state={st('pack-enclosure')} labelPosition={[-2.1, 1.05, 1.2]} {...common}>
        {(s) => (
          <RoundedBox args={[4.1, 1.7, 2.2]} radius={0.12} smoothness={4}>
            <meshPhysicalMaterial color="#1b252c" transparent opacity={s === 'idle' ? 0.14 : 0.24} roughness={0.15} metalness={0.2} depthWrite={false} />
            <Edges color={s === 'selected' ? '#B8F36A' : s === 'hover' ? '#8B9AA3' : '#3a4850'} threshold={20} />
          </RoundedBox>
        )}
      </Part>

      <Part id="pack-cells" info={info('pack-cells')} state={st('pack-cells')} labelPosition={[0.9, 0.95, 0.9]} {...common}>
        {(s) => (
          <group>
            {cells.map((p, i) => (
              <group key={i} position={p}>
                <mesh>
                  <cylinderGeometry args={[0.36, 0.36, 1.3, 40]} />
                  <GlowMaterial base="#22303a" state={s} measured={false} metalness={0.3} roughness={0.4} />
                </mesh>
                <mesh position={[0, 0.66, 0]}>
                  <cylinderGeometry args={[0.2, 0.22, 0.04, 24]} />
                  <meshStandardMaterial color="#b8c3c9" metalness={1} roughness={0.25} />
                </mesh>
              </group>
            ))}
            {/* Busbars */}
            {[-0.45, 0.45].map((z) => (
              <mesh key={z} position={[0, 0.7, z]}>
                <boxGeometry args={[3.1, 0.03, 0.16]} />
                <meshStandardMaterial color="#9aa7af" metalness={1} roughness={0.3} />
              </mesh>
            ))}
          </group>
        )}
      </Part>

      <Part id="pack-sensor" info={info('pack-sensor')} state={st('pack-sensor')} labelPosition={[-1.35, 0.3, 1.25]} {...common}>
        {(s) => (
          <group position={[-1.35, 0, 0.45]}>
            <mesh position={[0, 0.05, 0.37]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.04, 24]} />
              <GlowMaterial base="#F5AD48" state={s} measured metalness={0.4} />
            </mesh>
            <mesh position={[0, 0.05, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.75, 8]} />
              <meshStandardMaterial color="#5d6b73" />
            </mesh>
            <PulseRing position={[0, 0.05, 0.4]} active={s !== 'idle'} />
          </group>
        )}
      </Part>

      <Part id="pack-terminals" info={info('pack-terminals')} state={st('pack-terminals')} labelPosition={[1.6, 1.55, 0]} {...common}>
        {(s) => (
          <group>
            {[-0.35, 0.35].map((z, i) => (
              <mesh key={z} position={[1.65, 0.98, z]}>
                <cylinderGeometry args={[0.09, 0.09, 0.3, 24]} />
                <GlowMaterial base={i === 0 ? '#c7d1d6' : '#2f3c44'} state={s} measured metalness={1} roughness={0.2} />
              </mesh>
            ))}
            {/* Leads to the load board */}
            {[-0.35, 0.35].map((z) => (
              <mesh key={`lead-${z}`} position={[2.3, 1.1, z]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
                <meshStandardMaterial color={s === 'idle' ? '#3a4850' : '#00D5E8'} emissive="#00D5E8" emissiveIntensity={s === 'idle' ? 0 : 0.6} />
              </mesh>
            ))}
          </group>
        )}
      </Part>

      <Part id="pack-loadboard" info={info('pack-loadboard')} state={st('pack-loadboard')} labelPosition={[3.05, 0.5, 0]} {...common}>
        {(s) => (
          <group position={[3.0, 0.15, 0]}>
            <RoundedBox args={[0.08, 1.5, 1.6]} radius={0.02}>
              <GlowMaterial base="#13261f" state={s} measured metalness={0.2} roughness={0.6} />
            </RoundedBox>
            {[
              [0.08, 0.35, -0.35, 0.3, 0.22],
              [0.08, 0.35, 0.35, 0.22, 0.3],
              [0.08, -0.3, 0, 0.5, 0.2],
            ].map(([x, y, z, h, d], i) => (
              <mesh key={i} position={[x, y, z]}>
                <boxGeometry args={[0.1, h, d]} />
                <meshStandardMaterial color="#0b0f12" metalness={0.3} roughness={0.5} />
              </mesh>
            ))}
          </group>
        )}
      </Part>
    </group>
  )
}

function PulseRing({ position, active }: { position: [number, number, number]; active: boolean }) {
  const ref = useRef<import('three').Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = (clock.elapsedTime * 0.9) % 1
    ref.current.scale.setScalar(1 + t * 2.5)
    ;(ref.current.material as MeshStandardMaterial).opacity = active ? (1 - t) * 0.7 : 0
  })
  return (
    <mesh ref={ref} position={position}>
      <ringGeometry args={[0.1, 0.12, 32]} />
      <meshBasicMaterial color="#F5AD48" transparent opacity={0} toneMapped={false} />
    </mesh>
  )
}

/** A single NASA cell inside a test chamber outline. */
function CellModel(props: SceneProps) {
  const { components, selected, hovered, onSelect, onHover, showLabels, level, reducedMotion } = props
  const info = (id: ComponentId) => components.find((c) => c.id === id)
  const st = (id: ComponentId): 'idle' | 'hover' | 'selected' => (selected === id ? 'selected' : hovered === id ? 'hover' : 'idle')
  const common = { onSelect, onHover, showLabel: showLabels }
  const h = CELL.height / 2
  return (
    <group>
      <Part id="cell-body" info={info('cell-body')} state={st('cell-body')} labelPosition={[-1.2, 0.4, 0]} {...common}>
        {(s) => <BatteryCell level={level} spin={false} animate={!reducedMotion} highlighted={s !== 'idle'} />}
      </Part>
      <Part id="cell-terminals" info={info('cell-terminals')} state={st('cell-terminals')} labelPosition={[0, h + 0.65, 0]} {...common}>
        {(s) => (
          <mesh position={[0, h + 0.12, 0]}>
            <cylinderGeometry args={[CELL.radius * 0.95, CELL.radius * 0.95, 0.3, 32]} />
            <meshBasicMaterial color={s === 'selected' ? '#B8F36A' : '#00D5E8'} transparent opacity={s === 'idle' ? 0 : 0.18} depthWrite={false} />
          </mesh>
        )}
      </Part>
      <Part id="cell-thermocouple" info={info('cell-thermocouple')} state={st('cell-thermocouple')} labelPosition={[1.35, -0.2, 0.4]} {...common}>
        {(s) => (
          <group position={[CELL.radius + 0.02, -0.3, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.05, 20]} />
              <GlowMaterial base="#F5AD48" state={s} measured />
            </mesh>
            <mesh position={[0.45, -0.15, 0]} rotation={[0, 0, Math.PI / 2.4]}>
              <cylinderGeometry args={[0.012, 0.012, 0.95, 8]} />
              <meshStandardMaterial color="#5d6b73" />
            </mesh>
          </group>
        )}
      </Part>
      <Part id="cell-chamber" info={info('cell-chamber')} state={st('cell-chamber')} labelPosition={[-1.6, -h + 0.1, 1.3]} {...common}>
        {(s) => (
          <group>
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[3.6, CELL.height + 1.0, 2.6]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              <Edges color={s === 'selected' ? '#B8F36A' : s === 'hover' ? '#00D5E8' : '#2c3940'} />
            </mesh>
          </group>
        )}
      </Part>
    </group>
  )
}

const DEFAULT_VIEW = {
  local: { position: new Vector3(6.6, 4.8, 8.6), target: new Vector3(0.6, -0.1, 0) },
  nasa: { position: new Vector3(5, 2.4, 8.4), target: new Vector3(0, 0, 0) },
}

export const ExplorerScene = forwardRef<ExplorerHandle, SceneProps>(function ExplorerScene(props, ref) {
  const controls = useRef<CameraControls>(null)
  const view = DEFAULT_VIEW[props.mode]

  useImperativeHandle(ref, () => ({
    reset: () => void controls.current?.setLookAt(view.position.x, view.position.y, view.position.z, view.target.x, view.target.y, view.target.z, true),
    zoom: (d) => void controls.current?.dolly(d * 1.2, true),
  }))

  useEffect(() => {
    void controls.current?.setLookAt(view.position.x, view.position.y, view.position.z, view.target.x, view.target.y, view.target.z, !props.reducedMotion)
  }, [props.mode, view, props.reducedMotion])

  return (
    <>
      <StudioLights intensity={1.25} />
      <CameraControls ref={controls} minDistance={3} maxDistance={16} maxPolarAngle={Math.PI * 0.52} smoothTime={props.reducedMotion ? 0 : 0.35} />
      <group onPointerMissed={() => props.onSelect(null)}>
        {props.mode === 'local' ? <PackModel {...props} /> : <CellModel {...props} />}
      </group>
      <FloorGrid y={props.mode === 'local' ? -1.06 : -CELL.height / 2 - 0.05} size={16} divisions={32} opacity={0.18} />
      <ContactShadows position={[0, props.mode === 'local' ? -1.05 : -CELL.height / 2 - 0.04, 0]} opacity={0.55} scale={10} blur={2.4} far={4} />
    </>
  )
})
