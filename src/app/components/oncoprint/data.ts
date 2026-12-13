import type { Alteration, AlterationType, ClinicalTrack } from "@/registry/nelumbo/ui/oncoprint"

// Simulated: 90 colorectal tumours at frequencies like those published, KRAS and BRAF kept apart, BRAF with right-sided and MSI-high tumours.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(17)
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]

export const SAMPLES = Array.from({ length: 90 }, (_, i) => `CRC-${String(i + 1).padStart(2, "0")}`)
const side: Record<string, string> = {}
const msi: Record<string, string> = {}
for (const s of SAMPLES) {
  side[s] = rand() < 0.35 ? "Right" : "Left"
  msi[s] = rand() < (side[s] === "Right" ? 0.3 : 0.05) ? "MSI-high" : "Stable"
}
export const TRACKS: ClinicalTrack[] = [
  { name: "Side", values: side, colors: { Left: "cyan", Right: "purple" } },
  { name: "MSI", values: msi, colors: { "MSI-high": "amber", Stable: "green" } },
]

const out: Alteration[] = []
const add = (sample: string, gene: string, type: AlterationType, label?: string) => out.push({ sample, gene, type, label })
for (const s of SAMPLES) {
  const right = side[s] === "Right"
  const hyper = msi[s] === "MSI-high"
  const braf = rand() < (right ? 0.28 : 0.04)
  if (braf) add(s, "BRAF", "missense", "V600E")
  else if (rand() < 0.45) add(s, "KRAS", "missense", pick(["G12D", "G12V", "G13D", "G12C", "Q61H", "A146T"]))
  if (rand() < (hyper ? 0.3 : 0.8)) add(s, "APC", "truncating", pick(["R1450*", "E1309fs", "R876*", "Q1367*", "S1465fs"]))
  if (rand() < (hyper ? 0.25 : 0.62)) add(s, "TP53", rand() < 0.75 ? "missense" : "truncating", pick(["R175H", "R273H", "R248W", "R248Q", "G245S", "R282W"]))
  if (rand() < (hyper ? 0.35 : 0.15)) add(s, "PIK3CA", "missense", pick(["E545K", "H1047R", "E542K"]))
  if (rand() < 0.13) add(s, "SMAD4", rand() < 0.5 ? "deep-del" : rand() < 0.5 ? "missense" : "truncating")
  if (rand() < (hyper ? 0.3 : 0.08)) add(s, "FBXW7", rand() < 0.7 ? "missense" : "truncating", pick(["R465H", "R505C", "R479Q"]))
  if (rand() < (hyper ? 0.45 : 0.04)) add(s, "ARID1A", "truncating")
  if (rand() < 0.08) add(s, "SOX9", "truncating")
  if (!hyper && rand() < 0.09) add(s, "MYC", "amp")
  if (!hyper && rand() < 0.06) add(s, "ERBB2", "amp")
  if (rand() < 0.05) add(s, "PTEN", rand() < 0.5 ? "deep-del" : "truncating")
  if (rand() < 0.03) add(s, "NTRK1", "fusion")
}
export const ALTERATIONS = out
