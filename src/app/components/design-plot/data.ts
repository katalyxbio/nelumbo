// Simulated, illustrative: 40 ProteinMPNN redesigns of one natural protein domain, each refolded by
// two checks, shaped like what Arno saw on p53's core domain: ESMFold lenient (most hold near 1–2 Å),
// Boltz-2 without an MSA strict (few hold). A hidden quality per design drives both, so the better
// designs do better in each. Drawn from a seeded generator so the page is the same each load.
import type { DesignPoint } from "@/registry/nelumbo/ui/design-plot"

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const r = mulberry32(11)
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r())

export const CHECKS: DesignPoint[] = []
export const BINDERS: DesignPoint[] = []

for (let k = 1; k <= 40; k++) {
  const q = Math.min(1, Math.max(0, 0.55 + 0.22 * gauss()))
  const id = `design ${k}`
  CHECKS.push({ id, group: "ESMFold", x: Math.max(0.6, 0.8 + (1 - q) * 2.4 + 0.25 * gauss()), y: Math.min(95, 76 + q * 16 + 2 * gauss()) })
  CHECKS.push({ id, group: "Boltz-2", x: Math.max(0.7, Math.exp(0.1 + (1 - q) * 2.6 + 0.3 * gauss())), y: Math.min(95, 56 + q * 32 + 3 * gauss()) })
}

// binders scored by interaction PAE (low is better) against ipTM (high is better)
for (let k = 1; k <= 120; k++) {
  const q = r() ** 1.6
  BINDERS.push({ id: `binder ${k}`, x: Math.max(3, 28 - q * 22 + 2 * gauss()), y: Math.max(0.1, Math.min(0.95, 0.18 + q * 0.72 + 0.05 * gauss())) })
}
