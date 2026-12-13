import type { SyntenyBlock, SyntenyGenome } from "@/registry/nelumbo/ui/synteny-plot"

// Simulated: two related genomes. B keeps A's chromosome 1 but for an inversion, fuses A's 2 and 5,
// and swaps the ends of A's 3 and 4 (a reciprocal translocation). Blocks of a few Mb with small gaps.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(6)
const Mb = 1e6

export const A: SyntenyGenome = {
  name: "Species A",
  chromosomes: [
    { name: "1", length: 120 * Mb },
    { name: "2", length: 95 * Mb },
    { name: "3", length: 80 * Mb },
    { name: "4", length: 62 * Mb },
    { name: "5", length: 40 * Mb },
  ],
}

// each B chromosome as pieces of A: [chromosome, start, end, strand]
type Piece = [string, number, number, "+" | "-"]
const PLAN: [string, Piece[]][] = [
  ["1", [["1", 0, 45 * Mb, "+"], ["1", 45 * Mb, 78 * Mb, "-"], ["1", 78 * Mb, 120 * Mb, "+"]]],
  ["2", [["2", 0, 95 * Mb, "+"], ["5", 0, 40 * Mb, "-"]]],
  ["3", [["3", 0, 50 * Mb, "+"], ["4", 36 * Mb, 62 * Mb, "+"]]],
  ["4", [["4", 0, 36 * Mb, "+"], ["3", 50 * Mb, 80 * Mb, "+"]]],
]

const blocks: SyntenyBlock[] = []
const lengths: { name: string; length: number }[] = []
for (const [bChr, pieces] of PLAN) {
  let bPos = 0
  for (const [aChr, s, e, strand] of pieces) {
    const L = e - s
    let at = 0
    while (at < L) {
      const size = Math.min(L - at, (1.5 + rand() * 3.5) * Mb)
      const gapB = rand() * 0.4 * Mb
      // where in B this stretch of A lands: forward, or read from the far end of the piece
      const b0 = strand === "+" ? bPos + at : bPos + (L - at - size)
      blocks.push({ a: aChr, aStart: s + at, aEnd: s + at + size * 0.92, b: bChr, bStart: b0 + gapB * 0.3, bEnd: b0 + size * 0.92, strand: rand() < 0.04 ? (strand === "+" ? "-" : "+") : strand })
      at += size
    }
    bPos += L
  }
  lengths.push({ name: bChr, length: bPos })
}

export const B: SyntenyGenome = { name: "Species B", chromosomes: lengths }
export const BLOCKS = blocks
