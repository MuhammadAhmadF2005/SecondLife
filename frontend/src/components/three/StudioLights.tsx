import { Environment, Lightformer } from '@react-three/drei'

/**
 * Procedural studio environment built from light panels, so no HDR file is
 * downloaded. Cool key light, cyan rim from behind, soft fill.
 */
export function StudioLights({ intensity = 1 }: { intensity?: number }) {
  return (
    <>
      <ambientLight intensity={0.12 * intensity} />
      <directionalLight position={[4, 6, 5]} intensity={1.1 * intensity} color="#e9f3f7" castShadow />
      <pointLight position={[-4, 2, -3]} intensity={18 * intensity} color="#00D5E8" distance={14} />
      <pointLight position={[3.5, -1.5, -2.5]} intensity={6 * intensity} color="#B8F36A" distance={10} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#05080a']} />
        <Lightformer form="rect" intensity={2.4} color="#dfeef4" position={[0, 4, 4]} scale={[8, 1.2, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#00D5E8" position={[-5, 1, -2]} rotation-y={Math.PI / 2} scale={[6, 0.4, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#ffffff" position={[5, 0, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="ring" intensity={0.8} color="#B8F36A" position={[2, -3, -4]} scale={2} />
      </Environment>
    </>
  )
}
