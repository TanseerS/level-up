import { Suspense, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ContactShadows, OrbitControls, Sparkles, useProgress } from '@react-three/drei'
import { Burst, type BurstEvent } from './Burst'
import { Hero } from './Hero'
import type { HeroModel } from './models'
import type { HeroGrowth } from '@shared/game/engine'
import type { GearId } from '@shared/game/gear'

function Platform() {
  return (
    <group>
      {/* Stone dais */}
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.1, 1.25, 0.16, 48]} />
        <meshStandardMaterial color="#4a4752" roughness={0.9} />
      </mesh>
      {/* Glowing rune ring */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 0.95, 64]} />
        <meshBasicMaterial color="#e0b04f" transparent opacity={0.6} />
      </mesh>
      {/* Ground */}
      <mesh position={[0, -0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[12, 64]} />
        <meshStandardMaterial color="#1a1b22" roughness={1} />
      </mesh>
    </group>
  )
}

/** Soft studio reflections so metal gear reads as metal (no external HDR download). */
function StudioEnvironment() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.45
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/** DOM overlay (outside the canvas) shown while the hero model downloads. */
function LoadingOverlay() {
  const { active, progress } = useProgress()
  if (!active) return null
  return <div className="stage-loading">Summoning hero… {Math.round(progress)}%</div>
}

type StageProps = {
  model: HeroModel
  growth: HeroGrowth
  gear: readonly GearId[]
  /** Latest celebration; `big` adds the victory pose and light pillar. */
  celebration: BurstEvent | null
}

export function Stage({ model, growth, gear, celebration }: StageProps) {
  return (
    <>
      <LoadingOverlay />
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 1.0, 3.6], fov: 35 }} gl={{ antialias: true }}>
        <color attach="background" args={['#0e0f14']} />
        <fog attach="fog" args={['#0e0f14', 6, 14]} />

        <StudioEnvironment />
        <hemisphereLight args={['#b9c4ff', '#2a2230', 0.6]} />
        <directionalLight
          position={[2, 4, 3]}
          intensity={2.2}
          color="#ffe2b0"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-3, 2, -2]} intensity={1.4} color="#7c5cff" />
        <pointLight position={[0, 0.3, 1]} intensity={0.6} color="#e0b04f" distance={3} />

        <Suspense fallback={null}>
          <Hero key={model.id} model={model} growth={growth} gear={gear} cheer={celebration?.big ? celebration.id : 0} />
        </Suspense>

        <Burst event={celebration} />
        <Platform />
        <ContactShadows position={[0, 0.001, 0]} opacity={0.6} scale={3} blur={2.5} far={2} />
        <Sparkles count={40} scale={[4, 3, 4]} position={[0, 1.4, 0]} size={2} speed={0.3} color="#e0b04f" />

        <OrbitControls
          target={[0, 0.7, 0]}
          enablePan={false}
          minDistance={1.8}
          maxDistance={5}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 2.05}
        />
      </Canvas>
    </>
  )
}
