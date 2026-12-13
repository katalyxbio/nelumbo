import type { RegionalGene, RegionalVariant } from "@/registry/nelumbo/ui/regional-plot"

// Simulated, illustrative: the TCF7L2 locus on chr10 (GRCh38) as a type 2 diabetes GWAS might show it, led by
// rs7903146, with a weaker, independent signal near VTI1A. LD with the lead follows haplotype blocks; the
// recombination rate is low inside them and spikes between. Deterministic, so the page is the same each load.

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
const r = rng(7)
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r())
// two-sided p from z; past 6 the tail's asymptote
function pOf(z: number) {
  const a = Math.abs(z)
  if (a < 6) {
    // erfc(a / √2), Numerical Recipes' Chebyshev fit
    const x = a / Math.SQRT2
    const t = 1 / (1 + 0.5 * x)
    return Math.min(1, t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))))
  }
  return Math.exp(-a * a / 2) / (a * Math.sqrt(Math.PI / 2))
}

export const CHR = "10"
export const REGION: [number, number] = [112_400_000, 113_400_000]
export const LEAD = "rs7903146"

// block edges (bp); the lead sits in the block from 112.96 to 113.06 Mb
const EDGES = [112_400_000, 112_520_000, 112_610_000, 112_700_000, 112_790_000, 112_870_000, 112_960_000, 113_060_000, 113_140_000, 113_230_000, 113_320_000, 113_400_000]
const LEAD_BLOCK = 6
const blockOf = (pos: number) => EDGES.findIndex((e, i) => pos >= e && pos < EDGES[i + 1])

export const VARIANTS: RegionalVariant[] = (() => {
  const out: RegionalVariant[] = []
  const zLead = 11.8
  const zSecond = 4.4 // near VTI1A, block 2, independent of the lead
  for (let k = 0; k < 520; k++) {
    const pos = Math.round(REGION[0] + r() * (REGION[1] - REGION[0]))
    const b = blockOf(pos)
    const d = Math.abs(b - LEAD_BLOCK)
    let r2: number
    if (d === 0) r2 = r() < 0.6 ? 0.55 + 0.45 * r() : 0.15 + 0.5 * r()
    else if (d === 1) r2 = r() < 0.4 ? 0.2 + 0.4 * r() : 0.02 + 0.2 * r()
    else r2 = 0.04 * r() ** 2
    const second = b === 2 ? (r() < 0.55 ? 0.5 + 0.5 * r() : 0.2 * r()) : 0
    const z = zLead * Math.sqrt(r2) + zSecond * Math.sqrt(second) + gauss() * 0.9
    out.push({ pos, p: pOf(Math.min(z, zLead - 0.4 - 0.6 * r())), r2: Math.round(r2 * 100) / 100 })
  }
  out.push({ pos: 112_998_590, p: pOf(zLead), id: LEAD, r2: 1 })
  // a few that the reference panel doesn't have: no LD to show
  for (let k = 0; k < 14; k++) out.push({ pos: Math.round(REGION[0] + r() * (REGION[1] - REGION[0])), p: pOf(gauss()), r2: null })
  const names = ["rs4506565", "rs12255372", "rs34872471", "rs7901695", "rs11196205", "rs10885406", "rs7895340", "rs17747324"]
  // name the strongest few after real variants of the locus
  const strong = out.filter((v) => !v.id).sort((a, b) => a.p - b.p)
  names.forEach((n, i) => strong[i] && (strong[i].id = n))
  return out.sort((a, b) => a.pos - b.pos)
})()

export const GENES: RegionalGene[] = [
  { name: "VTI1A", start: 112_447_400, end: 112_812_000, strand: "+" },
  { name: "TCF7L2", start: 112_950_247, end: 113_167_678, strand: "+" },
  { name: "HABP2", start: 113_234_800, end: 113_271_100, strand: "+" },
  { name: "NRAP", start: 113_288_000, end: 113_365_000, strand: "-" },
  { name: "ZDHHC6", start: 112_416_000, end: 112_446_000, strand: "-" },
]

export const RECOMBINATION = (() => {
  const out: { pos: number; rate: number }[] = []
  for (let pos = REGION[0]; pos <= REGION[1]; pos += 2000) {
    let rate = 0.15 + 0.3 * r()
    for (const e of EDGES.slice(1, -1)) rate += 38 * Math.exp(-(((pos - e) / 7000) ** 2)) * (0.4 + 0.6 * ((e / 1000) % 7) / 7)
    out.push({ pos, rate: Math.round(rate * 100) / 100 })
  }
  return out
})()
