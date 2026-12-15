import Viewport from '@/components/three/Viewport'
import { CellIllustration } from '@/components/three/CellIllustration'
import { HeroScene } from './HeroScene'

export default function HeroCanvas({ level }: { level: number }) {
  return (
    <Viewport
      camera={{ position: [0, 0.5, 9.5], fov: 32 }}
      fallback={
        <div className="grid h-full place-items-center">
          <CellIllustration level={level} className="h-[70%] max-h-[520px]" />
        </div>
      }
    >
      <HeroScene level={level} />
    </Viewport>
  )
}
