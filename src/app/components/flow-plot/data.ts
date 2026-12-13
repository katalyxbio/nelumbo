import type { FlowGate } from "@/registry/nelumbo/ui/flow-plot"

// Simulated: populations drawn as Gaussian clouds, fluorescence in arcsinh space (cofactor 150).

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Pop = { share: number; mx: number; my: number; sx: number; sy: number; rho?: number }

function cloud(n: number, pops: Pop[], seed: number, map: (v: number) => number) {
  const rand = mulberry32(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  const total = pops.reduce((s, p) => s + p.share, 0)
  for (let i = 0; i < n; i++) {
    let u = rand() * total
    const p = pops.find((q) => (u -= q.share) < 0) ?? pops[pops.length - 1]
    const a = gauss()
    const b = gauss()
    const r = p.rho ?? 0
    x[i] = map(p.mx + p.sx * a)
    y[i] = map(p.my + p.sy * (r * a + Math.sqrt(1 - r * r) * b))
  }
  return { x, y }
}

const sinh = (t: number) => Math.sinh(t) * 150

/** CD3+ T cells: CD4 against CD8. */
export const TCELLS = cloud(
  20000,
  [
    { share: 58, mx: 4.6, my: 0.3, sx: 0.32, sy: 0.55 },
    { share: 30, mx: 0.4, my: 4.9, sx: 0.6, sy: 0.38 },
    { share: 9, mx: 0.2, my: 0.2, sx: 0.55, sy: 0.55 },
    { share: 3, mx: 4.3, my: 4.5, sx: 0.35, sy: 0.4 },
  ],
  4,
  sinh
)
export const TCELL_GATES: FlowGate[] = [{ kind: "quadrant", x: 600, y: 700, names: ["CD8", "CD4 CD8", "CD4", "Neither"] }]

/** White blood cells: forward against side scatter, linear. */
export const SCATTER = cloud(
  20000,
  [
    { share: 34, mx: 62000, my: 16000, sx: 7000, sy: 4500, rho: 0.3 },
    { share: 9, mx: 98000, my: 42000, sx: 9000, sy: 9000, rho: 0.2 },
    { share: 45, mx: 118000, my: 132000, sx: 13000, sy: 26000, rho: 0.35 },
    { share: 12, mx: 18000, my: 9000, sx: 9000, sy: 6000 },
  ],
  9,
  (v) => Math.max(0, v)
)
export const SCATTER_GATES: FlowGate[] = [
  { kind: "polygon", name: "Lymphocytes", points: [[45000, 3000], [80000, 3000], [86000, 22000], [74000, 32000], [48000, 28000], [40000, 14000]], color: "blue" },
  { kind: "polygon", name: "Monocytes", points: [[80000, 30000], [118000, 30000], [124000, 58000], [86000, 62000]], color: "green" },
  { kind: "polygon", name: "Granulocytes", points: [[90000, 70000], [150000, 75000], [158000, 215000], [100000, 215000]], color: "orange" },
]
