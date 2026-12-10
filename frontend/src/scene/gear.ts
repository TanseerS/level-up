import * as THREE from 'three'
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import { GEAR_IDS, type GearId } from '@shared/game/gear'
import { measureBody, type BodyFit } from './bodyFit'

/**
 * Procedural low-poly fantasy gear, sized from body measurements so it fits any hero model.
 * Each piece is positioned in world space while the model is in its rest T-pose
 * (facing +Z, hero's left = +X) and then attached to a raw skeleton bone so it
 * follows animation and body growth.
 */

const mat = {
  wood: new THREE.MeshStandardMaterial({ color: '#7a4b26', roughness: 0.85 }),
  darkWood: new THREE.MeshStandardMaterial({ color: '#5a3519', roughness: 0.9 }),
  iron: new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.75, roughness: 0.35 }),
  darkIron: new THREE.MeshStandardMaterial({ color: '#5d646d', metalness: 0.7, roughness: 0.45 }),
  gold: new THREE.MeshStandardMaterial({ color: '#e0b04f', metalness: 0.85, roughness: 0.3 }),
  leather: new THREE.MeshStandardMaterial({ color: '#6b4428', roughness: 0.8 }),
  darkLeather: new THREE.MeshStandardMaterial({ color: '#3d2716', roughness: 0.85 }),
  rune: new THREE.MeshStandardMaterial({ color: '#7cc7ff', emissive: '#3aa0ff', emissiveIntensity: 1.6 }),
  gem: new THREE.MeshStandardMaterial({ color: '#8fd3ff', emissive: '#3aa0ff', emissiveIntensity: 1.2, roughness: 0.2 }),
  redCloth: new THREE.MeshStandardMaterial({ color: '#8c1d24', roughness: 0.9, side: THREE.DoubleSide }),
  royalCloth: new THREE.MeshStandardMaterial({ color: '#4b2a7a', roughness: 0.85, side: THREE.DoubleSide }),
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, pos?: [number, number, number]) {
  const m = new THREE.Mesh(geo, material)
  if (pos) m.position.set(...pos)
  m.castShadow = true
  return m
}

/** Orient a group so its local +Z faces `normal` and its local -Y points along `tip`. */
function orient(group: THREE.Object3D, normal: THREE.Vector3, tip: THREE.Vector3) {
  const z = normal.clone().normalize()
  const y = tip.clone().negate().normalize()
  const x = new THREE.Vector3().crossVectors(y, z).normalize()
  y.crossVectors(z, x)
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
}

// ---------- Shields (outer left forearm, tip pointing down the arm) ----------

function kiteShape(w: number, h: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, h * 0.35)
  s.quadraticCurveTo(0, h * 0.5, w / 2, h * 0.35)
  s.lineTo(w / 2, 0)
  s.quadraticCurveTo(w * 0.45, -h * 0.3, 0, -h * 0.5)
  s.quadraticCurveTo(-w * 0.45, -h * 0.3, -w / 2, 0)
  s.closePath()
  return s
}

const SHIELD_NORMAL = new THREE.Vector3(0, 0.62, 0.78).normalize()

/** Shield frame on the outside of the left forearm; children are built at reference size and scaled by k. */
function shieldBase(fit: BodyFit): THREE.Group {
  const g = new THREE.Group()
  const center = fit.bone('leftLowerArm').clone().lerp(fit.bone('leftHand'), 0.47)
  center.addScaledVector(SHIELD_NORMAL, fit.forearmR + 0.035 * fit.k)
  g.position.copy(center)
  orient(g, SHIELD_NORMAL, new THREE.Vector3(1, 0, 0))
  g.scale.setScalar(fit.k)
  return g
}

function woodenShield(fit: BodyFit) {
  const g = shieldBase(fit)
  const disc = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 20), mat.wood)
  disc.rotation.x = Math.PI / 2
  const rim = mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 24), mat.darkIron)
  const boss = mesh(new THREE.SphereGeometry(0.04, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.darkIron, [0, 0, 0.011])
  boss.rotation.x = Math.PI / 2
  for (const x of [-0.07, 0.07]) g.add(mesh(new THREE.BoxGeometry(0.008, 0.26, 0.024), mat.darkWood, [x, 0, 0.001]))
  g.add(disc, rim, boss)
  return g
}

