import { ContactShadows, OrbitControls } from '@react-three/drei'
import Viewport from '@/components/three/Viewport'
import { CellIllustration } from '@/components/three/CellIllustration'
import { BatteryCell } from '@/components/three/BatteryCell'
import { StudioLights } from '@/components/three/StudioLights'
import { FloorGrid } from '@/components/three/FloorGrid'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

export default function CellStage({ level, autoRotate = true }: { level: number; autoRotate?: boolean }) {
  const reduced = useReducedMotion()
  return (
    <Viewport
      camera={{ position: [3.4, 1.1, 10], fov: 30 }}
      fallback={
        <div className="grid h-full place-items-center">
          <CellIllustration level={level} className="h-[80%]" />
        </div>
      }
    >
      <StudioLights intensity={0.9} />
      <group rotation={[0, -0.5, 0]}>
        <BatteryCell level={level} spin={false} animate={!reduced} highlighted />
      </group>
      <FloorGrid y={-2.25} size={10} divisions={20} opacity={0.2} />
      <ContactShadows position={[0, -2.24, 0]} opacity={0.6} scale={6} blur={2.4} far={3} />
      <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={1.0} maxPolarAngle={1.75} autoRotate={autoRotate && !reduced} autoRotateSpeed={0.6} />
    </Viewport>
  )
}
