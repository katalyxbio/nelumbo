import type { CoverageSample } from "@/registry/nelumbo/ui/gene-body-coverage"

// Simulated: RSeQC-style profiles over 100 percentiles of the gene body for intact RNA (RIN 9 or so),
// which covers it evenly with a dip at both ends, and degraded RNA, which piles up at the 3′ end.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(8)

function profile(decay: number, reads: number) {
  // decay: how fast coverage falls toward the 5′ end (0 is intact)
  return Array.from({ length: 100 }, (_, i) => {
    const x = i / 99
    const ends = (1 - Math.exp(-x * 18)) * (1 - Math.exp(-(1 - x) * 25))
    const bias = Math.exp(-decay * (1 - x))
    return Math.round(reads * ends * bias * (1 + (rand() - 0.5) * 0.018))
  })
}

export const SAMPLES: CoverageSample[] = [
  ...[0.05, 0.12, 0.08, 0.2].map((d, i) => ({ name: `Ctrl ${i + 1}`, group: "RIN 9", coverage: profile(d, 40000 + rand() * 20000) })),
  ...[0.9, 1.6, 1.2].map((d, i) => ({ name: `FFPE ${i + 1}`, group: "RIN 4", coverage: profile(d, 30000 + rand() * 20000) })),
  { name: "FFPE 4", group: "RIN 2", coverage: profile(2.6, 25000) },
]
