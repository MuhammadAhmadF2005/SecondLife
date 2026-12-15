import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DoubleSide, LatheGeometry, Vector2, type Group, type Mesh, type MeshPhysicalMaterial, type MeshBasicMaterial } from 'three'
import { createSleeveTexture } from './labelTexture'

// 18650 proportions: 18 mm diameter, 65 mm long.
export const CELL = { radius: 0.62, height: 4.4 }

/** Rounded can profile for a lathe, from bottom centre to top centre. */
function canProfile(radius: number, height: number, bevel = 0.09) {
  const pts: Vector2[] = []
  const h = height / 2
  pts.push(new Vector2(0, -h))
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2)
    pts.push(new Vector2(radius - bevel + Math.sin(a) * bevel, -h + bevel - Math.cos(a) * bevel))
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2)
    pts.push(new Vector2(radius - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel))
  }
  pts.push(new Vector2(0, h))
  return pts
}

interface BatteryCellProps {
  /** Fill level of the charge window, 0..1. */
  level?: number
  /** Highlight state, e.g. on hover or selection. */
  highlighted?: boolean
  /** Rotate slowly about the vertical axis. */
  spin?: boolean
  animate?: boolean
  onPointerOver?: () => void
  onPointerOut?: () => void
  onClick?: () => void
}

const CYAN = new Color('#00D5E8')
const LIME = new Color('#B8F36A')
const AMBER = new Color('#F5AD48')

export function BatteryCell({ level = 0.82, highlighted = false, spin = true, animate = true, onPointerOver, onPointerOut, onClick }: BatteryCellProps) {
  const group = useRef<Group>(null)
  const gauge = useRef<Mesh>(null)
  const gaugeMat = useRef<MeshBasicMaterial>(null)
  const capLine = useRef<Mesh>(null)
  const rim = useRef<MeshPhysicalMaterial>(null)
  const pulse = useRef<Mesh>(null)
  const pulseMat = useRef<MeshBasicMaterial>(null)
  const shown = useRef(level)
  const [texture] = useState(() => createSleeveTexture())
  useEffect(() => () => texture.dispose(), [texture])

  const canGeometry = useMemo(() => new LatheGeometry(canProfile(CELL.radius, CELL.height), 96), [])
  useEffect(() => () => canGeometry.dispose(), [canGeometry])

  const windowHeight = CELL.height * 0.78

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    if (group.current && spin && animate) group.current.rotation.y += delta * 0.18
    // Ease the displayed charge level towards the target.
    shown.current += (level - shown.current) * Math.min(1, delta * (animate ? 3 : 60))
    const lv = Math.max(0.02, shown.current)
    if (gauge.current) {
      gauge.current.scale.y = lv
      gauge.current.position.y = -windowHeight / 2 + (windowHeight * lv) / 2
    }
    if (capLine.current) capLine.current.position.y = -windowHeight / 2 + windowHeight * lv
    if (gaugeMat.current) {
      // Colour shifts toward amber as the level approaches the NASA EOL band.
      const c = lv > 0.5 ? CYAN : CYAN.clone().lerp(AMBER, Math.min(1, (0.5 - lv) / 0.2))
      gaugeMat.current.color.copy(c)
      gaugeMat.current.opacity = 0.78 + (highlighted ? 0.18 : 0) + (animate ? Math.sin(t * 2.2) * 0.04 : 0)
    }
    if (rim.current) rim.current.emissiveIntensity += ((highlighted ? 0.9 : 0.35) - rim.current.emissiveIntensity) * Math.min(1, delta * 6)
    if (pulse.current && pulseMat.current) {
      const p = animate ? (t * 0.35) % 1 : 0.5
      pulse.current.position.y = -CELL.height / 2 + p * CELL.height
      pulseMat.current.opacity = Math.sin(p * Math.PI) * (highlighted ? 0.55 : 0.28)
    }
  })

  return (
    <group
      ref={group}
      onPointerOver={(e) => {
        e.stopPropagation()
        onPointerOver?.()
      }}
      onPointerOut={() => onPointerOut?.()}
      onClick={onClick}
    >
      {/* Steel can, visible at the shoulders. */}
      <mesh geometry={canGeometry} castShadow>
        <meshPhysicalMaterial color="#9aa7af" metalness={1} roughness={0.26} anisotropy={0.6} clearcoat={0.4} clearcoatRoughness={0.3} />
      </mesh>

      {/* Printed PVC sleeve; rotated so the printed front faces the camera. */}
      <mesh rotation={[0, -Math.PI / 2, 0]}>
        <cylinderGeometry args={[CELL.radius + 0.012, CELL.radius + 0.012, CELL.height * 0.94, 96, 1, true]} />
        <meshPhysicalMaterial map={texture} roughness={0.34} metalness={0.35} clearcoat={1} clearcoatRoughness={0.14} envMapIntensity={1.6} />
      </mesh>

      {/* Charge window: a recessed strip on the front of the sleeve. */}
      <group rotation={[0, 0.42, 0]}>
        <mesh>
          <cylinderGeometry args={[CELL.radius + 0.016, CELL.radius + 0.016, windowHeight, 32, 1, true, 0, 0.4]} />
          <meshBasicMaterial color="#05080a" transparent opacity={0.85} side={DoubleSide} />
        </mesh>
        <mesh ref={gauge}>
          <cylinderGeometry args={[CELL.radius + 0.02, CELL.radius + 0.02, windowHeight, 32, 1, true, 0.035, 0.33]} />
          <meshBasicMaterial ref={gaugeMat} color={CYAN} transparent opacity={0.85} side={DoubleSide} toneMapped={false} />
        </mesh>
        <mesh ref={capLine}>
          <cylinderGeometry args={[CELL.radius + 0.024, CELL.radius + 0.024, 0.025, 32, 1, true, 0.015, 0.37]} />
          <meshBasicMaterial color={LIME} side={DoubleSide} toneMapped={false} />
        </mesh>
      </group>

      {/* Positive terminal: crimp ring, vent cap and button. */}
      <group position={[0, CELL.height / 2, 0]}>
        <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[CELL.radius * 0.88, 0.045, 16, 96]} />
          <meshPhysicalMaterial ref={rim} color="#c7d1d6" metalness={1} roughness={0.2} emissive={CYAN} emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[CELL.radius * 0.72, CELL.radius * 0.76, 0.06, 64]} />
          <meshPhysicalMaterial color="#aeb9bf" metalness={1} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[CELL.radius * 0.36, CELL.radius * 0.4, 0.12, 48]} />
          <meshPhysicalMaterial color="#dfe6e9" metalness={1} roughness={0.16} clearcoat={1} />
        </mesh>
      </group>

      {/* Negative end ring. */}
      <mesh position={[0, -CELL.height / 2 + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[CELL.radius * 0.8, 0.025, 12, 96]} />
        <meshStandardMaterial color="#00D5E8" emissive="#00D5E8" emissiveIntensity={0.6} toneMapped={false} />
      </mesh>

      {/* Energy pulse travelling along the cell. */}
      <mesh ref={pulse} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[CELL.radius + 0.06, 0.008, 8, 128]} />
        <meshBasicMaterial ref={pulseMat} color={CYAN} transparent opacity={0.3} toneMapped={false} />
      </mesh>
    </group>
  )
}
