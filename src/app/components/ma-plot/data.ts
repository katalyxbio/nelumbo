// Simulated, illustrative: a DESeq2-style result for 12,000 genes in cells grown in hypoxia against
// normoxia, with hypoxia genes up and proliferation genes down, and the ranked list a GSEA reads from
// it. Drawn from a deterministic generator, so the page is the same each load.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const r = rng(41)
const gauss = () => {
  const u = Math.max(1e-9, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}
function erfc(x: number) {
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const v = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
  return x >= 0 ? v : 2 - v
}

const HYPOXIA_CORE = [
  "VEGFA", "CA9", "PGK1", "LDHA", "BNIP3", "SLC2A1", "ENO1", "ALDOA", "PFKFB3", "NDRG1", "EGLN3", "ADM",
  "ANKRD37", "P4HA1", "P4HA2", "BHLHE40", "KDM3A", "PDK1", "ERO1A", "HK2", "PFKP", "LOX", "ANGPTL4", "DDIT4",
  "MXI1", "INSIG2", "FAM162A", "BNIP3L", "STC2", "PPFIA4", "GPI", "TPI1", "PGAM1", "ALDOC", "PLOD2", "CA12",
  "ENO2", "HILPDA", "MT1X", "KDM4B", "WSB1", "FOS", "JUN", "IGFBP3", "SLC16A3",
]
const DOWN = ["MKI67", "TOP2A", "CCNB1", "E2F1", "MCM2", "CDC20", "PLK1", "AURKA", "BUB1", "CDK1", "MCM10", "RRM2", "TYMS", "HIST1H4C", "CENPF", "KIF11"]

export type Result = { gene: string; mean: number; lfc: number; padj: number }

const N = 12000
const names: string[] = []
const truth: number[] = []
for (const g of HYPOXIA_CORE) {
  names.push(g)
  truth.push(1.3 + r() * 2.6)
}
for (const g of DOWN) {
  names.push(g)
  truth.push(-(1.1 + r() * 1.6))
}
// the rest of the hallmark set: mostly modest, some not moved at all
export const HYPOXIA_SET = [...HYPOXIA_CORE]
for (let i = names.length; i < N; i++) {
  const g = `G${String(i).padStart(5, "0")}`
  names.push(g)
  if (HYPOXIA_SET.length < 200 && r() < 0.02) {
    HYPOXIA_SET.push(g)
    truth.push(r() < 0.7 ? 0.25 + r() * 0.9 : 0)
  } else truth.push(r() < 0.03 ? gauss() * 0.75 : 0)
}

const raw = names.map((gene, i) => {
  const named = i < HYPOXIA_CORE.length + DOWN.length
  const mean = Math.min(2e5, Math.max(1, 10 ** (named ? 2.9 + 0.5 * gauss() : 2.4 + 0.85 * gauss())))
  const se = 0.12 + 1.6 / Math.sqrt(mean)
  const lfc = truth[i] + se * gauss()
  const z = lfc / se
  return { gene, mean: Math.round(mean * 10) / 10, lfc: Math.round(lfc * 1000) / 1000, p: erfc(Math.abs(z) / Math.SQRT2), z }
})
// Benjamini–Hochberg
const byP = raw.map((g, i) => [g.p, i] as const).sort((a, b) => a[0] - b[0])
const padj = new Array<number>(N)
let run = 1
for (let k = N - 1; k >= 0; k--) {
  run = Math.min(run, (byP[k][0] * N) / (k + 1))
  padj[byP[k][1]] = run
}

export const RESULTS: Result[] = raw.map((g, i) => ({ gene: g.gene, mean: g.mean, lfc: g.lfc, padj: padj[i] }))
/** The list GSEA ranks: each gene's Wald statistic. */
export const RANKED = raw.map((g) => ({ gene: g.gene, score: Math.round(g.z * 100) / 100 }))