function kiteShield(fit: BodyFit, face: THREE.Material, trim: THREE.Material, withRune: boolean) {
  const g = shieldBase(fit)
  const body = mesh(
    new THREE.ExtrudeGeometry(kiteShape(0.26, 0.42), { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 }),
    face,
    [0, 0, -0.01],
  )
  const outline = mesh(new THREE.ExtrudeGeometry(kiteShape(0.29, 0.46), { depth: 0.012, bevelEnabled: false }), trim, [0, 0, -0.016])
  const crossV = mesh(new THREE.BoxGeometry(0.03, 0.3, 0.01), trim, [0, -0.02, 0.018])
  const crossH = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.01), trim, [0, 0.06, 0.018])
  g.add(outline, body, crossV, crossH)
  if (withRune) {
    g.add(mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 24), mat.rune, [0, 0.03, 0.026]))
    g.add(mesh(new THREE.OctahedronGeometry(0.025), mat.gem, [0, 0.03, 0.03]))
  }
  return g
}

// ---------- Armor (chest) ----------

/** Barrel-shaped cuirass sized to the measured torso: wider at the chest, narrower at the waist. */
function breastplate(fit: BodyFit, material: THREE.Material, trim: THREE.Material) {
  const { k } = fit
  const chest = fit.bone('chest')
  const R = fit.torso.halfW + 0.022 * k
  const depth = (fit.torso.front + 0.02 * k) / R
  const g = new THREE.Group()
  g.position.set(chest.x, chest.y + 0.054 * k, chest.z + 0.022 * k)
  const profile = [
    [0.877, -0.12],
    [0.903, -0.06],
    [0.98, 0.02],
    [1, 0.07],
    [0.929, 0.11],
    [0.748, 0.135],
  ].map(([r, y]) => new THREE.Vector2(r * R, y * k))
  const body = mesh(new THREE.LatheGeometry(profile, 24), material)
  body.scale.set(1, 1, depth)
  ;(body.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
  const waist = mesh(new THREE.TorusGeometry(0.88 * R, 0.012 * k, 6, 24), trim, [0, -0.12 * k, 0])
  waist.rotation.x = Math.PI / 2
  waist.scale.set(1, depth, 1)
  const ridge = mesh(new THREE.BoxGeometry(0.016 * k, 0.2 * k, 0.016 * k), trim, [0, 0.01 * k, R * depth * 0.97])
  ridge.rotation.x = -0.12
  g.add(body, waist, ridge)
  return g
}

function leatherVest(fit: BodyFit) {
  const g = breastplate(fit, mat.leather.clone(), mat.darkLeather)
  const front = (fit.torso.front + 0.02 * fit.k) * 0.96
  for (const y of [-0.06, -0.01, 0.04]) g.add(mesh(new THREE.BoxGeometry(0.05 * fit.k, 0.012 * fit.k, 0.01 * fit.k), mat.darkIron, [0, y * fit.k, front]))
  return g
}

// ---------- Pauldrons (upper arms) ----------

function pauldron(fit: BodyFit, side: 1 | -1) {
  const p = fit.bone(side === 1 ? 'leftUpperArm' : 'rightUpperArm')
  const g = new THREE.Group()
  g.position.set(p.x + 0.024 * side * fit.k, p.y + 0.012 * fit.k, p.z)
  g.scale.setScalar(fit.k)
  const dome = mesh(new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.iron.clone())
  dome.scale.set(1.1, 0.8, 1)
  ;(dome.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
  const rim = mesh(new THREE.TorusGeometry(0.078, 0.008, 6, 20), mat.gold)
  rim.rotation.x = Math.PI / 2
  rim.scale.set(1.1, 1, 1)
  g.add(dome, rim)
  return g
}

// ---------- Sword (on the back) ----------

function backZ(fit: BodyFit) {
  return fit.bone('chest').z - Math.max(fit.torso.back, 0.08 * fit.k)
}

function sword(fit: BodyFit) {
  const chest = fit.bone('chest')
  const g = new THREE.Group()
  g.position.set(chest.x + 0.02 * fit.k, chest.y + 0.044 * fit.k, backZ(fit) - 0.07 * fit.k)
  g.rotation.z = 0.42
  g.scale.setScalar(fit.k)
  const tip = mesh(new THREE.ConeGeometry(0.025, 0.06, 4), mat.iron, [0, -0.39, 0])
  tip.rotation.z = Math.PI
  tip.scale.set(1, 1, 0.3)
  g.add(
    mesh(new THREE.BoxGeometry(0.035, 0.56, 0.008), mat.iron, [0, -0.08, 0]),
    tip,
    mesh(new THREE.BoxGeometry(0.15, 0.022, 0.028), mat.gold, [0, 0.2, 0]),
    mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), mat.darkLeather, [0, 0.27, 0]),
    mesh(new THREE.SphereGeometry(0.022, 10, 8), mat.gold, [0, 0.34, 0]),
  )
  return g
}

