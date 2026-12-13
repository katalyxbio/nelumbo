import type { UpsetSet } from "@/registry/nelumbo/ui/upset-plot"

// Simulated, illustrative: the genes five methods call differentially expressed in one experiment.
// Most agree on a core; each finds some of its own. Deterministic, so the page is the same each load.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const r = rng(7)
const METHODS = ["DESeq2", "edgeR", "limma-voom", "Wilcoxon", "MAST"]
// how strongly a gene is detected decides how many methods find it; each method has its own sensitivity
const SENS = [0.92, 0.9, 0.82, 0.6, 0.55]
const items: string[][] = METHODS.map(() => [])
for (let i = 0; i < 3200; i++) {
  const strength = r() ** 1.6
  const gene = `G${String(i).padStart(5, "0")}`
  const bulk = r() < 0.75
  METHODS.forEach((_, k) => {
    // the bulk methods share a model; the single-cell tests (Wilcoxon, MAST) follow their own
    const s = k < 3 ? (bulk ? strength : strength * 0.6) : bulk ? strength * 0.7 : strength * 1.2
    if (r() < Math.min(0.98, s * SENS[k] * 1.25)) items[k].push(gene)
  })
}
export const METHOD_SETS: UpsetSet[] = METHODS.map((name, k) => ({ name, items: items[k] }))

export const PEAK_SETS: UpsetSet[] = (() => {
  const marks = ["H3K4me3", "H3K27ac", "ATAC", "CTCF"]
  const out: string[][] = marks.map(() => [])
  for (let i = 0; i < 2400; i++) {
    const kind = r()
    const id = `peak${i}`
    if (kind < 0.35) {
      // promoters: open, active, marked
      if (r() < 0.92) out[0].push(id)
      if (r() < 0.8) out[1].push(id)
      if (r() < 0.9) out[2].push(id)
      if (r() < 0.12) out[3].push(id)
    } else if (kind < 0.7) {
      // enhancers
      if (r() < 0.85) out[1].push(id)
      if (r() < 0.75) out[2].push(id)
      if (r() < 0.06) out[0].push(id)
    } else if (kind < 0.88) {
      // insulators
      out[3].push(id)
      if (r() < 0.55) out[2].push(id)
    } else if (r() < 0.6) out[2].push(id)
  }
  return marks.map((name, k) => ({ name, items: out[k] }))
})()
