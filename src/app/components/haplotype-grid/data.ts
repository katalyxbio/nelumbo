import type { HaplotypeVariant } from "@/registry/nelumbo/ui/haplotype-grid"

// Simulated, illustrative: one haplotype block of 14 variants around rs7903146 in 1,000 phased
// haplotypes, descended from five founders with a little recombination and mutation since.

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
const r = rng(41)

const IDS = ["rs7895340", "rs11196175", "rs4506565", "rs7901695", "rs7903146", "rs12243326", "rs12255372", "rs34872471", "rs10885406", "rs11196205", "rs7917983", "rs4132670", "rs17747324", "rs10787472"]
const BASES = ["A", "C", "G", "T"]
export const VARIANTS: HaplotypeVariant[] = IDS.map((id, i) => {
  const ref = BASES[Math.floor(r() * 4)]
  let alt = BASES[Math.floor(r() * 4)]
  while (alt === ref) alt = BASES[Math.floor(r() * 4)]
  return { id, pos: 112_960_000 + i * 6800 + Math.floor(r() * 3000), ref, alt }
})
export const LEAD = "rs7903146"

const FOUNDERS = [
  { h: "00000000000000", w: 0.38 },
  { h: "11111111110110", w: 0.27 },
  { h: "10011000001001", w: 0.15 },
  { h: "01100000110000", w: 0.12 },
  { h: "00000111001100", w: 0.08 },
]
const pick = () => {
  let u = r()
  for (const f of FOUNDERS) if ((u -= f.w) < 0) return f.h
  return FOUNDERS[0].h
}

export const HAPLOTYPES: string[] = Array.from({ length: 1000 }, () => {
  let h = pick()
  // an old crossover: the tail from another founder
  if (r() < 0.06) {
    const at = 1 + Math.floor(r() * 12)
    h = h.slice(0, at) + pick().slice(at)
  }
  // a rare new mutation
  if (r() < 0.04) {
    const at = Math.floor(r() * h.length)
    h = h.slice(0, at) + (h[at] === "1" ? "0" : "1") + h.slice(at + 1)
  }
  return h
})