// ---------- Cape (from the shoulders, animated) ----------

function cape(fit: BodyFit, cloth: THREE.Material, trim: THREE.Material) {
  const chest = fit.bone('chest')
  const w = fit.torso.halfW * 2 * 1.3
  const h = 0.78 * fit.k
  const g = new THREE.Group()
  g.position.set(chest.x, fit.bone('leftUpperArm').y - 0.018 * fit.k, backZ(fit) - 0.02 * fit.k)
  g.rotation.x = 0.08
  const geo = new THREE.PlaneGeometry(w, h, 6, 12)
  geo.translate(0, -h / 2, 0)
  const cloak = mesh(geo, cloth)
  cloak.name = 'cape-cloth'
  cloak.userData.rest = Float32Array.from(geo.attributes.position.array)
  cloak.userData.size = [w, h]
  g.add(cloak, mesh(new THREE.BoxGeometry(w * 0.8, 0.022 * fit.k, 0.02 * fit.k), trim, [0, -0.01 * fit.k, -0.004 * fit.k]))
  return g
}

/** Gentle cloth sway: lower vertices swing more and billow backward. */
function animateCape(group: THREE.Object3D, t: number) {
  const cloak = group.getObjectByName('cape-cloth') as THREE.Mesh | undefined
  if (!cloak) return
  const pos = cloak.geometry.attributes.position as THREE.BufferAttribute
  const rest = cloak.userData.rest as Float32Array
  const [w, h] = cloak.userData.size as [number, number]
  for (let i = 0; i < pos.count; i++) {
    const x = rest[i * 3]
    const y = rest[i * 3 + 1]
    const depth = -y / h // 0 at the shoulders, 1 at the hem
    const wave = Math.sin(t * 1.8 + depth * 3 + (x / w) * 2) * 0.03 * h * depth
    pos.setZ(i, -depth * depth * 0.115 * h + wave)
    pos.setX(i, x * (1 + depth * 0.25))
  }
  pos.needsUpdate = true
  cloak.geometry.computeVertexNormals()
}

// ---------- Circlet (head) ----------

function circlet(fit: BodyFit) {
  const head = fit.bone('head')
  const { k } = fit
  const rx = fit.head.rx + 0.008 * k
  const rz = fit.head.rz + 0.008 * k
  const g = new THREE.Group()
  g.position.set(head.x, head.y + 0.138 * k, fit.head.cz)
  g.rotation.x = -0.18
  const band = mesh(new THREE.TorusGeometry(rx, 0.007 * k, 6, 32), mat.gold)
  band.rotation.x = Math.PI / 2
  band.scale.set(1, rz / rx, 1)
  const gem = mesh(new THREE.OctahedronGeometry(0.018 * k), mat.gem, [0, 0.005 * k, rz + 0.005 * k])
  gem.scale.set(1, 1.4, 0.6)
  g.add(band, gem)
  return g
}

// ---------- Boots (lower legs + feet) ----------

function bootShaft(fit: BodyFit, side: 'L' | 'R') {
  const { k } = fit
  const c = fit.calf[side]
  const footY = fit.bone(side === 'L' ? 'leftFoot' : 'rightFoot').y
  const r = Math.max(c.rx, c.rz) + 0.012 * k
  const squash = (c.rz + 0.012 * k) / r
  const g = new THREE.Group()
  g.position.set(c.x, 0, c.z)
  g.scale.set(1, 1, squash)
  // Note: rx ≥ rz typically; the group squashes the circle into the calf's ellipse.
  g.scale.x = (c.rx + 0.012 * k) / r
  const shaft = mesh(new THREE.CylinderGeometry(r, r * 0.93, 0.2 * k, 14), mat.leather, [0, footY + 0.124 * k, 0])
  const cuff = mesh(new THREE.TorusGeometry(r * 1.03, 0.01 * k, 6, 16), mat.darkLeather, [0, footY + 0.224 * k, 0])
  cuff.rotation.x = Math.PI / 2
  g.add(shaft, cuff)
  return g
}

