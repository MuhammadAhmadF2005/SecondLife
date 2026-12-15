import { useMemo } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'

/** Fading line grid on the floor plane, drawn as a single line-segments object. */
export function FloorGrid({ size = 16, divisions = 32, y = -2.2, opacity = 0.18 }: { size?: number; divisions?: number; y?: number; opacity?: number }) {
  const geometry = useMemo(() => {
    const positions: number[] = []
    const colors: number[] = []
    const half = size / 2
    const step = size / divisions
    for (let i = 0; i <= divisions; i++) {
      const p = -half + i * step
      for (const [a, b] of [
        [[p, -half], [p, half]],
        [[-half, p], [half, p]],
      ] as const) {
        positions.push(a[0], 0, a[1], b[0], 0, b[1])
        const fadeA = Math.max(0, 1 - Math.hypot(a[0], a[1]) / half)
        const fadeB = Math.max(0, 1 - Math.hypot(b[0], b[1]) / half)
        const fadeMid = Math.max(0, 1 - Math.abs(p) / half)
        colors.push(fadeA * fadeMid, fadeA * fadeMid, fadeA * fadeMid, fadeB * fadeMid, fadeB * fadeMid, fadeB * fadeMid)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new Float32BufferAttribute(colors, 3))
    return g
  }, [size, divisions])

  return (
    <lineSegments geometry={geometry} position={[0, y, 0]}>
      <lineBasicMaterial vertexColors transparent opacity={opacity} color="#7fe9f3" depthWrite={false} />
    </lineSegments>
  )
}
