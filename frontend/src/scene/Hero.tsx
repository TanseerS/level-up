import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm'
import * as THREE from 'three'
import type { HeroGrowth } from '@shared/game/engine'
import type { GearId } from '@shared/game/gear'
import { buildGearRig } from './gear'

const MODEL_URL = '/models/hero.vrm'

/** Parts of the sample model that don't fit a fantasy squire. */
const HIDDEN_NODE_NAMES = new Set(['robo_arm'])
const HIDDEN_MATERIAL_PREFIXES = ['backpack_', 'anim_logo', 'armgear_', 'robo_', 'glass', 'green_emit']

function shouldHide(obj: THREE.Object3D): boolean {
  if (HIDDEN_NODE_NAMES.has(obj.name)) return true
  if (obj instanceof THREE.Mesh) {
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
    return materials.some((m) => HIDDEN_MATERIAL_PREFIXES.some((p) => m.name.startsWith(p)))
  }
  return false
}

/**
 * Pose for the "weak squire": arms hanging, shoulders slumped, head a bit low.
 * `posture` (0 → weak, 1 → heroic) will be driven by stats in a later step.
 */
function applyIdlePose(vrm: VRM, t: number, posture: number) {
  const h = vrm.humanoid
  const bone = (name: Parameters<typeof h.getNormalizedBoneNode>[0]) => h.getNormalizedBoneNode(name)

  const breath = Math.sin(t * 1.6)
  const sway = Math.sin(t * 0.7)
  const slouch = 1 - posture

  // Arms down from T-pose, slightly forward, gently swinging with breath.
  const armDown = 1.25 - posture * 0.1
  const leftUpper = bone('leftUpperArm')
  const rightUpper = bone('rightUpperArm')
  if (leftUpper) {
    leftUpper.rotation.z = -armDown + breath * 0.02
    leftUpper.rotation.x = 0.05 * slouch
  }
  if (rightUpper) {
    rightUpper.rotation.z = armDown - breath * 0.02
    rightUpper.rotation.x = 0.05 * slouch
  }
  const leftLower = bone('leftLowerArm')
  const rightLower = bone('rightLowerArm')
  if (leftLower) leftLower.rotation.y = 0.15
  if (rightLower) rightLower.rotation.y = -0.15

  // Spine: slouched forward when weak, upright and chest-out when heroic.
  const spine = bone('spine')
  const chest = bone('chest')
  const neck = bone('neck')
  const head = bone('head')
  if (spine) spine.rotation.x = 0.12 * slouch - 0.03 * posture
  if (chest) chest.rotation.x = 0.06 * slouch + breath * 0.015
  if (neck) neck.rotation.x = 0.1 * slouch
  if (head) {
    head.rotation.x = 0.08 * slouch + breath * 0.01
    head.rotation.y = sway * 0.08
  }

  // Shoulders drop when weak.
  const ls = bone('leftShoulder')
  const rs = bone('rightShoulder')
  if (ls) ls.rotation.z = -0.08 * slouch
  if (rs) rs.rotation.z = 0.08 * slouch

  // Heroic stance: feet planted wider as posture improves.
  const ll = bone('leftUpperLeg')
  const rl = bone('rightUpperLeg')
  if (ll) ll.rotation.z = 0.07 * posture
  if (rl) rl.rotation.z = -0.07 * posture
  const lf = bone('leftFoot')
  const rf = bone('rightFoot')
  if (lf) lf.rotation.z = -0.07 * posture
  if (rf) rf.rotation.z = 0.07 * posture

  // Subtle weight shift.
  const hips = bone('hips')
  if (hips) hips.rotation.y = sway * 0.04
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Reshape the body by scaling raw skeleton bones.
 * Limb bones in this rig run along their local Y axis, so X/Z scale = thickness.
 * Children inherit scale, so each child undoes its parent's scale where needed
 * (hands, feet, neck/head stay their normal size).
 */
function applyGrowth(vrm: VRM, g: HeroGrowth) {
  const raw = (name: Parameters<typeof vrm.humanoid.getRawBoneNode>[0]) => vrm.humanoid.getRawBoneNode(name)

  // VIT: starts a little soft around the middle, becomes lean.
  const waistW = lerp(1.08, 0.97, g.lean)
  const waistD = lerp(1.12, 0.96, g.lean)
  // STR: skinny → broad chest and thick arms/legs.
  const chestW = lerp(0.95, 1.24, g.muscle)
  const chestD = lerp(0.97, 1.16, g.muscle)
  const arm = lerp(0.86, 1.32, g.muscle)
  const thigh = lerp(0.94, 1.16, g.muscle)

  raw('spine')?.scale.set(waistW, 1, waistD)
  raw('chest')?.scale.set(chestW / waistW, 1, chestD / waistD)
  raw('neck')?.scale.set(1 / chestW, 1, 1 / chestD)

  for (const side of ['left', 'right'] as const) {
    // Shoulder bone axes: local X ≈ world Z, local Y ≈ world X.
    raw(`${side}Shoulder`)?.scale.set(1 / chestD, 1 / chestW, 1)
    raw(`${side}UpperArm`)?.scale.set(arm, 1, arm)
    raw(`${side}Hand`)?.scale.set(1 / arm, 1, 1 / arm)

    raw(`${side}UpperLeg`)?.scale.set(thigh, 1, thigh)
    // Foot axes: local X ≈ world X, local Y ≈ world Z (forward).
    raw(`${side}Foot`)?.scale.set(1 / thigh, 1 / thigh, 1)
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

/** Victory pose: both arms raised in a V, chest up, little hops. Blended over the idle pose. */
function applyCheer(vrm: VRM, c: number, t: number) {
  if (c <= 0) return
  const bone = (name: Parameters<typeof vrm.humanoid.getNormalizedBoneNode>[0]) => vrm.humanoid.getNormalizedBoneNode(name)
  const blend = (node: THREE.Object3D | null, axis: 'x' | 'y' | 'z', target: number) => {
    if (node) node.rotation[axis] = lerp(node.rotation[axis], target, c)
  }
  blend(bone('leftUpperArm'), 'z', 0.95)
  blend(bone('rightUpperArm'), 'z', -0.95)
  blend(bone('leftUpperArm'), 'x', 0)
  blend(bone('rightUpperArm'), 'x', 0)
  blend(bone('leftLowerArm'), 'z', 0.35)
  blend(bone('rightLowerArm'), 'z', -0.35)
  blend(bone('spine'), 'x', -0.08)
  blend(bone('chest'), 'x', -0.06)
  blend(bone('neck'), 'x', -0.05)
  blend(bone('head'), 'x', -0.12)
  const hips = bone('hips')
  if (hips) hips.position.y = hips.userData.restY + Math.abs(Math.sin(t * 7)) * 0.05 * c
}

type HeroProps = {
  growth: HeroGrowth
  gear: readonly GearId[]
  /** Changes to a new value to trigger the victory pose. */
  cheer: number
}

export function Hero({ growth, gear, cheer }: HeroProps) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser))
  })

  const { vrm, rig } = useMemo(() => {
    const v = gltf.userData.vrm as VRM
    VRMUtils.removeUnnecessaryVertices(v.scene)
    VRMUtils.combineSkeletons(v.scene)
    v.scene.traverse((obj) => {
      obj.frustumCulled = false
      if (shouldHide(obj)) obj.visible = false
      if (obj instanceof THREE.Mesh) obj.castShadow = true
    })
    const hips = v.humanoid.getNormalizedBoneNode('hips')
    if (hips) hips.userData.restY = hips.position.y
    // Gear is attached while the model is still in its rest pose.
    return { vrm: v, rig: buildGearRig(v) }
  }, [gltf])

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

    applyGrowth(vrm, g)
    applyIdlePose(vrm, t, posture)
    if (cheerStart.current === null) cheerStart.current = t
    const c = cheerAmount(t - cheerStart.current)
    applyCheer(vrm, c, t)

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
