import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm'
import * as THREE from 'three'
import type { HeroGrowth } from '@shared/game/engine'
import type { GearId } from '@shared/game/gear'
import { buildGearRig } from './gear'
import { createGrowthRig } from './growthRig'
import type { HeroModel } from './models'

function hiderFor(model: HeroModel) {
  const nodes = new Set(model.hideNodes ?? [])
  const prefixes = model.hideMaterialPrefixes ?? []
  return (obj: THREE.Object3D): boolean => {
    if (nodes.has(obj.name)) return true
    if (prefixes.length && obj instanceof THREE.Mesh) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
      return materials.some((m) => prefixes.some((p) => m.name.startsWith(p)))
    }
    return false
  }
}

type Rot = { x: number; y: number; z: number }
/** Bone rotations in VRM 1.0 normalized space (model facing +Z). */
type Pose = Map<VRMHumanBoneName, Rot>

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Idle pose: posture 0 = weak squire (arms hanging, shoulders slumped, head low),
 * posture 1 = proud hero (upright, chest out, feet planted wider).
 */
function idlePose(t: number, posture: number): Pose {
  const breath = Math.sin(t * 1.6)
  const sway = Math.sin(t * 0.7)
  const slouch = 1 - posture
  const armDown = 1.25 - posture * 0.1
  return new Map<VRMHumanBoneName, Rot>([
    ['leftUpperArm', { x: 0.05 * slouch, y: 0, z: -armDown + breath * 0.02 }],
    ['rightUpperArm', { x: 0.05 * slouch, y: 0, z: armDown - breath * 0.02 }],
    ['leftLowerArm', { x: 0, y: 0.15, z: 0 }],
    ['rightLowerArm', { x: 0, y: -0.15, z: 0 }],
    ['spine', { x: 0.12 * slouch - 0.03 * posture, y: 0, z: 0 }],
    ['chest', { x: 0.06 * slouch + breath * 0.015, y: 0, z: 0 }],
    ['neck', { x: 0.1 * slouch, y: 0, z: 0 }],
    ['head', { x: 0.08 * slouch + breath * 0.01, y: sway * 0.08, z: 0 }],
    ['leftShoulder', { x: 0, y: 0, z: -0.08 * slouch }],
    ['rightShoulder', { x: 0, y: 0, z: 0.08 * slouch }],
    ['leftUpperLeg', { x: 0, y: 0, z: 0.07 * posture }],
    ['rightUpperLeg', { x: 0, y: 0, z: -0.07 * posture }],
    ['leftFoot', { x: 0, y: 0, z: -0.07 * posture }],
    ['rightFoot', { x: 0, y: 0, z: 0.07 * posture }],
    ['hips', { x: 0, y: sway * 0.04, z: 0 }],
  ])
}

/** Victory pose: both arms raised in a V, chest up. */
const CHEER_POSE: [VRMHumanBoneName, Partial<Rot>][] = [
  ['leftUpperArm', { x: 0, z: 0.95 }],
  ['rightUpperArm', { x: 0, z: -0.95 }],
  ['leftLowerArm', { z: 0.35 }],
  ['rightLowerArm', { z: -0.35 }],
  ['spine', { x: -0.08 }],
  ['chest', { x: -0.06 }],
  ['neck', { x: -0.05 }],
  ['head', { x: -0.12 }],
]

function blendCheer(pose: Pose, c: number) {
  if (c <= 0) return
  for (const [name, target] of CHEER_POSE) {
    const r = pose.get(name) ?? { x: 0, y: 0, z: 0 }
    for (const axis of ['x', 'y', 'z'] as const) {
      const v = target[axis]
      if (v !== undefined) r[axis] = lerp(r[axis], v, c)
    }
    pose.set(name, r)
  }
}

/**
 * Write a pose to the normalized bones. VRM 0.x rigs are authored facing -Z, so after
 * rotateVRM0 their normalized X/Z rotations are mirrored relative to VRM 1.0.
 */
