import type { CompositionSample } from "@/registry/nelumbo/ui/composition-plot"

// Simulated: blood immune cells from single-cell runs of healthy donors and patients with severe infection,
// monocytes up and T and NK cells down in the patients, cell counts drawn around made-up shares.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(31)

const HEALTHY: Record<string, number> = { "CD4 T": 0.34, "CD8 T": 0.16, NK: 0.1, B: 0.11, "CD14 mono": 0.17, "CD16 mono": 0.05, DC: 0.02, Platelet: 0.01 }
const SEVERE: Record<string, number> = { "CD4 T": 0.2, "CD8 T": 0.09, NK: 0.05, B: 0.13, "CD14 mono": 0.34, "CD16 mono": 0.03, DC: 0.01, Platelet: 0.06 }

function donor(name: string, group: string, base: Record<string, number>): CompositionSample {
  const n = 3000 + Math.floor(rand() * 3500)
  const w = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v * Math.exp((rand() - 0.5) * 0.5)]))
  const t = Object.values(w).reduce((a, b) => a + b, 0)
  return { name, group, counts: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Math.round((v / t) * n)])) }
}

export const SAMPLES: CompositionSample[] = [
  ...["H1", "H2", "H3", "H4", "H5"].map((n) => donor(n, "Healthy", HEALTHY)),
  ...["S1", "S2", "S3", "S4", "S5", "S6"].map((n) => donor(n, "Severe", SEVERE)),
]
export const CATEGORIES = ["CD4 T", "CD8 T", "NK", "B", "CD14 mono", "CD16 mono", "DC", "Platelet"]
