import { observedOverExpected, type ContactDomain, type ContactLoop } from "@/registry/nelumbo/ui/contact-map"

// Simulated, illustrative: Hi-C contacts over 2 Mb around MYC on chr8 at 10 kb, with topologically
// associating domains (TADs), a nested sub-domain, and CTCF-anchored loops at domain corners, plus a
// promoter–enhancer loop. Contacts fall off with distance as they do in real maps.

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
const r = rng(21)
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r())

export const CHR = "8"
export const START = 126_800_000
export const BIN = 10_000
const N = 200
const bin = (p: number) => Math.round((p - START) / BIN)

export const DOMAINS: ContactDomain[] = [
  { start: 126_800_000, end: 127_160_000 },
  { start: 127_160_000, end: 127_620_000 },
  { start: 127_620_000, end: 128_080_000, label: "MYC" },
  { start: 128_080_000, end: 128_420_000 },
  { start: 128_420_000, end: 128_800_000 },
]
const NESTED = [{ start: 127_700_000, end: 127_900_000 }]
export const LOOPS: ContactLoop[] = [
  { a: 127_165_000, b: 127_615_000 },
  { a: 127_625_000, b: 128_075_000 },
  { a: 128_085_000, b: 128_415_000 },
  { a: 127_690_000, b: 127_736_000, label: "Enhancer–promoter" },
]

export const MATRIX: number[][] = (() => {
  const m = Array.from({ length: N }, () => new Array(N).fill(0))
  const dom = (i: number) => DOMAINS.findIndex((d) => i >= bin(d.start) && i < bin(d.end))
  const nested = (i: number) => NESTED.findIndex((d) => i >= bin(d.start) && i < bin(d.end))
  for (let i = 0; i < N; i++)
    for (let j = i; j < N; j++) {
      const d = j - i
      let v = 5200 / (d + 1) ** 1.1
      if (dom(i) === dom(j)) v *= 2.4
      if (nested(i) >= 0 && nested(i) === nested(j)) v *= 1.6
      for (const l of LOOPS) {
        const a = bin(l.a)
        const b = bin(l.b)
        v += (l.label ? 70 : 110) * Math.exp(-((i - a) ** 2 + (j - b) ** 2) / 2.2)
      }
      // count noise, larger where counts are small
      v = Math.max(0, v * (1 + gauss() * (0.08 + 1.6 / Math.sqrt(v + 4))))
      m[i][j] = m[j][i] = Math.round(v)
    }
  return m
})()

export const OE = observedOverExpected(MATRIX)
