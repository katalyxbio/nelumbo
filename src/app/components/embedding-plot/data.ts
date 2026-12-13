import type { EmbeddingPoint } from "@/registry/nelumbo/ui/embedding-plot"

// Simulated, illustrative: 2,700 blood cells laid out the way a UMAP of PBMCs usually falls, with the
// expression of four marker genes. Drawn from a deterministic generator, so the page is the same each load.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const r = rng(5)
const gauss = () => {
  const u = Math.max(1e-9, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}

// name, centre, spread along and across, angle, count, bend (a crescent)
const TYPES: [string, number, number, number, number, number, number, number][] = [
  ["CD4 naive T", -4.2, 2.6, 1.5, 0.75, 0.4, 700, 0.12],
  ["CD4 memory T", -2.2, 4.4, 1.3, 0.7, -0.5, 480, -0.1],
  ["CD8 T", -0.6, 1.6, 1.25, 0.65, 1.2, 330, 0.1],
  ["NK", 1.2, 3.9, 0.95, 0.55, 0.9, 160, 0],
  ["B", -7.2, -3.2, 1.15, 0.7, 1.1, 340, 0.15],
  ["CD14 monocyte", 5.6, -2.2, 1.6, 0.85, -0.3, 480, -0.12],
  ["FCGR3A monocyte", 8.2, -0.4, 0.9, 0.5, 0.6, 150, 0],
  ["Dendritic", 4.2, -5.1, 0.55, 0.35, 0, 35, 0],
  ["Platelet", -0.5, -7.6, 0.35, 0.25, 0, 25, 0],
]
export const CELL_TYPES = TYPES.map((t) => t[0])

export const CELLS: EmbeddingPoint[] = TYPES.flatMap(([group, x, y, a, b, ang, n, bend]) =>
  Array.from({ length: n }, (_, i) => {
    const u = gauss() * a
    const v = gauss() * b + bend * u * u
    return {
      id: `${group}-${i}`,
      group,
      x: Math.round((x + u * Math.cos(ang) - v * Math.sin(ang)) * 1000) / 1000,
      y: Math.round((y + u * Math.sin(ang) + v * Math.cos(ang)) * 1000) / 1000,
    }
  })
)

// log1p expression: [share of cells expressing, mean when expressing] per cell type
const MARKERS: Record<string, Partial<Record<string, [number, number]>>> = {
  CD3E: { "CD4 naive T": [0.85, 2.2], "CD4 memory T": [0.88, 2.4], "CD8 T": [0.86, 2.3], NK: [0.12, 1.0] },
  MS4A1: { B: [0.9, 2.6] },
  LYZ: { "CD14 monocyte": [0.99, 4.2], "FCGR3A monocyte": [0.9, 3.0], Dendritic: [0.95, 3.4], B: [0.08, 0.9] },
  NKG7: { NK: [0.97, 3.6], "CD8 T": [0.55, 2.0], "FCGR3A monocyte": [0.3, 1.0] },
}
export const GENES = Object.keys(MARKERS)
export const EXPRESSION: Record<string, Float32Array> = Object.fromEntries(
  GENES.map((g) => [
    g,
    Float32Array.from(CELLS, (c) => {
      const [p, mu] = MARKERS[g][c.group!] ?? [0.03, 0.7]
      return r() < p ? Math.max(0.1, mu + gauss() * 0.55) : 0
    }),
  ])
)

// A PCA of twelve bulk samples: three treatments, four replicates, with the variance each component explains.
export const PCA_SAMPLES: EmbeddingPoint[] = [
  ["Control", -14, 2, 3],
  ["Drug A", 9, 9, 3],
  ["Drug B", 7, -11, 3],
].flatMap(([group, x, y, s]) =>
  Array.from({ length: 4 }, (_, i) => ({ id: `${group} ${i + 1}`, group: group as string, x: (x as number) + gauss() * (s as number), y: (y as number) + gauss() * (s as number) }))
)
