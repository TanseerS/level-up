import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const COUNT = 160
const DURATION = 2.6

export type BurstEvent = { id: number; big: boolean }

/** Golden sparks spiralling up around the hero, plus a light pillar for big moments. */
export function Burst({ event }: { event: BurstEvent | null }) {
  const points = useRef<THREE.Points>(null)
  const pillar = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  const start = useRef<number | null>(null)

  const { geometry, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))
    const s = Array.from({ length: COUNT }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 0.35 + Math.random() * 0.45,
      speed: 0.5 + Math.random() * 1.1,
      spin: (Math.random() - 0.5) * 3,
      delay: Math.random() * 0.5,
    }))
    return { geometry: g, seeds: s }
  }, [])

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#ffd36b',
        size: 0.05,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  useEffect(() => {
    if (event) start.current = null // restart on the next frame
  }, [event])

  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])

  useFrame((state) => {
    if (!event || !points.current) return
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - start.current
    const active = t < DURATION
    points.current.visible = active
    if (pillar.current) pillar.current.visible = active && event.big
    if (light.current) light.current.intensity = active ? Math.max(0, 1 - t / DURATION) * (event.big ? 3 : 1.5) : 0
    if (!active) return

    const pos = geometry.attributes.position as THREE.BufferAttribute
    const n = event.big ? COUNT : COUNT / 3
    for (let i = 0; i < COUNT; i++) {
      const s = seeds[i]
      const life = Math.max(0, t - s.delay)
      if (i >= n || life <= 0) {
        pos.setXYZ(i, 0, -10, 0)
        continue
      }
      const a = s.angle + life * s.spin
      const r = s.radius * (1 - life * 0.15)
      pos.setXYZ(i, Math.cos(a) * r, 0.05 + life * s.speed, Math.sin(a) * r)
    }
    pos.needsUpdate = true
    material.opacity = Math.min(1, t * 4) * Math.max(0, 1 - t / DURATION)
    material.size = event.big ? 0.06 : 0.04

    if (pillar.current) {
      const m = pillar.current.material as THREE.MeshBasicMaterial
      m.opacity = 0.16 * Math.sin(Math.min(1, t / DURATION) * Math.PI)
      pillar.current.scale.set(1 + t * 0.2, 1, 1 + t * 0.2)
    }
  })

  return (
    <group>
      <points ref={points} geometry={geometry} material={material} visible={false} frustumCulled={false} />
      <mesh ref={pillar} position={[0, 1.6, 0]} visible={false}>
        <cylinderGeometry args={[0.55, 0.75, 3.2, 32, 1, true]} />
        <meshBasicMaterial color="#ffd36b" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <pointLight ref={light} position={[0, 1.2, 0.6]} color="#ffd36b" intensity={0} distance={4} />
    </group>
  )
}