function writePose(vrm: VRM, pose: Pose, mirrored: boolean) {
  const sign = mirrored ? -1 : 1
  for (const [name, r] of pose) {
    const node = vrm.humanoid.getNormalizedBoneNode(name)
    if (node) node.rotation.set(r.x * sign, r.y, r.z * sign)
  }
}

const CHEER_SECONDS = 2.6

/** 0 → 1 → 0 envelope for the victory pose. */
function cheerAmount(t: number): number {
  if (t < 0 || t > CHEER_SECONDS) return 0
  const up = Math.min(1, t / 0.3)
  const down = Math.min(1, (CHEER_SECONDS - t) / 0.5)
  return Math.min(up, down)
}

type HeroProps = {
  model: HeroModel
  growth: HeroGrowth
  gear: readonly GearId[]
  /** Changes to a new value to trigger the victory pose. */
  cheer: number
}

export function Hero({ model, growth, gear, cheer }: HeroProps) {
  const gltf = useLoader(GLTFLoader, model.file, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser))
  })

  const { vrm, rig, grow, mirrored } = useMemo(() => {
    const v = gltf.userData.vrm as VRM
    // VRM 0.x models face -Z; turn them to face the camera like VRM 1.0.
    const isVrm0 = v.meta?.metaVersion === '0'
    if (isVrm0) VRMUtils.rotateVRM0(v)
    VRMUtils.removeUnnecessaryVertices(v.scene)
    VRMUtils.combineSkeletons(v.scene)
    const shouldHide = hiderFor(model)
    v.scene.traverse((obj) => {
      obj.frustumCulled = false
      if (shouldHide(obj)) obj.visible = false
      if (obj instanceof THREE.Mesh) obj.castShadow = true
    })
    const hips = v.humanoid.getNormalizedBoneNode('hips')
    if (hips) hips.userData.restY = hips.position.y
    // Gear and growth axes are measured while the model is still in its rest pose.
    return { vrm: v, rig: buildGearRig(v), grow: createGrowthRig(v), mirrored: isVrm0 }
  }, [gltf, model])

  useEffect(() => rig.setEquipped(gear), [rig, gear])

  useEffect(() => () => VRMUtils.deepDispose(vrm.scene), [vrm])

  // Displayed growth eases toward the target so changes animate.
  const shown = useRef<HeroGrowth>({ ...growth })
  const nextBlink = useRef(2)
  const cheerStart = useRef<number | null>(-100)

  useEffect(() => {
    if (cheer > 0) cheerStart.current = null // start on next frame
  }, [cheer])
  const blinkStart = useRef(-1)

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const k = 1 - Math.exp(-delta * 1.5)
    const g = shown.current
    g.muscle = lerp(g.muscle, growth.muscle, k)
    g.lean = lerp(g.lean, growth.lean, k)
    g.posture = lerp(g.posture, growth.posture, k)
    const posture = g.posture

    grow(g)
    if (cheerStart.current === null) cheerStart.current = t
    const c = cheerAmount(t - cheerStart.current)
    const pose = idlePose(t, posture)
    blendCheer(pose, c)
    writePose(vrm, pose, mirrored)
    // Little victory hops.
    const hips = vrm.humanoid.getNormalizedBoneNode('hips')
    if (hips) hips.position.y = hips.userData.restY + Math.abs(Math.sin(t * 7)) * 0.05 * c

    // Random blinking.
    const em = vrm.expressionManager
    if (em) {
      if (blinkStart.current < 0 && t > nextBlink.current) blinkStart.current = t
      if (blinkStart.current >= 0) {
        const p = (t - blinkStart.current) / 0.15
        em.setValue('blink', p < 1 ? Math.sin(p * Math.PI) : 0)
        if (p >= 1) {
          blinkStart.current = -1
          nextBlink.current = t + 2 + Math.random() * 3
        }
      }
      em.setValue('sad', 0.25 * (1 - posture) * (1 - c))
      em.setValue('happy', c)
    }

    rig.update(t)
    vrm.update(delta)
  })

  return <primitive object={vrm.scene} />
}
