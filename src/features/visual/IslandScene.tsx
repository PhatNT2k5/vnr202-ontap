import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { cssVar, useTheme } from '../theme/theme'
import { buildIsland, type Landmark, type Prop, type Tile } from './islandModel'

export interface IslandSceneProps {
  level: number
  done: number[]
  fresh: number[]
  animate: boolean
  running: boolean
  onGrown?: (chapter: number) => void
}

interface Palette {
  grass: string
  grassSide: string
  grassDeep: string
  dirt: string
  road: string
  water: string
  sand: string
  sign: string
  roof: string
  wall: string
  glass: string
  bg: string
}

function readPalette(): Palette {
  return {
    grass: cssVar('--grass-top', '#8cc63f'),
    grassSide: cssVar('--grass-side', '#6aa834'),
    grassDeep: cssVar('--grass-deep', '#4e8a2a'),
    dirt: cssVar('--dirt', '#8b5a3c'),
    road: cssVar('--road', '#d6cfbf'),
    water: cssVar('--water', '#9fd6ea'),
    sand: '#e9d9a6',
    sign: cssVar('--sign', '#f6c343'),
    roof: cssVar('--roof', '#e8613c'),
    wall: '#f1ead9',
    glass: '#bfe3f2',
    bg: cssVar('--canvas', '#f3f6ee'),
  }
}

const TOP = 0.28

function Ground({ tiles, p }: { tiles: Tile[]; p: Palette }) {
  const top = useRef<THREE.InstancedMesh>(null)
  const body = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    tiles.forEach((t, i) => {
      const bodyH = t.h - TOP + 0.6
      m.compose(new THREE.Vector3(t.x, (t.h - TOP) / 2 - 0.3, t.z), new THREE.Quaternion(), new THREE.Vector3(1, bodyH, 1))
      body.current?.setMatrixAt(i, m)
      const y = t.kind === 'water' ? t.h - TOP - 0.12 : t.h - TOP / 2
      m.compose(new THREE.Vector3(t.x, y, t.z), new THREE.Quaternion(), new THREE.Vector3(1, TOP, 1))
      top.current?.setMatrixAt(i, m)
      c.set(t.kind === 'road' ? p.road : t.kind === 'water' ? p.water : t.kind === 'sand' ? p.sand : (t.x + t.z) % 2 === 0 ? p.grass : p.grassSide)
      top.current?.setColorAt(i, c)
    })
    if (top.current) {
      top.current.instanceMatrix.needsUpdate = true
      if (top.current.instanceColor) top.current.instanceColor.needsUpdate = true
    }
    if (body.current) body.current.instanceMatrix.needsUpdate = true
  }, [tiles, p])
  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, tiles.length]} castShadow receiveShadow>
        <boxGeometry args={[0.98, 1, 0.98]} />
        <meshLambertMaterial color={p.dirt} />
      </instancedMesh>
      <instancedMesh ref={top} args={[undefined, undefined, tiles.length]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshLambertMaterial color="#ffffff" />
      </instancedMesh>
    </>
  )
}

function Box({ pos, size, color }: { pos: [number, number, number]; size: [number, number, number]; color: string }) {
  return (
    <mesh position={pos} castShadow>
      <boxGeometry args={size} />
      <meshLambertMaterial color={color} />
    </mesh>
  )
}

function PropMesh({ prop, p }: { prop: Prop; p: Palette }) {
  const y = prop.h
  switch (prop.kind) {
    case 'tree':
      return (
        <group position={[prop.x, y, prop.z]}>
          <Box pos={[0, 0.2, 0]} size={[0.14, 0.4, 0.14]} color={p.dirt} />
          <Box pos={[0, 0.55, 0]} size={[0.5, 0.4, 0.5]} color={p.grassDeep} />
          <Box pos={[0, 0.85, 0]} size={[0.32, 0.28, 0.32]} color={p.grass} />
        </group>
      )
    case 'pine':
      return (
        <group position={[prop.x, y, prop.z]}>
          <Box pos={[0, 0.12, 0]} size={[0.12, 0.24, 0.12]} color={p.dirt} />
          <mesh position={[0, 0.6, 0]} castShadow rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.32, 0.8, 4]} />
            <meshLambertMaterial color={p.grassDeep} />
          </mesh>
        </group>
      )
    case 'house':
      return (
        <group position={[prop.x, y, prop.z]} rotation={[0, (prop.seed % 4) * (Math.PI / 2), 0]}>
          <Box pos={[0, 0.22, 0]} size={[0.55, 0.44, 0.45]} color={p.wall} />
          <mesh position={[0, 0.58, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.46, 0.3, 4]} />
            <meshLambertMaterial color={prop.seed % 2 ? p.roof : p.sign} />
          </mesh>
        </group>
      )
    default:
      return <Box pos={[prop.x, y + 0.1, prop.z]} size={[0.3, 0.2, 0.25]} color="#a3a59b" />
  }
}

