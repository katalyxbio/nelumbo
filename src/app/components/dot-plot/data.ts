// Simulated, illustrative: 2,700 blood cells in nine types with fourteen marker genes, from a
// deterministic generator so the page is the same each load. Log-normalized values: zero in a cell
// that does not express a gene, spread around a level in one that does.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const r = rng(23)
const gauss = () => {
  const u = Math.max(1e-9, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}

export const CELL_TYPES: [string, number][] = [
  ["CD4 naive T", 700],
  ["CD4 memory T", 480],
  ["CD8 T", 330],
  ["NK", 160],
  ["B", 340],
  ["CD14 monocyte", 480],
  ["FCGR3A monocyte", 150],
  ["Dendritic", 35],
  ["Platelet", 25],
]

export const GENE_SETS = [
  { label: "T cells", genes: ["CD3E", "IL7R", "CCR7"] },
  { label: "CD8 and NK", genes: ["CD8A", "GZMK", "NKG7", "GNLY"] },
  { label: "B cells", genes: ["MS4A1", "CD79A"] },
  { label: "Myeloid", genes: ["LYZ", "CD14", "FCGR3A", "FCER1A"] },
  { label: "Platelets", genes: ["PPBP"] },
]
export const MARKERS = GENE_SETS.flatMap((s) => s.genes)

// share expressing and level, per cell type, for the genes it expresses; the rest is background
const HIGH: Record<string, Record<string, [number, number]>> = {
  "CD4 naive T": { CD3E: [0.85, 2], IL7R: [0.6, 1.6], CCR7: [0.55, 1.5] },
  "CD4 memory T": { CD3E: [0.86, 2.1], IL7R: [0.75, 2], CCR7: [0.25, 1.2], GZMK: [0.15, 1.2] },
  "CD8 T": { CD3E: [0.84, 2], CD8A: [0.7, 1.9], GZMK: [0.45, 1.8], NKG7: [0.75, 2.4], GNLY: [0.3, 1.6], CCR7: [0.2, 1.1] },
  NK: { NKG7: [0.98, 3.9], GNLY: [0.95, 3.6], FCGR3A: [0.55, 1.6], GZMK: [0.1, 1] },
  B: { MS4A1: [0.85, 2.4], CD79A: [0.9, 2.6], CCR7: [0.15, 1] },
  "CD14 monocyte": { LYZ: [1, 4.8], CD14: [0.55, 1.6], FCER1A: [0.05, 1] },
  "FCGR3A monocyte": { LYZ: [0.95, 3.4], FCGR3A: [0.85, 2.4], NKG7: [0.3, 1.4], CD14: [0.1, 1] },
  Dendritic: { LYZ: [0.98, 3.8], FCER1A: [0.8, 2.4], CD14: [0.1, 1], CD79A: [0.1, 1.2] },
  Platelet: { PPBP: [1, 4.6], LYZ: [0.3, 1.2] },
}

export const CELL_GROUPS: string[] = []
export const EXPRESSION: Record<string, number[]> = Object.fromEntries(MARKERS.map((g) => [g, [] as number[]]))
for (const [type, n] of CELL_TYPES)
  for (let i = 0; i < n; i++) {
    CELL_GROUPS.push(type)
    for (const g of MARKERS) {
      const [p, mu] = HIGH[type][g] ?? [g === "LYZ" ? 0.3 : 0.03, 1]
      EXPRESSION[g].push(r() < p ? Math.max(0.15, mu + 0.45 * gauss()) : 0)
    }
  }
