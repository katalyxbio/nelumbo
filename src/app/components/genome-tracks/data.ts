import type { TrackCpG, TrackGene, TrackInterval, TrackPeak } from "@/registry/nelumbo/ui/genome-tracks"

// Simulated, illustrative: 200 kb around MYC on chr8 (GRCh38) in a cell line. Open chromatin (ATAC),
// active marks (H3K27ac at enhancers and the promoter, H3K4me3 at promoters), CTCF, called peaks, and
// CpG methylation low over the promoter's CpG island. Genes at their GRCh38 positions.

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
const r = rng(9)

export const CHR = "8"
export const REGION: [number, number] = [127_640_000, 127_840_000]
const BIN = 200

const MYC_TSS = 127_736_231
const PVT1_TSS = 127_794_533
const ENH = [127_664_000, 127_689_000, 127_712_000, 127_768_000, 127_812_000]
const CTCF = [127_652_000, 127_731_500, 127_782_000, 127_828_000]

function signal(peaks: { at: number; width: number; height: number }[], noise: number) {
  const out: TrackInterval[] = []
  for (let s = REGION[0]; s < REGION[1]; s += BIN) {
    const c = s + BIN / 2
    let v = 0
    for (const p of peaks) v += p.height * Math.exp(-(((c - p.at) / p.width) ** 2))
    v += noise * r() * r()
    out.push({ start: s, end: s + BIN, value: Math.round(v * 10) / 10 })
  }
  return out
}

export const ATAC = signal(
  [
    { at: MYC_TSS, width: 600, height: 42 },
    { at: PVT1_TSS, width: 500, height: 18 },
    ...ENH.map((at, i) => ({ at, width: 450, height: [16, 24, 12, 20, 14][i] })),
    ...CTCF.map((at) => ({ at, width: 300, height: 10 })),
  ],
  3
)
export const H3K27AC = signal(
  [
    { at: MYC_TSS, width: 2200, height: 38 },
    { at: MYC_TSS + 3000, width: 1500, height: 16 },
    { at: PVT1_TSS, width: 1800, height: 14 },
    ...ENH.map((at, i) => ({ at, width: 1800, height: [22, 34, 14, 26, 18][i] })),
  ],
  4
)
export const H3K4ME3 = signal(
  [
    { at: MYC_TSS, width: 1500, height: 60 },
    { at: PVT1_TSS, width: 1200, height: 30 },
  ],
  2.5
)
export const PEAKS: TrackPeak[] = [MYC_TSS, PVT1_TSS, ...ENH, ...CTCF.slice(1, 3)].map((at, i) => ({
  start: at - 500 - Math.round(r() * 300),
  end: at + 500 + Math.round(r() * 300),
  score: i === 0 ? 100 : 30 + Math.round(r() * 50),
}))

export const CPG: TrackCpG[] = (() => {
  const out: TrackCpG[] = []
  for (let i = 0; i < 260; i++) {
    const near = r() < 0.35
    const pos = near ? Math.round(MYC_TSS - 1500 + r() * 3200) : Math.round(REGION[0] + r() * (REGION[1] - REGION[0]))
    const inIsland = Math.abs(pos - MYC_TSS) < 1300 || Math.abs(pos - PVT1_TSS) < 800
    const beta = inIsland ? 0.03 + r() * 0.12 : Math.min(1, 0.65 + r() * 0.3 + (r() < 0.1 ? -0.4 : 0))
    out.push({ pos, beta: Math.round(beta * 100) / 100 })
  }
  return out.sort((a, b) => a.pos - b.pos)
})()

export const GENES: TrackGene[] = [
  { name: "MYC", start: 127_735_434, end: 127_742_951, strand: "+", exons: [[127_735_434, 127_736_624], [127_738_248, 127_739_019], [127_740_396, 127_742_951]] },
  { name: "CASC11", start: 127_686_343, end: 127_738_987, strand: "-", exons: [[127_686_343, 127_687_100], [127_699_000, 127_699_300], [127_738_700, 127_738_987]] },
  { name: "PVT1", start: 127_794_533, end: 128_101_253, strand: "+", exons: [[127_794_533, 127_795_100], [127_841_000, 127_842_000]] },
]

export const HIGHLIGHTS = [
  { start: 127_686_500, end: 127_691_500, label: "Enhancer" },
  { start: 127_734_500, end: 127_738_000, label: "Promoter" },
]
