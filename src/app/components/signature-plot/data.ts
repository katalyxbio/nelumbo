import { SBS96 } from "@/registry/nelumbo/ui/signature-plot"

// Illustrative: shapes like COSMIC's clock-like (SBS1, SBS5), APOBEC (SBS2, SBS13) and tobacco (SBS4)
// signatures, not their published values, mixed and sampled into made-up tumours.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const norm = (v: number[]) => {
  const t = v.reduce((a, b) => a + b, 0)
  return v.map((x) => x / t)
}
const shape = (f: (before: string, sub: string, after: string) => number) => norm(SBS96.map((c) => f(c[0], c.slice(2, 5), c[6])))

const clock = shape((a, s, b) => (s === "C>T" && b === "G" ? 30 : 0.15))
const flat = shape((a, s, b) => ({ "C>A": 1, "C>G": 0.8, "C>T": 1.3, "T>A": 0.9, "T>C": 1.6, "T>G": 0.6 })[s]! * (0.7 + 0.15 * "ACGT".indexOf(a)) * (b === "A" ? 1.2 : 1))
const apobec = shape((a, s, b) => (a === "T" && (b === "A" || b === "T") && (s === "C>T" || s === "C>G") ? (s === "C>T" ? 22 : 18) : a === "T" && (s === "C>T" || s === "C>G") ? 3 : 0.1))
const tobacco = shape((a, s, b) => (s === "C>A" ? 6 * (a === "C" || a === "G" ? 1.4 : 1) * (b === "C" || b === "A" ? 1.3 : 1) : s === "C>T" ? 1.2 : s === "C>G" ? 0.4 : 0.5))

const mix = (parts: [number[], number][]) => SBS96.map((_, i) => parts.reduce((s, [v, w]) => s + v[i] * w, 0))

function sample(p: number[], n: number, seed: number) {
  const rand = mulberry32(seed)
  const c = new Array(96).fill(0)
  const cum: number[] = []
  let s = 0
  for (const v of p) cum.push((s += v))
  for (let k = 0; k < n; k++) {
    const u = rand() * s
    c[cum.findIndex((x) => x >= u)]++
  }
  return c
}

export const BREAST_FIT = mix([
  [clock, 0.25],
  [flat, 0.35],
  [apobec, 0.4],
])
export const BREAST = sample(BREAST_FIT, 1400, 2)
export const LUNG = sample(
  mix([
    [tobacco, 0.65],
    [flat, 0.25],
    [clock, 0.1],
  ]),
  3000,
  5
)
