/**
 * Real: the chr21 slice of the 1000 Genomes high-coverage (NYGC, 30x)
 * phased panel of 3,202 samples (GRCh38, SNVs, indels and SVs), counted
 * here with bcftools 1.19 stats. Each row is a bin of non-reference allele frequency: its centre, SNVs, transitions, transversions and indels.
 */
export const AF_BINS: [number, number, number, number, number][] = [
  [0.00065, 453982, 306337, 147645, 39489],
  [0.002, 134819, 91253, 43566, 20185],
  [0.0065, 101116, 67892, 33224, 19270],
  [0.02, 61717, 41322, 20395, 15122],
  [0.065, 42516, 28670, 13846, 12280],
  [0.2, 38571, 25961, 12610, 10028],
  [0.4, 17955, 12213, 5742, 4278],
  [0.75, 25756, 17503, 8253, 4301],
]
