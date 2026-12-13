import { GRCH38_LENGTHS, type CNPoint, type CNSegment } from "@/registry/nelumbo/ui/copy-number-plot"

// Simulated, illustrative: a tumour at 70% purity against its matched normal. A gain of 1q, an
// amplification on 8q around MYC, loss of 17p (TP53), a homozygous deletion of CDKN2A on 9p21, copy-neutral
// LOH of 13q and a loss of 4. Bins of the log2 ratio and heterozygous-or-not SNP B-allele frequencies.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
const r = rng(13)
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r())

export const PURITY = 0.7
// copy number and B-allele copies of each event; everything else is 2 copies, 1 B
const EVENTS: { chr: string; start: number; end: number; cn: number; b: number }[] = [
  { chr: "1", start: 145_000_000, end: 248_900_000, cn: 3, b: 1 },
  { chr: "4", start: 0, end: 190_200_000, cn: 1, b: 0 },
  { chr: "8", start: 101_000_000, end: 145_100_000, cn: 3, b: 1 },
  { chr: "8", start: 125_000_000, end: 130_500_000, cn: 7, b: 2 },
  { chr: "9", start: 21_800_000, end: 22_300_000, cn: 0, b: 0 },
  { chr: "13", start: 18_500_000, end: 114_300_000, cn: 2, b: 0 },
  { chr: "17", start: 0, end: 24_000_000, cn: 1, b: 0 },
]

const ratio = (cn: number) => Math.log2((PURITY * cn + (1 - PURITY) * 2) / 2)
const bafOf = (cn: number, b: number) => (PURITY * b + (1 - PURITY)) / (PURITY * cn + (1 - PURITY) * 2)

export const POINTS: CNPoint[] = []
export const SEGMENTS: CNSegment[] = []
for (const [chr, len] of Object.entries(GRCH38_LENGTHS)) {
  const here = EVENTS.filter((e) => e.chr === chr)
  // breakpoints, and the state of each stretch between them (a nested event wins)
  const cuts = [...new Set([0, len, ...here.flatMap((e) => [e.start, Math.min(e.end, len)])])].sort((a, b) => a - b)
  for (let k = 0; k < cuts.length - 1; k++) {
    const a = cuts[k]
    const b = cuts[k + 1]
    const mid = (a + b) / 2
    const ev = here.filter((e) => mid >= e.start && mid <= e.end).sort((p, q) => p.end - p.start - (q.end - q.start))[0]
    const cn = ev?.cn ?? 2
    const bb = ev?.b ?? 1
    const mean = ratio(cn)
    const baf = bafOf(cn, bb)
    // about 14 bins a Mb on most of the genome, denser in a small event so it shows
    const count = Math.max(40, Math.round(((b - a) / 1e6) * 14))
    let sum = 0
    for (let i = 0; i < count; i++) {
      const pos = Math.round(a + r() * (b - a))
      const log2 = mean + gauss() * 0.16
      sum += log2
      // a third of SNPs are heterozygous in the normal and split by the tumour's alleles
      const het = r() < 0.34
      const v = het ? (r() < 0.5 ? baf : 1 - baf) + gauss() * 0.035 : (r() < 0.5 ? 0 : 1) + gauss() * 0.012
      POINTS.push({ chr, pos, log2, baf: i % 2 === 0 && cn > 0 ? Math.max(0, Math.min(1, v)) : null })
    }
    SEGMENTS.push({ chr, start: a, end: b, log2: Math.round((sum / count) * 100) / 100, baf: Math.round(Math.max(baf, 1 - baf) * 100) / 100 })
  }
}
