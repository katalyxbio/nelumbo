// Expression of hypoxia-responsive, proliferation and sex-linked genes in eight samples of one cell line,
// four in normoxia and four after 24 h at 1% O2, from donors of both sexes. Simulated, illustrative:
// log2 counts per million from a deterministic generator.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export const SAMPLES = ["N1", "N2", "N3", "N4", "H1", "H2", "H3", "H4"]
export const CONDITION = ["Normoxia", "Normoxia", "Normoxia", "Normoxia", "Hypoxia", "Hypoxia", "Hypoxia", "Hypoxia"]
export const SEX = ["Female", "Male", "Female", "Male", "Male", "Female", "Male", "Female"]

// [gene, base level, change in hypoxia, change in males]
const GENES: [string, number, number, number][] = [
  ["CA9", 3.2, 4.1, 0],
  ["VEGFA", 7.4, 2.2, 0],
  ["SLC2A1", 6.8, 2.6, 0],
  ["BNIP3", 6.1, 2.4, 0],
  ["NDRG1", 7.9, 3.1, 0],
  ["PGK1", 9.2, 1.6, 0],
  ["LDHA", 10.1, 1.4, 0],
  ["ADM", 4.4, 3.3, 0],
  ["EGLN3", 3.8, 3.6, 0],
  ["ANKRD37", 2.9, 3.4, 0],
  ["P4HA1", 5.6, 2.0, 0],
  ["PDK1", 5.1, 2.3, 0],
  ["MKI67", 7.2, -1.9, 0],
  ["TOP2A", 8.1, -1.7, 0],
  ["CCNB1", 7.6, -1.5, 0],
  ["E2F1", 5.3, -1.8, 0],
  ["MCM2", 7.0, -1.3, 0],
  ["CDK1", 7.4, -1.6, 0],
  ["XIST", 8.6, 0, -7.2],
  ["RPS4Y1", 1.1, 0, 8.4],
  ["DDX3Y", 0.8, 0, 6.6],
  ["KDM5D", 0.6, 0, 5.9],
  ["ACTB", 12.3, 0.1, 0],
  ["GAPDH", 11.8, 0.6, 0],
]

const r = rng(7)
export const GENE_NAMES = GENES.map((g) => g[0])
export const EXPRESSION: number[][] = GENES.map(([, base, hyp, male]) =>
  SAMPLES.map((_, i) => {
    const v = base + (CONDITION[i] === "Hypoxia" ? hyp : 0) + (SEX[i] === "Male" ? male : 0) + (r() - 0.5) * 0.7
    return Math.round(Math.max(0, v) * 100) / 100
  })
)

// A larger matrix for the sequential scale: the 24 genes against a correlation of samples.
export function sampleCorrelation(values: number[][]) {
  const cols = values[0].length
  const col = (c: number) => values.map((row) => row[c])
  const cor = (a: number[], b: number[]) => {
    const n = a.length
    const ma = a.reduce((s, v) => s + v, 0) / n
    const mb = b.reduce((s, v) => s + v, 0) / n
    let num = 0, da = 0, db = 0
    for (let i = 0; i < n; i++) {
      num += (a[i] - ma) * (b[i] - mb)
      da += (a[i] - ma) ** 2
      db += (b[i] - mb) ** 2
    }
    return num / Math.sqrt(da * db)
  }
  return Array.from({ length: cols }, (_, i) => Array.from({ length: cols }, (_, j) => Math.round(cor(col(i), col(j)) * 1000) / 1000))
}