function LandmarkMesh({ l, p }: { l: Landmark; p: Palette }) {
  switch (l.kind) {
    case 'school':
      return (
        <>
          <Box pos={[0, 0.35, 0]} size={[0.92, 0.7, 0.7]} color={p.wall} />
          <Box pos={[0, 0.74, 0]} size={[0.96, 0.08, 0.74]} color={p.roof} />
          <Box pos={[0, 0.25, 0.36]} size={[0.24, 0.5, 0.04]} color={p.dirt} />
          <Box pos={[0.3, 0.98, 0]} size={[0.06, 0.4, 0.06]} color="#666" />
          <Box pos={[0.3, 1.1, 0.16]} size={[0.04, 0.22, 0.34]} color={p.sign} />
        </>
      )
    case 'flagtower':
      return (
        <>
          <Box pos={[0, 0.2, 0]} size={[0.9, 0.4, 0.9]} color="#b9a98a" />
          <Box pos={[0, 0.55, 0]} size={[0.62, 0.3, 0.62]} color="#c9b999" />
          <Box pos={[0, 1.05, 0]} size={[0.34, 0.7, 0.34]} color="#d8c9a8" />
          <Box pos={[0, 1.8, 0]} size={[0.05, 0.8, 0.05]} color="#555" />
          <Box pos={[0.26, 2.0, 0]} size={[0.48, 0.32, 0.02]} color="#da251d" />
          <Box pos={[0.26, 2.0, 0.015]} size={[0.12, 0.12, 0.01]} color="#ffde00" />
        </>
      )
    case 'bridge':
      return (
        <>
          <Box pos={[0, 0.5, 0]} size={[1.0, 0.1, 0.5]} color="#d0463b" />
          <Box pos={[-0.42, 0.25, 0]} size={[0.12, 0.5, 0.12]} color="#d0463b" />
          <Box pos={[0.42, 0.25, 0]} size={[0.12, 0.5, 0.12]} color="#d0463b" />
          <Box pos={[0, 0.82, 0.22]} size={[1.0, 0.05, 0.04]} color="#d0463b" />
          <Box pos={[0, 0.82, -0.22]} size={[1.0, 0.05, 0.04]} color="#d0463b" />
        </>
      )
    case 'skyline':
      return (
        <>
          <Box pos={[-0.22, 0.9, -0.15]} size={[0.38, 1.8, 0.38]} color={p.glass} />
          <Box pos={[0.22, 0.6, 0.18]} size={[0.34, 1.2, 0.34]} color={p.wall} />
          <Box pos={[0.25, 0.4, -0.25]} size={[0.3, 0.8, 0.3]} color="#9fb7c4" />
          <Box pos={[-0.42, 1.4, 0.3]} size={[0.05, 2.8, 0.05]} color={p.sign} />
          <Box pos={[-0.1, 2.75, 0.3]} size={[0.75, 0.05, 0.05]} color={p.sign} />
        </>
      )
    case 'monument':
      return (
        <>
          <Box pos={[0, 0.12, 0]} size={[0.9, 0.24, 0.9]} color="#c8c3b4" />
          <Box pos={[0, 0.32, 0]} size={[0.6, 0.16, 0.6]} color="#d7d2c3" />
          <Box pos={[0, 1.0, 0]} size={[0.26, 1.2, 0.26]} color="#e9e4d6" />
          <Box pos={[0, 1.68, 0]} size={[0.16, 0.16, 0.16]} color={p.sign} />
        </>
      )
  }
}

function Grow({ active, children, onDone }: { active: boolean; children: ReactNode; onDone: () => void }) {
  const ref = useRef<THREE.Group>(null)
  const t = useRef(active ? 0 : 1)
  const reported = useRef(!active)
  useFrame((_s, dt) => {
    if (!ref.current) return
    if (t.current < 1) {
      t.current = Math.min(1, t.current + dt / 1.4)
      const e = 1 - Math.pow(1 - t.current, 3)
      ref.current.scale.set(1, Math.max(0.001, e), 1)
    } else if (!reported.current) {
      reported.current = true
      onDone()
    }
  })
  return (
    <group ref={ref} scale={[1, active ? 0.001 : 1, 1]}>
      {children}
    </group>
  )
}

function Island({ level, done, fresh, animate, onGrown }: Omit<IslandSceneProps, 'running'>) {
  const theme = useTheme()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const p = useMemo(readPalette, [theme])
  const model = useMemo(() => buildIsland(level, new Set(done)), [level, done])
  const group = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!animate || !group.current) return
    group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.12) * 0.35
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.06
  })
  const tileH = (x: number, z: number) => model.tiles.find((t) => t.x === x && t.z === z)?.h ?? 1
  return (
    <group ref={group}>
      <Ground tiles={model.tiles} p={p} />
      {model.props.map((pr, i) => (
        <PropMesh key={i} prop={pr} p={p} />
      ))}
      {model.landmarks.map((l) => (
        <group key={l.chapter} position={[l.x, tileH(l.x, l.z), l.z]}>
          <Grow active={animate && fresh.includes(l.chapter)} onDone={() => onGrown?.(l.chapter)}>
            <LandmarkMesh l={l} p={p} />
          </Grow>
        </group>
      ))}
    </group>
  )
}

/** Aim the isometric camera before the first frame; needed when frameloop is 'demand'. */
function CameraRig() {
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  useLayoutEffect(() => {
    camera.lookAt(0, 0.5, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, invalidate])
  return null
}

export default function IslandScene(props: IslandSceneProps) {
  const [zoom] = useState(() => 44 - props.level * 4.5)
  return (
    <Canvas
      orthographic
      shadows
      dpr={[1, 2]}
      frameloop={props.running ? 'always' : 'demand'}
      camera={{ position: [14, 12, 14], zoom, near: -50, far: 100 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
      aria-hidden
    >
      <ambientLight intensity={1.05} />
      <directionalLight position={[8, 14, 4]} intensity={1.5} castShadow shadow-mapSize={[1024, 1024]}>
        <orthographicCamera attach="shadow-camera" args={[-10, 10, 10, -10, 0.5, 40]} />
      </directionalLight>
      <hemisphereLight args={['#ffffff', '#6aa834', 0.35]} />
      <CameraRig />
      <Island {...props} />
    </Canvas>
  )
}
