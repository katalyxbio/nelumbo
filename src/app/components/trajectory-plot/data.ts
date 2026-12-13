import type { Lineage, PseudotimeCell, TrajectoryCell } from "@/registry/nelumbo/ui/trajectory-plot"

// Simulated: blood-cell development, a stem branch that parts for lymphoid cells and then again into
// erythroid and myeloid ones, cells scattered along it in a made-up embedding.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(13)
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())

type Seg = { from: [number, number]; to: [number, number]; t0: number; lineages: string[]; group: (u: number) => string }
const ROOT: [number, number] = [0, 0]
const B1: [number, number] = [1.6, 0.2]
const B2: [number, number] = [3.1, 0]
const len = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1])

const ALL = ["Erythroid", "Myeloid", "Lymphoid"]
const SEGS: Seg[] = [
  { from: ROOT, to: B1, t0: 0, lineages: ALL, group: (u) => (u < 0.55 ? "HSC" : "MPP") },
  { from: B1, to: B2, t0: len(ROOT, B1), lineages: ["Erythroid", "Myeloid"], group: () => "CMP" },
  { from: B1, to: [1.3, 2.3], t0: len(ROOT, B1), lineages: ["Lymphoid"], group: () => "Lymphoid" },
  { from: [1.3, 2.3], to: [1.9, 4.1], t0: len(ROOT, B1) + len(B1, [1.3, 2.3]), lineages: ["Lymphoid"], group: () => "Lymphoid" },
  { from: B2, to: [4.6, 1.3], t0: len(ROOT, B1) + len(B1, B2), lineages: ["Erythroid"], group: (u) => (u < 0.4 ? "MEP" : "Erythroid") },
  { from: [4.6, 1.3], to: [6.1, 2.7], t0: len(ROOT, B1) + len(B1, B2) + len(B2, [4.6, 1.3]), lineages: ["Erythroid"], group: () => "Erythroid" },
  { from: B2, to: [4.7, -0.7], t0: len(ROOT, B1) + len(B1, B2), lineages: ["Myeloid"], group: (u) => (u < 0.4 ? "GMP" : "Myeloid") },
  { from: [4.7, -0.7], to: [6.4, -1.3], t0: len(ROOT, B1) + len(B1, B2) + len(B2, [4.7, -0.7]), lineages: ["Myeloid"], group: () => "Myeloid" },
]

const raw: TrajectoryCell[] = []
for (const s of SEGS) {
  const L = len(s.from, s.to)
  const n = Math.round(L * 260)
  for (let k = 0; k < n; k++) {
    const u = rand()
    raw.push({
      x: s.from[0] + (s.to[0] - s.from[0]) * u + gauss() * 0.17,
      y: s.from[1] + (s.to[1] - s.from[1]) * u + gauss() * 0.17,
      pseudotime: s.t0 + L * u,
      group: s.group(u),
      lineages: s.lineages,
    })
  }
}
const tmax = Math.max(...raw.map((c) => c.pseudotime!))
export const CELLS: TrajectoryCell[] = raw.map((c, i) => ({ ...c, pseudotime: Math.round((c.pseudotime! / tmax) * 1000) / 1000, id: `Cell ${i + 1}` }))

export const LINEAGES: Lineage[] = [
  { name: "Erythroid", points: [ROOT, B1, B2, [4.6, 1.3], [6.1, 2.7]], color: "red" },
  { name: "Myeloid", points: [ROOT, B1, B2, [4.7, -0.7], [6.4, -1.3]], color: "amber" },
  { name: "Lymphoid", points: [ROOT, B1, [1.3, 2.3], [1.9, 4.1]], color: "blue" },
]
export const BRANCHES: [number, number][] = [B1, B2]

const sig = (x: number) => 1 / (1 + Math.exp(-x))
/** GATA1 along each lineage: switched on as cells commit to the erythroid fate. */
export const GATA1: PseudotimeCell[] = CELLS.flatMap((c) =>
  (c.lineages ?? []).map((lineage) => {
    const t = c.pseudotime!
    const mean = lineage === "Erythroid" ? 0.3 + 3.2 * sig((t - 0.55) * 14) : lineage === "Myeloid" ? 0.3 + 0.9 * sig((t - 0.45) * 18) * (1 - sig((t - 0.7) * 14)) : 0.3 * (1 - t)
    return { pseudotime: t, value: Math.max(0, mean + gauss() * 0.35), lineage }
  })
)
