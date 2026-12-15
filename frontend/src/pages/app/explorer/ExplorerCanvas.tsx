import { forwardRef, type ComponentProps } from 'react'
import Viewport from '@/components/three/Viewport'
import { CellIllustration } from '@/components/three/CellIllustration'
import { ExplorerScene, type ExplorerHandle } from './ExplorerScene'

type Props = ComponentProps<typeof ExplorerScene>

/** Lazy-loaded wrapper so three.js only downloads when the Explorer opens. */
const ExplorerCanvas = forwardRef<ExplorerHandle, Props>(function ExplorerCanvas(props, ref) {
  return (
    <Viewport
      camera={{ position: [6.6, 4.8, 8.6], fov: 35 }}
      fallback={
        <div className="grid h-full place-items-center p-8 text-center">
          <div>
            <CellIllustration level={props.level} className="mx-auto h-56" />
            <p className="mt-4 text-[13px] text-fg-muted">3D view unavailable. Use the component list to inspect measurements.</p>
          </div>
        </div>
      }
    >
      <ExplorerScene ref={ref} {...props} />
    </Viewport>
  )
})

export default ExplorerCanvas
