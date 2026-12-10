import * as THREE from 'three'
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm'
import { GEAR_IDS, type GearId } from '@shared/game/gear'

/**
 * Procedural low-poly fantasy gear, built to fit the hero model.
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

function shieldBase(): THREE.Group {
  const g = new THREE.Group()
  g.position.set(0.5, 1.236 + 0.05, -0.012 + 0.04)
  orient(g, new THREE.Vector3(0, 0.62, 0.78), new THREE.Vector3(1, 0, 0))
  return g
}

function woodenShield() {
  const g = shieldBase()
  const disc = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 20), mat.wood)
  disc.rotation.x = Math.PI / 2
  const rim = mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 24), mat.darkIron)
  const boss = mesh(new THREE.SphereGeometry(0.04, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.darkIron, [0, 0, 0.011])
  boss.rotation.x = Math.PI / 2
  for (const x of [-0.07, 0.07]) {
    const plank = mesh(new THREE.BoxGeometry(0.008, 0.26, 0.024), mat.darkWood, [x, 0, 0.001])
    g.add(plank)
  }
  g.add(disc, rim, boss)
  return g
}

function kiteShield(face: THREE.Material, trim: THREE.Material, withRune: boolean) {
  const g = shieldBase()
  const shape = kiteShape(0.26, 0.42)
  const body = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 }), face)
  body.position.z = -0.01
  const outline = mesh(
    new THREE.ExtrudeGeometry(kiteShape(0.29, 0.46), { depth: 0.012, bevelEnabled: false }),
    trim,
    [0, 0, -0.016],
  )
  const crossV = mesh(new THREE.BoxGeometry(0.03, 0.3, 0.01), trim, [0, -0.02, 0.018])
  const crossH = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.01), trim, [0, 0.06, 0.018])
  g.add(outline, body, crossV, crossH)
  if (withRune) {
    const ring = mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 24), mat.rune, [0, 0.03, 0.026])
    const gem = mesh(new THREE.OctahedronGeometry(0.025), mat.gem, [0, 0.03, 0.03])
    g.add(ring, gem)
  }
  return g
}

// ---------- Armor (chest) ----------

/** Barrel-shaped cuirass: lathe profile wider at the chest, narrower at the waist. */
function breastplate(material: THREE.Material, trim: THREE.Material) {
  const g = new THREE.Group()
  const profile = [
    new THREE.Vector2(0.136, -0.12),
    new THREE.Vector2(0.14, -0.06),
    new THREE.Vector2(0.152, 0.02),
    new THREE.Vector2(0.155, 0.07),
    new THREE.Vector2(0.144, 0.11),
    new THREE.Vector2(0.116, 0.135),
  ]
  const body = mesh(new THREE.LatheGeometry(profile, 24), material, [0, 1.11, 0.014])
  body.scale.set(1, 1, 0.86)
  ;(body.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
  const waist = mesh(new THREE.TorusGeometry(0.137, 0.012, 6, 24), trim, [0, 0.99, 0.014])
  waist.rotation.x = Math.PI / 2
  waist.scale.set(1, 0.86, 1)
  const ridge = mesh(new THREE.BoxGeometry(0.016, 0.2, 0.016), trim, [0, 1.12, 0.143])
  ridge.rotation.x = -0.12
  g.add(body, waist, ridge)
  return g
}

function leatherVest() {
  const g = breastplate(mat.leather, mat.darkLeather)
  for (const y of [1.05, 1.1, 1.15]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.012, 0.01), mat.darkIron, [0, y, 0.14]))
  return g
}

// ---------- Pauldrons (upper arms) ----------

function pauldron(side: 1 | -1) {
  const g = new THREE.Group()
  const dome = mesh(new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.iron, [0.165 * side, 1.245, -0.01])
  dome.scale.set(1.1, 0.8, 1)
  ;(dome.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
  const rim = mesh(new THREE.TorusGeometry(0.078, 0.008, 6, 20), mat.gold, [0.165 * side, 1.245, -0.01])
  rim.rotation.x = Math.PI / 2
  rim.scale.set(1.1, 1, 1)
  g.add(dome, rim)
  return g
}

// ---------- Sword (on the back) ----------

function sword() {
  const g = new THREE.Group()
  g.position.set(0.02, 1.1, -0.17)
  g.rotation.z = 0.42
  const blade = mesh(new THREE.BoxGeometry(0.035, 0.56, 0.008), mat.iron, [0, -0.08, 0])
  const tip = mesh(new THREE.ConeGeometry(0.025, 0.06, 4), mat.iron, [0, -0.39, 0])
  tip.rotation.z = Math.PI
  tip.scale.set(1, 1, 0.3)
  const guard = mesh(new THREE.BoxGeometry(0.15, 0.022, 0.028), mat.gold, [0, 0.2, 0])
  const grip = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), mat.darkLeather, [0, 0.27, 0])
  const pommel = mesh(new THREE.SphereGeometry(0.022, 10, 8), mat.gold, [0, 0.34, 0])
  g.add(blade, tip, guard, grip, pommel)
  return g
}

// ---------- Cape (from the shoulders, animated) ----------

const CAPE_W = 0.34
const CAPE_H = 0.78

