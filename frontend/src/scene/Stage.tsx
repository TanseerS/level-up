import { Suspense, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ContactShadows, OrbitControls, useProgress } from '@react-three/drei'
import { Burst, type BurstEvent } from './Burst'
import { Hero } from './Hero'
import { World } from './World'
import { PALETTES, type TimeOfDay } from './palettes'
import type { WorldTier } from '@shared/game/world'
import type { HeroModel } from './models'
import type { HeroGrowth } from '@shared/game/engine'
import type { GearId } from '@shared/game/gear'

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
  /** Follows the app theme: light = day, dark = night. */
  time: TimeOfDay
  /** World grows with promotions. */
  tier: WorldTier
}

export function Stage({ model, growth, gear, celebration, time, tier }: StageProps) {
  const p = PALETTES[time]
  return (
    <>
      <LoadingOverlay />
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 1.0, 3.6], fov: 35 }} gl={{ antialias: true }}>
        <color attach="background" args={[p.fog]} />
        <fog attach="fog" args={[p.fog, 7, 22]} />

        <StudioEnvironment />
        <hemisphereLight args={[p.hemiSky, p.hemiGround, p.hemi]} />
        <directionalLight
          position={[2, 4, 3]}
          intensity={p.keyIntensity}
          color={p.key}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-3, 2, -2]} intensity={p.rimIntensity} color={p.rim} />
        <pointLight position={[0, 0.3, 1]} intensity={0.6} color="#e0b04f" distance={3} />

        <Suspense fallback={null}>
          <Hero key={model.id} model={model} growth={growth} gear={gear} cheer={celebration?.big ? celebration.id : 0} />
        </Suspense>

        <Burst event={celebration} />
        <World tier={tier} time={time} />
        <ContactShadows position={[0, 0.001, 0]} opacity={0.6} scale={3} blur={2.5} far={2} />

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
