import type { GWASVariant } from "@/registry/nelumbo/ui/manhattan-plot"

// Simulated, illustrative: a type 2 diabetes GWAS of 120,000 variants on GRCh38, with ten loci near
// genes that real studies report. Drawn from a deterministic generator, so the page is the same each load.

// mulberry32: a QQ plot shows a weak generator's flaws in its tail, so not a plain LCG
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
const r = rng(19)
const gauss = () => {
  const u = Math.max(1e-12, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}
function erfc(x: number) {
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const v = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
  return x >= 0 ? v : 2 - v
}
/** Two-sided p of a z-score, kept accurate far into the tail. */
const pOf = (z: number) => {
  const a = Math.abs(z)
  if (a < 8) return erfc(a / Math.SQRT2)
  return Math.exp(-a * a / 2) / (a * Math.sqrt(Math.PI / 2))
}
/** The z-score of a two-sided p (asymptotic, close enough for drawing). */
const zOf = (p: number) => {
  const t = -2 * Math.log(p / 2)
  return Math.sqrt(t - Math.log(t) - Math.log(2 * Math.PI))
}

const LENGTHS: [string, number][] = [
  ["1", 248956422], ["2", 242193529], ["3", 198295559], ["4", 190214555], ["5", 181538259], ["6", 170805979], ["7", 159345973], ["8", 145138636],
  ["9", 138394717], ["10", 133797422], ["11", 135086622], ["12", 133275309], ["13", 114364328], ["14", 107043718], ["15", 101991189], ["16", 90338345],
  ["17", 83257441], ["18", 80373285], ["19", 58617616], ["20", 64444167], ["21", 46709983], ["22", 50818468],
]
const GENOME = LENGTHS.reduce((a, [, l]) => a + l, 0)

export const LOCI: (GWASVariant & { gene: string })[] = [
  { chr: "10", pos: 112998590, p: 2e-32, id: "rs7903146", gene: "TCF7L2" },
  { chr: "16", pos: 53786615, p: 4e-18, id: "rs9939609", gene: "FTO" },
  { chr: "6", pos: 20679478, p: 8e-15, id: "rs7754840", gene: "CDKAL1" },
  { chr: "9", pos: 22134094, p: 5e-13, id: "rs10811661", gene: "CDKN2B" },
  { chr: "8", pos: 117172544, p: 1e-12, id: "rs13266634", gene: "SLC30A8" },
  { chr: "3", pos: 185793899, p: 3e-11, id: "rs4402960", gene: "IGF2BP2" },
  { chr: "10", pos: 92705000, p: 2e-10, id: "rs1111875", gene: "HHEX" },
  { chr: "11", pos: 17388025, p: 3e-9, id: "rs5219", gene: "KCNJ11" },
  { chr: "3", pos: 12351500, p: 6e-9, id: "rs1801282", gene: "PPARG" },
  { chr: "18", pos: 60217000, p: 4e-7, id: "rs17782313", gene: "MC4R" },
]

function simulate(total: number, inflation: number) {
  const out: GWASVariant[] = []
  for (const [chr, len] of LENGTHS) {
    const n = Math.round((total * len) / GENOME)
    for (let k = 0; k < n; k++) {
      const z = gauss() * Math.sqrt(inflation)
      out.push({ chr, pos: Math.floor(r() * len), p: pOf(z) })
    }
  }
  // each locus: its lead, and variants around it in linkage disequilibrium, fading with distance
  for (const l of LOCI) {
    out.push({ ...l })
    const zl = zOf(l.p)
    for (let k = 0; k < 60; k++) {
      const d = gauss() * 150_000
      const ld = Math.exp(-Math.abs(d) / 70_000) * (0.2 + 0.8 * r())
      // never above the lead: it is the lead because nothing in the locus beats it
      const z = Math.min(zl * 0.97, Math.abs(zl * ld + gauss() * 0.6))
      out.push({ chr: l.chr, pos: Math.max(1, Math.round(l.pos + d)), p: pOf(z), gene: l.gene })
    }
  }
  return out
}

export const VARIANTS = simulate(120_000, 1.04)

/** The same study before correcting for ancestry: every test inflated by population structure. */
export const UNCORRECTED = simulate(120_000, 1.16).map((v) => v.p)
export const CORRECTED = VARIANTS.map((v) => v.p)
/** No signal at all: what the band is for. */
export const NULL_P = Array.from({ length: 50_000 }, () => Math.max(1e-12, r()))
