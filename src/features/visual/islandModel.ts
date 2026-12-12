import { seededRng } from '../../lib/random'

export type TileKind = 'grass' | 'road' | 'water' | 'sand'

export interface Tile {
  x: number
  z: number
  h: number
  kind: TileKind
}

export interface Prop {
  kind: 'tree' | 'pine' | 'house' | 'rock'
  x: number
  z: number
  h: number
  seed: number
}

export type LandmarkKind = 'school' | 'flagtower' | 'bridge' | 'skyline' | 'monument'

export interface Landmark {
  chapter: number
  kind: LandmarkKind
  x: number
  z: number
  label: string
}

export const LANDMARKS: Landmark[] = [
  { chapter: 0, kind: 'school', x: -3, z: -2, label: 'Nhà Thanh niên' },
  { chapter: 1, kind: 'flagtower', x: 3, z: -3, label: 'Cột cờ Tân Trào' },
  { chapter: 2, kind: 'monument', x: 0, z: 0, label: 'Tượng đài Điện Biên' },
  { chapter: 3, kind: 'bridge', x: -3, z: 3, label: 'Cầu Hiền Lương' },
  { chapter: 4, kind: 'skyline', x: 3, z: 2, label: 'Phố Đổi mới' },
]

const RADII = [3.2, 4.2, 5.2, 6.2, 7.2]

export interface IslandModel {
  tiles: Tile[]
  props: Prop[]
  landmarks: Landmark[]
  radius: number
}

/** Deterministic voxel island for a mastery level and the set of completed chapters. */
export function buildIsland(level: number, doneChapters: ReadonlySet<number>): IslandModel {
  const radius = RADII[Math.max(0, Math.min(4, level))]
  const rng = seededRng(202)
  const tiles: Tile[] = []
  const occupied = new Set<string>()
  const R = Math.ceil(radius) + 1
  const landmarkCells = new Set(LANDMARKS.map((l) => `${l.x},${l.z}`))

  for (let x = -R; x <= R; x++) {
    for (let z = -R; z <= R; z++) {
      const wobble = Math.sin(x * 1.7 + z * 0.9) * 0.6 + Math.cos(z * 1.3 - x * 0.4) * 0.5
      const d = Math.hypot(x * 0.95, z * 1.05) + wobble * 0.5
      const isLandmark = landmarkCells.has(`${x},${z}`)
      if (d > radius && !isLandmark) continue
      let kind: TileKind = 'grass'
      // Main roads: a cross through the centre once the island is big enough.
      if (level >= 1 && (z === 0 || (x === 0 && level >= 2)) && Math.abs(x) + Math.abs(z) <= radius) kind = 'road'
      if (level >= 2 && x <= -1 && x >= -2 && z <= -4 && z >= -5) kind = 'water'
      if (d > radius - 0.8 && kind === 'grass' && rng() < 0.25) kind = 'sand'
      const h = kind === 'grass' && d < radius - 1.5 && rng() < 0.12 ? 2 : 1
      tiles.push({ x, z, h, kind })
      occupied.add(`${x},${z}`)
    }
  }

  const props: Prop[] = []
  const propRng = seededRng(77 + level)
  const density = [0.12, 0.16, 0.18, 0.2, 0.22][level] ?? 0.15
  for (const t of tiles) {
    if (t.kind !== 'grass' || landmarkCells.has(`${t.x},${t.z}`)) continue
    if (Math.abs(t.x) + Math.abs(t.z) <= 1) continue
    const roll = propRng()
    if (roll < density) {
      const r2 = propRng()
      const kind: Prop['kind'] = level >= 2 && r2 < 0.18 ? 'house' : r2 < 0.55 ? 'tree' : r2 < 0.9 ? 'pine' : 'rock'
      props.push({ kind, x: t.x, z: t.z, h: t.h, seed: Math.floor(propRng() * 1000) })
    }
  }

  return { tiles, props, landmarks: LANDMARKS.filter((l) => doneChapters.has(l.chapter)), radius }
}
