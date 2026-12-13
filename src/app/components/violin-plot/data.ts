import type { ViolinGroup } from "@/registry/nelumbo/ui/violin-plot"

// Simulated, illustrative. Drawn from a deterministic generator, so the page is the same each load.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const r = rng(11)
const gauss = () => {
  const u = Math.max(1e-9, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}

// ---- single cells: log-normalized expression is zero in most cells that do not express a gene,
// and spread around a level in those that do

export const CELL_TYPES: [string, number][] = [
  ["CD4 naive T", 700],
  ["CD4 memory T", 480],
  ["CD8 T", 330],
  ["NK", 160],
  ["B", 340],
  ["CD14 mono", 480],
  ["FCGR3A mono", 150],
]

// per gene, per cell type: share of cells expressing, mean level, spread
const PROFILE: Record<string, [number, number, number][]> = {
  CD3E: [[0.82, 1.9, 0.5], [0.86, 2.1, 0.55], [0.84, 2.0, 0.5], [0.12, 1.1, 0.4], [0.05, 1.0, 0.3], [0.03, 0.9, 0.3], [0.04, 0.9, 0.3]],
  NKG7: [[0.04, 1.0, 0.4], [0.12, 1.3, 0.5], [0.78, 2.6, 0.7], [0.98, 4.1, 0.6], [0.03, 0.9, 0.3], [0.08, 1.1, 0.4], [0.35, 1.6, 0.5]],
  MS4A1: [[0.03, 0.9, 0.3], [0.04, 1.0, 0.3], [0.02, 0.9, 0.3], [0.03, 0.9, 0.3], [0.88, 2.6, 0.6], [0.02, 0.9, 0.3], [0.03, 0.9, 0.3]],
  LYZ: [[0.35, 1.2, 0.5], [0.4, 1.3, 0.5], [0.3, 1.2, 0.5], [0.3, 1.2, 0.5], [0.45, 1.5, 0.6], [1, 5.2, 0.55], [0.95, 3.6, 0.6]],
}
export const GENES = Object.keys(PROFILE)

export const EXPRESSION: Record<string, ViolinGroup[]> = Object.fromEntries(
  GENES.map((g) => [
    g,
    CELL_TYPES.map(([name, n], ti) => {
      const [p, mu, sd] = PROFILE[g][ti]
      const values = Array.from({ length: n }, () => (r() < p ? Math.max(0.15, mu + sd * gauss()) : 0))
      return { name, values }
    }),
  ])
)

// ---- bulk: VEGFA in six replicates of each condition, normalized counts (thousands)

const reps = (mu: number, sd: number) => Array.from({ length: 6 }, () => Math.round((mu + sd * gauss()) * 100) / 100)
export const VEGFA: ViolinGroup[] = [
  { name: "Normoxia", values: reps(4.2, 0.6) },
  { name: "Hypoxia 6 h", values: reps(7.9, 1.1) },
  { name: "Hypoxia 24 h", values: reps(12.6, 1.6) },
  { name: "24 h + HIF inhibitor", values: reps(5.1, 0.9) },
]

// ---- two conditions per cell type: an interferon-stimulated gene, healthy donors against patients

const ISG: [string, number, number, number, number][] = [
  // cell type, share expressing healthy / patient, level healthy / patient
  ["CD4 T", 0.35, 0.8, 1.3, 2.6],
  ["CD8 T", 0.38, 0.82, 1.3, 2.7],
  ["NK", 0.42, 0.88, 1.4, 2.9],
  ["B", 0.4, 0.9, 1.4, 3.1],
  ["Monocyte", 0.6, 0.98, 1.8, 3.9],
]
export const ISG15: ViolinGroup[] = ISG.flatMap(([name, ph, pc, mh, mc]) => [
  { name, series: "Healthy", values: Array.from({ length: 220 }, () => (r() < ph ? Math.max(0.15, mh + 0.5 * gauss()) : 0)) },
  { name, series: "COVID-19", values: Array.from({ length: 220 }, () => (r() < pc ? Math.max(0.15, mc + 0.65 * gauss()) : 0)) },
])
