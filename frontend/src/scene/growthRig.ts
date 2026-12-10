import * as THREE from 'three'
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import type { HeroGrowth } from '@shared/game/engine'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
type Vec3 = [number, number, number]
const ONE: Vec3 = [1, 1, 1]

/**
 * Reshapes the body by scaling raw skeleton bones, for any rig orientation.
 *
 * Each bone gets a desired scale along the *world* axes (x = width, y = up, z = depth).
 * At load we work out which world axis each bone's local axes point along, then every frame
 * set local scale = desired / parent's desired, so children (hands, feet, neck…) cancel their
 * parent's scale and keep their normal size.
 */
export function createGrowthRig(vrm: VRM): (g: HeroGrowth) => void {
  vrm.scene.updateMatrixWorld(true)
  const humanoid = vrm.humanoid
  const names = Object.keys(humanoid.humanBones) as VRMHumanBoneName[]
  const nodeToName = new Map<THREE.Object3D, VRMHumanBoneName>()
  for (const n of names) {
    const node = humanoid.getRawBoneNode(n)
    if (node) nodeToName.set(node, n)
  }

  type Entry = { node: THREE.Object3D; perm: [number, number, number]; parent: VRMHumanBoneName | null }
  const entries = new Map<VRMHumanBoneName, Entry>()
  const q = new THREE.Quaternion()
  const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
  for (const [node, name] of nodeToName) {
    node.getWorldQuaternion(q)
    const perm = axes.map((a) => {
      const w = a.clone().applyQuaternion(q)
      const c = [Math.abs(w.x), Math.abs(w.y), Math.abs(w.z)]
      return c.indexOf(Math.max(...c))
    }) as [number, number, number]
    let p = node.parent
    while (p && !nodeToName.has(p)) p = p.parent
    entries.set(name, { node, perm, parent: p ? nodeToName.get(p)! : null })
  }

  const has = (n: VRMHumanBoneName) => entries.has(n)

  return (g: HeroGrowth) => {
    // VIT: starts a little soft around the middle, becomes lean.
    const waistW = lerp(1.08, 0.97, g.lean)
    const waistD = lerp(1.12, 0.96, g.lean)
    // STR: skinny → broad chest and thick arms/legs.
    const chestW = lerp(0.95, 1.24, g.muscle)
    const chestD = lerp(0.97, 1.16, g.muscle)
    const arm = lerp(0.86, 1.32, g.muscle)
    const thigh = lerp(0.94, 1.16, g.muscle)

    const desired = new Map<VRMHumanBoneName, Vec3>()
    desired.set('spine', [waistW, 1, waistD])
    if (has('upperChest')) {
      desired.set('chest', [(waistW + chestW) / 2, 1, (waistD + chestD) / 2])
      desired.set('upperChest', [chestW, 1, chestD])
    } else {
      desired.set('chest', [chestW, 1, chestD])
    }
    for (const side of ['left', 'right'] as const) {
      desired.set(`${side}UpperArm`, [1, arm, arm])
      desired.set(`${side}LowerArm`, [1, arm, arm])
      desired.set(`${side}UpperLeg`, [thigh, 1, thigh])
      desired.set(`${side}LowerLeg`, [thigh, 1, thigh])
    }

    for (const [name, e] of entries) {
      const d = desired.get(name) ?? ONE
      const pd = e.parent ? (desired.get(e.parent) ?? ONE) : ONE
      e.node.scale.set(d[e.perm[0]] / pd[e.perm[0]], d[e.perm[1]] / pd[e.perm[1]], d[e.perm[2]] / pd[e.perm[2]])
    }
  }
}
