import type { GeneModelTranscript } from "@/registry/nelumbo/ui/gene-model"
import type { SashimiCoverage, SashimiJunction, SashimiSample } from "@/registry/nelumbo/ui/sashimi-plot"

// SMN2's canonical transcript, from Ensembl (GRCh38, chr5, plus strand). Ensembl splits the
// classic exon 2 into 2a and 2b, so the classic exon 7, the one SMN2 skips, is its exon 8.
export const SMN2_203: GeneModelTranscript = {
  id: "ENST00000380743",
  name: "SMN2-203",
  description: "canonical",
  strand: "+",
  canonical: true,
  cds: { start: 70049686, end: 70076571 },
  exons: [
    { start: 70049669, end: 70049766 },
    { start: 70063415, end: 70063486 },
    { start: 70065965, end: 70066084 },
    { start: 70066934, end: 70067134 },
    { start: 70067294, end: 70067446 },
    { start: 70069235, end: 70069330 },
    { start: 70070641, end: 70070751 },
    { start: 70076521, end: 70076574 },
    { start: 70077019, end: 70077595 },
  ],
}

/** The classic exon 7, Ensembl's exon 8. */
export const SMN2_EXON7 = SMN2_203.exons[7]

// Reads are simulated (illustrative): a deterministic generator, so the page is the same on every load.
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function simulate(id: string, name: string, group: string, seed: number, depth: number, inclusion: number): SashimiSample {
  const r = rng(seed)
  const exons = SMN2_203.exons
  const lo = exons[0].start
  const hi = exons[exons.length - 1].end
  const BIN = 4
  const coverage: SashimiCoverage[] = []
  for (let p = lo; p <= hi; p += BIN) {
    const e = exons.findIndex((x) => p + BIN - 1 >= x.start && p <= x.end)
    let v: number
    if (e >= 0) {
      const ex = exons[e]
      const edge = Math.min(p - ex.start, ex.end - p)
      const level = e === 7 ? inclusion : 1
      // a gentle 3' rise, and fewer reads where they would have to cross into an intron
      const shape = (0.78 + 0.3 * (e / exons.length)) * Math.min(1, 0.62 + edge / 70)
      v = depth * level * shape * (1 + 0.09 * Math.sin(p / 41 + seed) + 0.05 * Math.sin(p / 13 + seed * 3) + 0.03 * (r() - 0.5))
    } else v = depth * (0.015 + 0.02 * r())
    coverage.push({ start: p, end: Math.min(hi, p + BIN - 1), value: Math.round(v) })
  }
  const junctions: SashimiJunction[] = []
  const spliced = depth * 0.55
  for (let i = 0; i < exons.length - 1; i++) {
    const a = exons[i]
    const b = exons[i + 1]
    if (i === 6) continue // exon 7 (classic 6) to 8 and 8 to 9 depend on inclusion
    if (i === 7) continue
    junctions.push({ start: a.end + 1, end: b.start - 1, count: Math.round(spliced * (0.85 + 0.3 * r())) })
  }
  const inc = (k: number) => Math.round(spliced * inclusion * (0.88 + 0.24 * r()) * k)
  junctions.push({ start: exons[6].end + 1, end: exons[7].start - 1, count: inc(1) })
  junctions.push({ start: exons[7].end + 1, end: exons[8].start - 1, count: inc(1) })
  junctions.push({ start: exons[6].end + 1, end: exons[8].start - 1, count: Math.round(spliced * (1 - inclusion) * (0.88 + 0.24 * r())) })
  // a rare skip of exon 5 (classic 5), the kind minCount filters
  junctions.push({ start: exons[4].end + 1, end: exons[6].start - 1, count: 2 + Math.floor(r() * 4) })
  return { id, name, group, coverage, junctions: junctions.sort((a, b) => a.start - b.start) }
}

export const SMN2_SAMPLES: SashimiSample[] = [
  simulate("u1", "Fibroblasts 1", "Untreated", 11, 260, 0.22),
  simulate("u2", "Fibroblasts 2", "Untreated", 23, 220, 0.27),
  simulate("t1", "Fibroblasts 3", "Splicing modifier", 37, 240, 0.74),
  simulate("t2", "Fibroblasts 4", "Splicing modifier", 41, 280, 0.69),
]