function cape(cloth: THREE.Material, trim: THREE.Material) {
  const g = new THREE.Group()
  g.position.set(0, 1.215, -0.115)
  g.rotation.x = 0.08
  const geo = new THREE.PlaneGeometry(CAPE_W, CAPE_H, 6, 12)
  geo.translate(0, -CAPE_H / 2, 0)
  const cloak = mesh(geo, cloth)
  cloak.name = 'cape-cloth'
  cloak.userData.rest = Float32Array.from(geo.attributes.position.array)
  const clasp = mesh(new THREE.BoxGeometry(CAPE_W * 0.8, 0.022, 0.02), trim, [0, -0.01, -0.004])
  g.add(cloak, clasp)
  return g
}

/** Gentle cloth sway: lower vertices swing more and billow backward. */
function animateCape(group: THREE.Object3D, t: number) {
  const cloak = group.getObjectByName('cape-cloth') as THREE.Mesh | undefined
  if (!cloak) return
  const pos = cloak.geometry.attributes.position as THREE.BufferAttribute
  const rest = cloak.userData.rest as Float32Array
  for (let i = 0; i < pos.count; i++) {
    const x = rest[i * 3]
    const y = rest[i * 3 + 1]
    const depth = -y / CAPE_H // 0 at the shoulders, 1 at the hem
    const wave = Math.sin(t * 1.8 + depth * 3 + x * 6) * 0.025 * depth
    pos.setZ(i, -depth * depth * 0.09 + wave)
    pos.setX(i, x * (1 + depth * 0.25))
  }
  pos.needsUpdate = true
  cloak.geometry.computeVertexNormals()
}

// ---------- Circlet (head) ----------

function circlet() {
  const g = new THREE.Group()
  g.position.set(0, 1.47, -0.008)
  g.rotation.x = -0.18
  const band = mesh(new THREE.TorusGeometry(0.122, 0.007, 6, 32), mat.gold)
  band.rotation.x = Math.PI / 2
  band.scale.set(1, 1.08, 1)
  const gem = mesh(new THREE.OctahedronGeometry(0.018), mat.gem, [0, 0.005, 0.133])
  gem.scale.set(1, 1.4, 0.6)
  g.add(band, gem)
  return g
}

// ---------- Boots (lower legs + feet) ----------

function bootShaft(side: 1 | -1) {
  const g = new THREE.Group()
  const shaft = mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.2, 12), mat.leather, [0.089 * side, 0.2, 0.0])
  const cuff = mesh(new THREE.TorusGeometry(0.058, 0.01, 6, 16), mat.darkLeather, [0.089 * side, 0.3, 0])
  cuff.rotation.x = Math.PI / 2
  g.add(shaft, cuff)
  return g
}

function bootFoot(side: 1 | -1) {
  const g = new THREE.Group()
  const foot = mesh(new THREE.BoxGeometry(0.105, 0.085, 0.27), mat.leather, [0.09 * side, 0.042, 0.06])
  const toe = mesh(new THREE.CylinderGeometry(0.0525, 0.0525, 0.085, 12, 1, false, -Math.PI / 2, Math.PI), mat.leather, [0.09 * side, 0.042, 0.195])
  toe.rotation.y = Math.PI / 2
  toe.rotation.z = Math.PI / 2
  const sole = mesh(new THREE.BoxGeometry(0.11, 0.016, 0.33), mat.darkLeather, [0.09 * side, 0.004, 0.085])
  g.add(foot, toe, sole)
  return g
}

type Attachment = { bone: VRMHumanBoneName; object: THREE.Object3D }

function buildPieces(id: GearId): Attachment[] {
  switch (id) {
    case 'woodenShield':
      return [{ bone: 'leftLowerArm', object: woodenShield() }]
    case 'ironShield':
      return [{ bone: 'leftLowerArm', object: kiteShield(mat.iron, mat.darkIron, false) }]
    case 'runeShield':
      return [{ bone: 'leftLowerArm', object: kiteShield(mat.darkIron, mat.gold, true) }]
    case 'leatherVest':
      return [{ bone: 'chest', object: leatherVest() }]
    case 'ironPlate':
      return [{ bone: 'chest', object: breastplate(mat.iron.clone(), mat.darkIron) }]
    case 'goldPlate':
      return [{ bone: 'chest', object: breastplate(mat.gold.clone(), mat.darkIron) }]
    case 'pauldrons':
      return [
        { bone: 'leftUpperArm', object: pauldron(1) },
        { bone: 'rightUpperArm', object: pauldron(-1) },
      ]
    case 'sword':
      return [{ bone: 'chest', object: sword() }]
    case 'travelCape':
      return [{ bone: 'chest', object: cape(mat.redCloth, mat.darkIron) }]
    case 'royalCape':
      return [{ bone: 'chest', object: cape(mat.royalCloth, mat.gold) }]
    case 'circlet':
      return [{ bone: 'head', object: circlet() }]
    case 'boots':
      return [
        { bone: 'leftLowerLeg', object: bootShaft(1) },
        { bone: 'rightLowerLeg', object: bootShaft(-1) },
        { bone: 'leftFoot', object: bootFoot(1) },
        { bone: 'rightFoot', object: bootFoot(-1) },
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
  vrm.scene.updateMatrixWorld(true)
  const pieces = new Map<GearId, THREE.Object3D[]>()

  for (const id of GEAR_IDS) {
    const objects: THREE.Object3D[] = []
    for (const { bone, object } of buildPieces(id)) {
      const node = vrm.humanoid.getRawBoneNode(bone)
      if (!node) continue
      object.visible = false
      object.name = `gear-${id}`
      vrm.scene.add(object)
      object.updateMatrixWorld(true)
      node.attach(object) // keeps the world transform we just set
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
