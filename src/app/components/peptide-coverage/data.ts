import { digest, type CoveragePeptide } from "@/registry/nelumbo/ui/peptide-coverage"

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Aequorea victoria GFP (UniProt P42212). */
export const GFP =
  "MSKGEELFTGVVPILVELDGDVNGHKFSVSGEGEGDATYGKLTLKFICTTGKLPVPWPTLVTTFSYGVQCFSRYPDHMKQHDFFKSAMPEGYVQERTIFFKDDGNYKTRAEVKFEGDTLVNRIELKGIDFKEDGNILGHKLEYNYNSHNVYIMADKQKNGIKVNFKIRHNIEDGSVQLADHYQQNTPIGDGPVLLPDNHYLSTQSALSKDPNEKRDHMVLLEFVTAAGITHGMDELYK"

/** Human ubiquitin. */
export const UBIQUITIN = "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG"

// Simulated: a tryptic digest with one missed cleavage; short peptides, and one long one, not seen.
function found(sequence: string, seed: number, enzyme: "trypsin" | "lysc" | "gluc", missedShare: number): CoveragePeptide[] {
  const rand = mulberry32(seed)
  const out: CoveragePeptide[] = []
  for (const p of digest(sequence, { enzyme, missed: 1, minLength: 5, maxLength: 30 })) {
    const missed = p.sequence.slice(0, -1).match(/[KR](?!P)/g)
    if (missed && rand() > missedShare) continue
    if (!missed && rand() < 0.12) continue
    const mods: { pos: number; label: string }[] = []
    for (let i = 0; i < p.sequence.length; i++) {
      if (p.sequence[i] === "C") mods.push({ pos: p.start + i, label: "Carbamidomethyl C" })
      if (p.sequence[i] === "M" && rand() < 0.5) mods.push({ pos: p.start + i, label: "Oxidation M" })
    }
    out.push({ ...p, intensity: Math.round(10 ** (5 + rand() * 2.6)), mods })
  }
  return out
}

export const GFP_PEPTIDES = found(GFP, 3, "trypsin", 0.3)
export const UBQ_PEPTIDES = found(UBIQUITIN, 8, "gluc", 0.6)
