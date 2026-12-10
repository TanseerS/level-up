import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles, Stars } from '@react-three/drei'
import * as THREE from 'three'
import type { WorldTier } from '@shared/game/world'
import { PALETTES, type Palette, type TimeOfDay } from './palettes'

/** Vertical gradient sky dome (no textures to download). */
function SkyDome({ top, bottom }: { top: string; bottom: string }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
        vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'uniform vec3 top; uniform vec3 bottom; varying vec3 vPos; void main() { float h = clamp(normalize(vPos).y * 1.4 + 0.25, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }',
      }),
    [top, bottom],
  )
  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[40, 32, 16]} />
    </mesh>
  )
}

/** Flickering fire: glowing cones plus an optional light. */
function Flame({ position, scale = 1, light = false }: { position: [number, number, number]; scale?: number; light?: boolean }) {
  const outer = useRef<THREE.Mesh>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const seed = position[0] * 3.1 + position[2] * 1.7
  useFrame((state) => {
    const t = state.clock.elapsedTime + seed
    const f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06
    if (outer.current) outer.current.scale.set(scale, scale * f, scale)
    if (lamp.current) lamp.current.intensity = 1.6 * f
  })
  return (
    <group position={position}>
      <mesh ref={outer} position={[0, 0.09 * scale, 0]}>
        <coneGeometry args={[0.07, 0.22, 8]} />
        <meshBasicMaterial color="#ff8a2a" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0.07 * scale, 0]} scale={scale}>
        <coneGeometry args={[0.04, 0.14, 8]} />
        <meshBasicMaterial color="#ffe08a" />
      </mesh>
      {light && <pointLight ref={lamp} position={[0, 0.25, 0]} color="#ff9a40" distance={4} intensity={1.6} />}
    </group>
  )
}

function Pine({ position, s = 1, color }: { position: [number, number, number]; s?: number; color: string }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.5, 6]} />
        <meshStandardMaterial color="#5a3b22" roughness={1} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.7 + i * 0.38, 0]} castShadow>
          <coneGeometry args={[0.55 - i * 0.14, 0.7, 7]} />
          <meshStandardMaterial color={color} roughness={0.95} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Rock({ position, s = 1, color }: { position: [number, number, number]; s?: number; color: string }) {
  return (
    <mesh position={position} scale={[s, s * 0.7, s]} rotation={[0.3, s * 3, 0.2]} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.25, 0]} />
      <meshStandardMaterial color={color} roughness={1} flatShading />
    </mesh>
  )
}

/** Tier 0: campfire, rocks and pines. */
function WildernessCamp({ p }: { p: Palette }) {
  const pine = p === PALETTES.day ? '#3f6b3a' : '#1f3a2a'
  return (
    <group>
      <group position={[1.15, -0.16, -0.5]}>
        {Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * Math.PI * 2
          return <Rock key={i} position={[Math.cos(a) * 0.28, 0.04, Math.sin(a) * 0.28]} s={0.35} color={p.darkStone} />
        })}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.06, 0]} rotation={[0, (i * Math.PI) / 3, Math.PI / 2.3]}>
            <cylinderGeometry args={[0.03, 0.03, 0.4, 6]} />
            <meshStandardMaterial color="#4a2f1a" />
          </mesh>
        ))}
        <Flame position={[0, 0.06, 0]} scale={1.6} light />
      </group>
      <Rock position={[-1.6, -0.1, -0.4]} s={1.3} color={p.stone} />
      <Rock position={[-1.9, -0.12, 0.3]} s={0.8} color={p.darkStone} />
      <Pine position={[-2.6, -0.16, -2.2]} s={1.4} color={pine} />
      <Pine position={[-1.2, -0.16, -3.4]} s={1.8} color={pine} />
      <Pine position={[1.4, -0.16, -3.1]} s={1.5} color={pine} />
      <Pine position={[2.9, -0.16, -2.0]} s={1.2} color={pine} />
      <Pine position={[3.6, -0.16, -0.2]} s={1.6} color={pine} />
      <Pine position={[-3.5, -0.16, 0.2]} s={1.3} color={pine} />
    </group>
  )
}

function Banner({ position, color, rotationY = 0, height = 1.1 }: { position: [number, number, number]; color: string; rotationY?: number; height?: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, height / 2, 0.02]}>
        <planeGeometry args={[0.42, height]} />
        <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      <mesh position={[0, height * 0.55, 0.025]}>
        <circleGeometry args={[0.1, 16]} />
        <meshStandardMaterial color="#e0b04f" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, height + 0.02, 0.02]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, 0.5, 6]} />
        <meshStandardMaterial color="#3d2716" />
      </mesh>
    </group>
  )
}

function Lantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 1.8, 8]} />
        <meshStandardMaterial color="#3d2716" />
      </mesh>
      <mesh position={[0, 1.85, 0]}>
        <boxGeometry args={[0.18, 0.22, 0.18]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, 2, 0]}>
        <coneGeometry args={[0.16, 0.12, 4]} />
        <meshStandardMaterial color="#2a2a2a" />
      </mesh>
    </group>
  )
}

function Hut({ position, rotationY = 0, roof }: { position: [number, number, number]; rotationY?: number; roof: string }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 1.1, 1.1]} />
        <meshStandardMaterial color="#d8c7a5" roughness={1} />
      </mesh>
      <mesh position={[0, 1.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.05, 0.7, 4]} />
        <meshStandardMaterial color={roof} roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 0.35, 0.56]}>
        <planeGeometry args={[0.32, 0.6]} />
        <meshStandardMaterial color="#5a3b22" />
      </mesh>
      <mesh position={[0.38, 0.7, 0.56]}>
        <planeGeometry args={[0.22, 0.22]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={0.8} />
      </mesh>
    </group>
  )
}

/** Tier 1: fence, lanterns, huts and a village banner. */
function VillageSquare({ p }: { p: Palette }) {
  const posts = useMemo(() => Array.from({ length: 13 }, (_, i) => -Math.PI * 0.9 + (i / 12) * Math.PI * 0.8), [])
  return (
    <group>
      {posts.map((a, i) => (
        <group key={i} position={[Math.cos(a) * 2.3, -0.16, Math.sin(a) * 2.3]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <boxGeometry args={[0.08, 0.6, 0.08]} />
            <meshStandardMaterial color="#6b4428" />
          </mesh>
        </group>
      ))}
      {posts.slice(1).map((a, i) => {
        const m = (a + posts[i]) / 2
        const len = 2 * 2.3 * Math.sin((a - posts[i]) / 2)
        return (
          <group key={`r${i}`} position={[Math.cos(m) * 2.3, -0.16, Math.sin(m) * 2.3]} rotation={[0, -m, 0]}>
            {[0.22, 0.44].map((y) => (
              <mesh key={y} position={[0, y, 0]}>
                <boxGeometry args={[0.04, 0.05, len]} />
                <meshStandardMaterial color="#7a4b26" />
              </mesh>
            ))}
          </group>
        )
      })}
      <Lantern position={[-1.5, -0.16, 0.6]} />
      <Lantern position={[1.5, -0.16, 0.6]} />
      <Hut position={[-2.8, -0.16, -2.4]} rotationY={0.6} roof="#8c3b2a" />
      <Hut position={[2.9, -0.16, -2.2]} rotationY={-0.6} roof="#3b5c8c" />
      <Hut position={[0.2, -0.16, -4]} roof="#6b4a2a" />
      <group position={[-0.9, -0.16, -1.6]}>
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 2.2, 6]} />
          <meshStandardMaterial color="#3d2716" />
        </mesh>
        <Banner position={[0.22, 0.95, 0]} color="#2f5aa8" height={1} />
      </group>
      <Pine position={[-4, -0.16, -1]} s={1.4} color={p === PALETTES.day ? '#3f6b3a' : '#1f3a2a'} />
      <Pine position={[4.2, -0.16, -1.2]} s={1.6} color={p === PALETTES.day ? '#3f6b3a' : '#1f3a2a'} />
    </group>
  )
}

function Pillar({ position, p, gold = false }: { position: [number, number, number]; p: Palette; gold?: boolean }) {
  const trim = gold ? { color: '#e0b04f', metalness: 0.8, roughness: 0.3 } : { color: p.darkStone, metalness: 0, roughness: 1 }
  return (
    <group position={position}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.2, 0.5]} />
        <meshStandardMaterial {...trim} />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.2, 2.4, 12]} />
        <meshStandardMaterial color={gold ? '#e9e2d4' : p.stone} roughness={gold ? 0.5 : 1} />
      </mesh>
      <mesh position={[0, 2.7, 0]} castShadow>
        <boxGeometry args={[0.5, 0.2, 0.5]} />
        <meshStandardMaterial {...trim} />
      </mesh>
    </group>
  )
}

/** Tier 2: paved courtyard, pillars with banners, crenellated wall, torches. */
function CastleCourtyard({ p }: { p: Palette }) {
  const pillars = [-2.6, -1.3, 1.3, 2.6]
  return (
    <group>
      <mesh position={[0, -0.155, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4, 8]} />
        <meshStandardMaterial color={p.darkStone} roughness={1} />
      </mesh>
      {pillars.map((x) => (
        <group key={x}>
          <Pillar position={[x, -0.16, -1.9]} p={p} />
          <Banner position={[x, 0.9, -1.68]} color="#8c1d24" />
          <Flame position={[x, 2.45, -1.62]} scale={0.8} />
        </group>
      ))}
      <group position={[0, -0.16, -3.4]}>
        <mesh position={[0, 1.4, 0]} receiveShadow castShadow>
          <boxGeometry args={[9, 2.8, 0.5]} />
          <meshStandardMaterial color={p.stone} roughness={1} />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[-4.1 + i * 0.75, 3, 0]} castShadow>
            <boxGeometry args={[0.4, 0.4, 0.5]} />
            <meshStandardMaterial color={p.stone} roughness={1} />
          </mesh>
        ))}
        <mesh position={[0, 1, 0.26]}>
          <planeGeometry args={[1.3, 2]} />
          <meshStandardMaterial color="#3d2716" />
        </mesh>
      </group>
      <pointLight position={[0, 2.2, -1.5]} color="#ff9a40" intensity={2} distance={6} />
    </group>
  )
}

