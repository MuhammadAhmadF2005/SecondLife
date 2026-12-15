import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, PresentationControls, Sparkles, Float } from '@react-three/drei'
import type { Group } from 'three'
import { BatteryCell } from '@/components/three/BatteryCell'
import { StudioLights } from '@/components/three/StudioLights'
import { FloorGrid } from '@/components/three/FloorGrid'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

/** Camera drifts gently with the pointer for depth; disabled for reduced motion. */
function PointerParallax({ enabled }: { enabled: boolean }) {
  useFrame((state) => {
    if (!enabled) return
    const { camera, pointer } = state
    camera.position.x += (pointer.x * 0.7 - camera.position.x) * 0.04
    camera.position.y += (0.5 + pointer.y * 0.35 - camera.position.y) * 0.04
    camera.lookAt(0, 0.1, 0)
  })
  return null
}

export function HeroScene({ level = 0.82 }: { level?: number }) {
  const reduced = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  const tilt = useRef<Group>(null)

  return (
    <>
      <StudioLights />
      <PointerParallax enabled={!reduced} />
      <PresentationControls
        global={false}
        cursor
        snap
        speed={1.4}
        rotation={[0, 0.25, 0]}
        polar={[-0.25, 0.25]}
        azimuth={[-Infinity, Infinity]}
      >
        <Float enabled={!reduced} speed={1.1} rotationIntensity={0.12} floatIntensity={0.35}>
          <group ref={tilt} rotation={[0.08, 0, -0.16]} position={[0, 0.15, 0]}>
            <BatteryCell
              level={level}
              highlighted={hovered}
              animate={!reduced}
              onPointerOver={() => {
                setHovered(true)
                document.body.style.cursor = 'grab'
              }}
              onPointerOut={() => {
                setHovered(false)
                document.body.style.cursor = ''
              }}
            />
          </group>
        </Float>
      </PresentationControls>
      {!reduced && (
        <>
          <Sparkles count={70} scale={[5, 6, 5]} size={2.2} speed={0.35} opacity={0.55} color="#00D5E8" noise={0.6} />
          <Sparkles count={24} scale={[4, 5, 4]} size={3} speed={0.25} opacity={0.45} color="#B8F36A" />
        </>
      )}
      <FloorGrid y={-2.35} size={18} divisions={36} opacity={0.22} />
      <ContactShadows position={[0, -2.33, 0]} opacity={0.65} scale={9} blur={2.6} far={4} color="#000000" />
    </>
  )
}

export default HeroScene
