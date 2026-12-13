import { siteFrequencySpectrum } from "@/registry/nelumbo/ui/frequency-spectrum"

// Simulated, illustrative: exome variants in 100 people (200 chromosomes) from a growing population.
// Growth leaves more rare variants than a constant size would; selection against missense and
// loss-of-function changes keeps them rarer still.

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
const r = rng(5)
const poisson = (l: number) => {
  if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r())))
  let k = 0
  let p = Math.exp(-l)
  let s = p
  const u = r()
  while (u > s) {
    k++
    p *= l / k
    s += p
  }
  return k
}

export const N = 200
function spectrum(theta: number, rare: number, decay: number) {
  const sfs = [0]
  for (let i = 1; i < N; i++) sfs.push(poisson((theta / i) * (1 + rare * Math.exp(-(i - 1) / decay))))
  return sfs
}
export const SYNONYMOUS = spectrum(2600, 0.9, 3)
export const MISSENSE = spectrum(3400, 2.2, 2.5)
export const LOF = spectrum(260, 4.5, 2)

// A folded spectrum from each site's allele count: 10 people (20 chromosomes), constant size.
export const N_SMALL = 20
export const COUNTS: number[] = (() => {
  const w = Array.from({ length: N_SMALL - 1 }, (_, i) => 1 / (i + 1))
  const sum = w.reduce((a, b) => a + b, 0)
  const out: number[] = []
  for (let k = 0; k < 3000; k++) {
    let u = r() * sum
    let i = 0
    while ((u -= w[i]) > 0 && i < w.length - 1) i++
    out.push(i + 1)
  }
  return out
})()
export const FOLDED = siteFrequencySpectrum(COUNTS, N_SMALL, true)
