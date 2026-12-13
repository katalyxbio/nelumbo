import type { QCMetric, QCSample } from "@/registry/nelumbo/ui/sample-qc"

// Simulated, illustrative: twelve RNA-seq libraries, three of them in trouble.

export const METRICS: QCMetric[] = [
  { key: "reads", label: "Reads", unit: "M", direction: "min", warn: 20, fail: 10 },
  { key: "mapped", label: "Mapped", unit: "%", direction: "min", warn: 85, fail: 70, max: 100 },
  { key: "dup", label: "Duplication", unit: "%", direction: "max", warn: 50, fail: 70, max: 100 },
  { key: "rrna", label: "rRNA", unit: "%", direction: "max", warn: 5, fail: 10 },
  { key: "genes", label: "Genes detected", direction: "min", warn: 12000, fail: 9000 },
  { key: "rin", label: "RIN", direction: "min", warn: 7, fail: 6, max: 10 },
]

const row = (id: string, group: string, reads: number, mapped: number, dup: number, rrna: number, genes: number, rin: number): QCSample => ({
  id,
  group,
  values: { reads, mapped, dup, rrna, genes, rin },
})

export const SAMPLES: QCSample[] = [
  row("N1", "Normoxia", 31.2, 93.4, 28.1, 1.2, 15420, 9.1),
  row("N2", "Normoxia", 28.7, 92.8, 30.6, 1.4, 15180, 8.8),
  row("N3", "Normoxia", 34.5, 94.1, 26.9, 0.9, 15610, 9.3),
  row("N4", "Normoxia", 17.9, 91.2, 33.8, 1.8, 13950, 8.4),
  row("H1", "Hypoxia", 29.8, 93.0, 29.4, 1.1, 15330, 9.0),
  row("H2", "Hypoxia", 33.1, 92.5, 31.2, 1.6, 15270, 8.7),
  row("H3", "Hypoxia", 8.4, 68.2, 74.5, 12.8, 8210, 5.4),
  row("H4", "Hypoxia", 30.6, 93.7, 27.5, 1.3, 15490, 9.2),
  row("R1", "Reoxygenated", 27.4, 92.1, 32.9, 2.1, 14980, 8.5),
  row("R2", "Reoxygenated", 31.9, 81.6, 35.4, 6.3, 14120, 8.1),
  row("R3", "Reoxygenated", 29.3, 93.2, 29.8, 1.5, 15210, 8.9),
  row("R4", "Reoxygenated", 32.6, 92.9, 28.7, 1.2, 15380, 9.0),
]
