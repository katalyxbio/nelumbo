import { annotate, fragmentIons, precursorMz, type SpectrumPeak } from "@/registry/nelumbo/ui/mass-spectrum"

// Simulated: fragments of real peptides at their true masses, with made-up intensities and noise.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function simulate(peptide: string, seed: number, { noise = 50, keep = 0.75 } = {}) {
  const rand = mulberry32(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand())
  const ions = fragmentIons(peptide, { charges: [1, 2] })
  const seq = peptide.replace(/\[[^\]]*\]/g, "")
  const n = seq.length
  const raw: { mz: number; intensity: number }[] = []
  for (const ion of ions) {
    if (ion.charge === 2 && (ion.n < 5 || rand() > 0.35)) continue
    if (ion.charge === 1 && ion.n < 2 && ion.type === "b") continue
    if (rand() > keep) continue
    // y ions run stronger, and a break before proline much stronger
    const beforeP = ion.type === "y" ? seq[n - ion.n] === "P" : seq[ion.n] === "P"
    let i = Math.exp(gauss() * 0.6) * (ion.type === "y" ? 1 : 0.45) * (beforeP ? 4 : 1) * (ion.charge === 2 ? 0.5 : 1)
    if (ion.type === "y" && ion.n <= 2) i *= 0.6
    raw.push({ mz: ion.mz + gauss() * 0.003, intensity: i })
  }
  const pre = precursorMz(peptide, 2)
  raw.push({ mz: pre - 18.010565 / 2, intensity: 0.5 })
  const lo = 150
  const hi = precursorMz(peptide, 1) + 20
  for (let k = 0; k < noise; k++) raw.push({ mz: lo + rand() * (hi - lo), intensity: Math.exp(gauss() * 0.7) * 0.06 })
  const top = Math.max(...raw.map((p) => p.intensity))
  const peaks = raw.map((p) => ({ mz: Math.round(p.mz * 1e4) / 1e4, intensity: Math.round((p.intensity / top) * 1e6) })).sort((a, b) => a.mz - b.mz)
  return annotate(peaks, ions, { tolerance: 0.02 })
}

/** A predicted spectrum: every singly charged b and y ion, y stronger, smooth across the ladder. */
function predicted(peptide: string): SpectrumPeak[] {
  const ions = fragmentIons(peptide, { charges: [1] })
  const seq = peptide.replace(/\[[^\]]*\]/g, "")
  const n = seq.length
  const peaks = ions
    .filter((ion) => !(ion.type === "b" && ion.n < 2))
    .map((ion) => {
      const t = ion.n / n
      const beforeP = ion.type === "y" ? seq[n - ion.n] === "P" : seq[ion.n] === "P"
      const shape = Math.sin(Math.PI * Math.min(0.95, Math.max(0.1, t)))
      return { mz: ion.mz, intensity: Math.round((ion.type === "y" ? 1 : 0.4) * shape * (beforeP ? 3 : 1) * 1e6) }
    })
  return annotate(peaks, ions)
}

export const PEPTIDE = "TITLEVEPSDTIENVK" // ubiquitin 12–27
export const OBSERVED = simulate(PEPTIDE, 11)
export const PREDICTED = predicted(PEPTIDE)

export const CYS_PEPTIDE = "FIC[+57.021]TTGK" // GFP, carbamidomethyl cysteine
export const CYS = simulate(CYS_PEPTIDE, 5, { noise: 25, keep: 0.9 })
