import { Environment, Lightformer } from '@react-three/drei'

export default function Pencahayaan({ kunciRef }) {
  return (
    <>
      <Environment frames={1} resolution={256} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={4} position={[-4, 4, 3]} scale={[5, 4, 1]} color="#FFFFFF" />
        <Lightformer form="rect" intensity={1.6} position={[4, 2, 2]} scale={[4, 3, 1]} color="#FFFFFF" />
        <Lightformer form="rect" intensity={2.2} position={[0, 3, -4]} scale={[6, 2, 1]} color="#FFFFFF" />
        <Lightformer form="rect" intensity={1.2} position={[1.2, 0.5, 4]} scale={[0.5, 5, 1]} color="#FFFFFF" />
      </Environment>
      <spotLight
        ref={kunciRef}
        position={[-1.85, 4.4, 2.36]}
        castShadow
        intensity={420}
        angle={0.42}
        penumbra={1}
        distance={16}
        decay={2}
        color="#FFFFFF"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-camera-near={1}
        shadow-camera-far={14}
      />
      <directionalLight position={[3, 1.6, 1.5]} intensity={0.55} color="#FFFFFF" />
      <directionalLight position={[0.5, 2.2, -3]} intensity={1.4} color="#FFFFFF" />
    </>
  )
}
