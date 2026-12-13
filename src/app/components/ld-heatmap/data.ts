import { ldFromHaplotypes, type LDVariant } from "@/registry/nelumbo/ui/ld-heatmap"

// Simulated, illustrative: 36 variants across 160 kb of chr10 in 1,000 phased haplotypes, in three blocks.
// Inside a block a few founder haplotypes carry the alleles together; between blocks the founders recombine.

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
const r = rng(29)

const SIZES = [11, 14, 11]
const N = 1000
const START = 112_930_000
const MAIN = [[0, 1], [2], [1, 3]]

export const VARIANTS: LDVariant[] = []
export const BLOCKS: [number, number][] = []
const haps: Uint8Array[] = []
{
  let pos = START
  let i = 0
  // the founder each haplotype carries in each block: mostly the same as the block before, sometimes not
  const founders = SIZES.map(() => new Uint8Array(N))
  for (let h = 0; h < N; h++) {
    let f = Math.floor(r() * 4)
    for (let b = 0; b < SIZES.length; b++) {
      if (b > 0 && r() < 0.55) f = Math.floor(r() * 4)
      founders[b][h] = f
    }
  }
  SIZES.forEach((size, b) => {
    BLOCKS.push([i, i + size - 1])
    for (let k = 0; k < size; k++, i++) {
      pos += 1500 + Math.floor(r() * (k === 0 && b > 0 ? 16000 : 4500))
      VARIANTS.push({ id: `rs${(7_890_000 + Math.floor(r() * 4_000_000)).toString()}`, pos })
      // which founders carry the minor allele at this variant
      // most variants of a block tag its common haplotype, so they are in strong LD with each other
      const mask = new Set<number>(r() < 0.7 ? MAIN[b] : [Math.floor(r() * 4)])
      const h = new Uint8Array(N)
      for (let j = 0; j < N; j++) h[j] = (mask.has(founders[b][j]) ? 1 : 0) ^ (r() < 0.012 ? 1 : 0)
      haps.push(h)
    }
  })
}
VARIANTS[16].id = "rs7903146"

export const { r2: R2, dprime: DPRIME } = ldFromHaplotypes(haps)