/** Tier 3: red carpet, gold pillars, a throne and golden light shafts. */
function ThroneHall({ p }: { p: Palette }) {
  const shaft = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (shaft.current) shaft.current.children.forEach((c, i) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (p === PALETTES.day ? 0.025 : 0.07) + Math.sin(state.clock.elapsedTime * 0.8 + i) * 0.02)
  })
  return (
    <group>
      <mesh position={[0, -0.155, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial color={p === PALETTES.day ? '#d9d3c7' : '#23202a'} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, -0.075, 2.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.9, 4.6]} />
        <meshStandardMaterial color="#8c1d24" roughness={0.9} />
      </mesh>
      {[-2.4, -1.2, 1.2, 2.4].map((x) => (
        <group key={x}>
          <Pillar position={[x, -0.16, -1.6]} p={p} gold />
          <Banner position={[x, 0.9, -1.38]} color="#4b2a7a" />
        </group>
      ))}
      {[-1.8, 1.8].map((x) => (
        <group key={x} position={[x, -0.16, 0.9]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.14, 0.8, 8]} />
            <meshStandardMaterial color="#e0b04f" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.2, 0.12, 0.12, 12]} />
            <meshStandardMaterial color="#e0b04f" metalness={0.8} roughness={0.3} />
          </mesh>
          <Flame position={[0, 0.86, 0]} scale={1.4} light />
        </group>
      ))}
      <group position={[0, -0.16, -2.4]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[1, 0.5, 0.8]} />
          <meshStandardMaterial color="#e0b04f" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.3, -0.32]} castShadow>
          <boxGeometry args={[1, 1.8, 0.18]} />
          <meshStandardMaterial color="#8c1d24" roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.3, -0.32]}>
          <coneGeometry args={[0.25, 0.35, 4]} />
          <meshStandardMaterial color="#e0b04f" metalness={0.8} roughness={0.3} />
        </mesh>
        {[-0.55, 0.55].map((x) => (
          <mesh key={x} position={[x, 0.7, 0]} castShadow>
            <boxGeometry args={[0.12, 0.5, 0.8]} />
            <meshStandardMaterial color="#e0b04f" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>
      <group ref={shaft}>
        {[-1.3, 0, 1.3].map((x) => (
          <mesh key={x} position={[x * 0.8, 2.2, -0.6]} rotation={[0.25, 0, x * -0.12]}>
            <cylinderGeometry args={[0.25, 0.7, 5, 16, 1, true]} />
            <meshBasicMaterial color="#ffd36b" transparent opacity={0.08} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const SPREAD = 1.3

export function World({ tier, time }: { tier: WorldTier; time: TimeOfDay }) {
  const p = PALETTES[time]
  return (
    <group>
      <SkyDome top={p.skyTop} bottom={p.skyBottom} />
      {time === 'night' ? (
        <>
          <Stars radius={30} depth={8} count={1200} factor={3} fade speed={0.4} />
          <Sparkles count={40} scale={[4, 3, 4]} position={[0, 1.4, 0]} size={2} speed={0.3} color="#e0b04f" />
        </>
      ) : (
        <Sparkles count={30} scale={[5, 3, 5]} position={[0, 1.4, 0]} size={1.4} speed={0.15} color="#ffffff" opacity={0.6} />
      )}

      {/* Stone dais the hero stands on (every tier). */}
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <cylinderGeometry args={[1.1, 1.25, 0.16, 48]} />
        <meshStandardMaterial color={p.stone} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 0.95, 64]} />
        <meshBasicMaterial color="#e0b04f" transparent opacity={time === 'day' ? 0.9 : 0.6} />
      </mesh>
      <mesh position={[0, -0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color={p.ground} roughness={1} />
      </mesh>

      {/* Scenery is authored at 1x and spread out so the hero stays the focus. */}
      <group position={[0, -0.16 + 0.16 * SPREAD, -2]} scale={SPREAD}>
        {tier === 0 && <WildernessCamp p={p} />}
        {tier === 1 && <VillageSquare p={p} />}
        {tier === 2 && <CastleCourtyard p={p} />}
        {tier === 3 && <ThroneHall p={p} />}
      </group>
    </group>
  )
}