function bootFoot(fit: BodyFit, side: 'L' | 'R') {
  const { k } = fit
  const box = fit.foot[side].clone().expandByScalar(0.012 * k)
  box.min.y = 0
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const g = new THREE.Group()
  const toeR = size.x / 2
  const bodyLen = Math.max(0.05 * k, size.z - toeR)
  g.add(mesh(new THREE.BoxGeometry(size.x, size.y, bodyLen), mat.leather, [center.x, size.y / 2, box.min.z + bodyLen / 2]))
  const toe = mesh(new THREE.CylinderGeometry(toeR, toeR, size.y, 12, 1, false, -Math.PI / 2, Math.PI), mat.leather, [center.x, size.y / 2, box.min.z + bodyLen])
  g.add(toe)
  g.add(mesh(new THREE.BoxGeometry(size.x + 0.006 * k, 0.016 * k, size.z + 0.01 * k), mat.darkLeather, [center.x, 0.004 * k, center.z]))
  return g
}

type Attachment = { bone: VRMHumanBoneName; object: THREE.Object3D }

function buildPieces(id: GearId, fit: BodyFit): Attachment[] {
  switch (id) {
    case 'woodenShield':
      return [{ bone: 'leftLowerArm', object: woodenShield(fit) }]
    case 'ironShield':
      return [{ bone: 'leftLowerArm', object: kiteShield(fit, mat.iron, mat.darkIron, false) }]
    case 'runeShield':
      return [{ bone: 'leftLowerArm', object: kiteShield(fit, mat.darkIron, mat.gold, true) }]
    case 'leatherVest':
      return [{ bone: 'chest', object: leatherVest(fit) }]
    case 'ironPlate':
      return [{ bone: 'chest', object: breastplate(fit, mat.iron.clone(), mat.darkIron) }]
    case 'goldPlate':
      return [{ bone: 'chest', object: breastplate(fit, mat.gold.clone(), mat.darkIron) }]
    case 'pauldrons':
      return [
        { bone: 'leftUpperArm', object: pauldron(fit, 1) },
        { bone: 'rightUpperArm', object: pauldron(fit, -1) },
      ]
    case 'sword':
      return [{ bone: 'chest', object: sword(fit) }]
    case 'travelCape':
      return [{ bone: 'chest', object: cape(fit, mat.redCloth, mat.darkIron) }]
    case 'royalCape':
      return [{ bone: 'chest', object: cape(fit, mat.royalCloth, mat.gold) }]
    case 'circlet':
      return [{ bone: 'head', object: circlet(fit) }]
    case 'boots':
      return [
        { bone: 'leftLowerLeg', object: bootShaft(fit, 'L') },
        { bone: 'rightLowerLeg', object: bootShaft(fit, 'R') },
        { bone: 'leftFoot', object: bootFoot(fit, 'L') },
        { bone: 'rightFoot', object: bootFoot(fit, 'R') },
      ]
  }
}

export type GearRig = {
  /** Show exactly the given gear. */
  setEquipped(ids: readonly GearId[]): void
  /** Per-frame animation (capes). */
  update(t: number): void
}

/** Build every gear piece once (model must be in rest pose) and attach it to the skeleton, hidden. */
export function buildGearRig(vrm: VRM): GearRig {
  const fit = measureBody(vrm)
  const pieces = new Map<GearId, THREE.Object3D[]>()

  for (const id of GEAR_IDS) {
    const objects: THREE.Object3D[] = []
    for (const { bone, object } of buildPieces(id, fit)) {
      const node = vrm.humanoid.getRawBoneNode(bone)
      if (!node) continue
      object.visible = false
      object.name = `gear-${id}`
      // The object has no parent yet, so its local transform *is* its world transform
      // (the VRM scene root may be rotated, e.g. VRM 0.x models are turned 180°).
      object.updateMatrixWorld(true)
      node.attach(object) // keeps that world transform
      objects.push(object)
    }
    pieces.set(id, objects)
  }

  const capes = [...(pieces.get('travelCape') ?? []), ...(pieces.get('royalCape') ?? [])]

  return {
    setEquipped(ids) {
      const on = new Set(ids)
      for (const [id, objects] of pieces) for (const o of objects) o.visible = on.has(id)
    },
    update(t) {
      for (const c of capes) if (c.visible) animateCape(c, t)
    },
  }
}
