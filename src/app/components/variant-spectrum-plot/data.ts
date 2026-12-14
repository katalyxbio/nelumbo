/**
 * Real: the chr21 slice of the 1000 Genomes high-coverage (NYGC, 30x)
 * phased panel of 3,202 samples (GRCh38, SNVs, indels and SVs), counted
 * here with bcftools 1.19 stats. SUBSTITUTIONS holds the twelve ref>alt counts; INDELS the sites by length, its ends (-15 and 15) holding everything that long or longer.
 */
export const TYPES = [
  { label: "SNVs", count: 876432 },
  { label: "Deletions", count: 70479 },
  { label: "Insertions", count: 54474 },
  { label: "Structural", count: 1368 },
]

export const SUBSTITUTIONS: Record<string, number> = {"A>C": 31017, "A>G": 114629, "A>T": 31729, "C>A": 43972, "C>G": 36097, "C>T": 179213, "G>A": 178708, "G>C": 36229, "G>T": 42619, "T>A": 32328, "T>C": 118601, "T>G": 31290}

export const INDELS = [{"length": -15, "count": 6097}, {"length": -14, "count": 519}, {"length": -13, "count": 416}, {"length": -12, "count": 1036}, {"length": -11, "count": 550}, {"length": -10, "count": 1019}, {"length": -9, "count": 703}, {"length": -8, "count": 1698}, {"length": -7, "count": 1010}, {"length": -6, "count": 2161}, {"length": -5, "count": 2559}, {"length": -4, "count": 8275}, {"length": -3, "count": 6320}, {"length": -2, "count": 12426}, {"length": -1, "count": 25690}, {"length": 1, "count": 23386}, {"length": 2, "count": 10415}, {"length": 3, "count": 3834}, {"length": 4, "count": 4800}, {"length": 5, "count": 1401}, {"length": 6, "count": 1784}, {"length": 7, "count": 597}, {"length": 8, "count": 1517}, {"length": 9, "count": 421}, {"length": 10, "count": 714}, {"length": 11, "count": 283}, {"length": 12, "count": 788}, {"length": 13, "count": 201}, {"length": 14, "count": 344}, {"length": 15, "count": 3989}]
