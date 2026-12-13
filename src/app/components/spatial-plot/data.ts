import type { SpatialSpot } from "@/registry/nelumbo/ui/spatial-plot"

// Simulated: a hexagonal array of 55 µm spots 100 µm apart over a section of cortex, its layers running in from the edge.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rand = mulberry32(21)
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())

const LAYERS: [number, string][] = [
  [0.93, "Layer 1"],
  [0.81, "Layer 2/3"],
  [0.72, "Layer 4"],
  [0.6, "Layer 5"],
  [0.47, "Layer 6"],
  [-1, "White matter"],
]

function section() {
  const out: (SpatialSpot & { depth: number })[] = []
  const R = 3000
  const cx = 3300
  const cy = 3100
  const dy = 100 * Math.sin(Math.PI / 3)
  for (let row = 0; row < 72; row++)
    for (let col = 0; col < 68; col++) {
      const x = col * 100 + (row % 2 ? 50 : 0)
      const y = row * dy
      const th = Math.atan2(y - cy, x - cx)
      const edge = R * (1 + 0.12 * Math.sin(3 * th + 0.6) + 0.06 * Math.cos(5 * th) - 0.1 * Math.max(0, Math.sin(th)))
      const rho = Math.hypot(x - cx, y - cy) / edge
      if (rho > 1) continue
      const depth = rho + gauss() * 0.018
      const group = LAYERS.find(([t]) => depth > t)![1]
      out.push({ x, y, group, id: `Spot ${row + 1}×${col + 1}`, depth })
    }
  return out
}

const RAW = section()
export const DOMAINS: SpatialSpot[] = RAW.map(({ x, y, group, id }) => ({ x, y, group, id }))

/** MBP, a myelin gene: high in the white matter, falling off through layer 6. */
export const MBP: SpatialSpot[] = RAW.map(({ x, y, id, depth }) => ({
  x,
  y,
  id,
  value: Math.max(0, 4.2 / (1 + Math.exp((depth - 0.47) / 0.035)) + 0.25 + gauss() * 0.35),
}))
