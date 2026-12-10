import * as THREE from 'three'
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'

/**
 * Body measurements taken from the model in its rest T-pose (facing +Z, hero's left = +X).
 * Gear is sized from these so it fits any VRoid-style character.
 */
export type BodyFit = {
  /** Height scale relative to the reference model (Seed-san ≈ 1). */
  k: number
  bone(name: VRMHumanBoneName): THREE.Vector3
  torso: { halfW: number; front: number; back: number }
  head: { cz: number; rx: number; rz: number }
  /** Calf cross-section as an ellipse (center + radii). */
  calf: Record<'L' | 'R', { x: number; z: number; rx: number; rz: number }>
  foot: Record<'L' | 'R', THREE.Box3>
  forearmR: number
}

const REF_HEAD_TO_FOOT = 1.256

function percentile(values: number[], p: number, fallback: number): number {
  if (!values.length) return fallback
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))]
}

/** World-space rest positions of every visible vertex. */
function collectVertices(vrm: VRM): THREE.Vector3[] {
  const out: THREE.Vector3[] = []
  const v = new THREE.Vector3()
  vrm.scene.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.name.startsWith('gear-')) return
    const pos = obj.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    if (!pos) return
    // Sample at most ~20k vertices per mesh.
    const step = Math.max(1, Math.floor(pos.count / 20000))
    for (let i = 0; i < pos.count; i += step) out.push(v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld).clone())
  })
  return out
}

export function measureBody(vrm: VRM): BodyFit {
  vrm.scene.updateMatrixWorld(true)
  const cache = new Map<string, THREE.Vector3>()
  const bone = (name: VRMHumanBoneName) => {
    let p = cache.get(name)
    if (!p) {
      const node = vrm.humanoid.getRawBoneNode(name)
      p = node ? node.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3()
      cache.set(name, p)
    }
    return p
  }

  const head = bone('head')
  const footL = bone('leftFoot')
  const k = Math.max(0.6, (head.y - footL.y) / REF_HEAD_TO_FOOT)
  const chest = bone('chest')
  const upperArmL = bone('leftUpperArm')
  const verts = collectVertices(vrm)

  // Torso band: between the chest bone and the shoulders, excluding the arms.
  const shoulderX = Math.abs(upperArmL.x - chest.x)
  const torso = verts.filter((p) => p.y > chest.y - 0.02 * k && p.y < upperArmL.y - 0.03 * k && Math.abs(p.x - chest.x) < shoulderX * 0.9)
  const halfW = percentile(torso.map((p) => Math.abs(p.x - chest.x)), 0.97, 0.13 * k)
  const front = percentile(torso.map((p) => p.z - chest.z), 0.95, 0.1 * k)
  const back = Math.min(front * 1.3, Math.max(0.06 * k, -percentile(torso.map((p) => p.z - chest.z), 0.05, -0.09 * k)))

  // Head band at circlet height (includes hair, which the circlet sits on).
  const band = verts.filter((p) => p.y > head.y + 0.115 * k && p.y < head.y + 0.16 * k)
  const zs = band.map((p) => p.z)
  const zmin = percentile(zs, 0.02, head.z - 0.12 * k)
  const zmax = percentile(zs, 0.98, head.z + 0.12 * k)
  const rx = percentile(band.map((p) => Math.abs(p.x - head.x)), 0.98, 0.115 * k)

  const legs = {} as BodyFit['calf']
  const feet = {} as BodyFit['foot']
  for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
    const lower = bone(side === 'L' ? 'leftLowerLeg' : 'rightLowerLeg')
    const foot = bone(side === 'L' ? 'leftFoot' : 'rightFoot')
    const halfGap = Math.abs(bone('leftLowerLeg').x - bone('rightLowerLeg').x) / 2
    const calfPts = verts.filter(
      (p) =>
        Math.sign(p.x) === sign &&
        Math.abs(p.x - lower.x) < halfGap &&
        p.y > foot.y + 0.12 * k &&
        p.y < lower.y - 0.08 * k &&
        Math.abs(p.z - lower.z) < 0.1 * k,
    )
    const xs = calfPts.map((p) => p.x)
    const czs = calfPts.map((p) => p.z)
    const x0 = percentile(xs, 0.04, lower.x - 0.04 * k)
    const x1 = percentile(xs, 0.96, lower.x + 0.04 * k)
    const z0 = percentile(czs, 0.04, lower.z - 0.04 * k)
    const z1 = percentile(czs, 0.96, lower.z + 0.04 * k)
    legs[side] = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2 }

    const footPts = verts.filter((p) => Math.sign(p.x) === sign && p.y < foot.y + 0.07 * k && Math.abs(p.x - foot.x) < 0.1 * k)
    const box = new THREE.Box3(
      new THREE.Vector3(percentile(footPts.map((p) => p.x), 0.02, foot.x - 0.05 * k), 0, percentile(footPts.map((p) => p.z), 0.02, foot.z - 0.06 * k)),
      new THREE.Vector3(percentile(footPts.map((p) => p.x), 0.98, foot.x + 0.05 * k), percentile(footPts.map((p) => p.y), 0.98, foot.y + 0.05 * k), percentile(footPts.map((p) => p.z), 0.98, foot.z + 0.18 * k)),
    )
    feet[side] = box
  }

  const lowerArm = bone('leftLowerArm')
  const hand = bone('leftHand')
  const armLen = hand.x - lowerArm.x
  const forearm = verts.filter(
    (p) => p.x > lowerArm.x + 0.25 * armLen && p.x < lowerArm.x + 0.75 * armLen && Math.hypot(p.y - lowerArm.y, p.z - lowerArm.z) < 0.08 * k,
  )
  const forearmR = percentile(forearm.map((p) => Math.hypot(p.y - lowerArm.y, p.z - lowerArm.z)), 0.95, 0.035 * k)

  return {
    k,
    bone,
    torso: { halfW, front, back },
    head: { cz: (zmin + zmax) / 2, rx, rz: (zmax - zmin) / 2 },
    calf: legs,
    foot: feet,
    forearmR,
  }
}
