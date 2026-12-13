import type { FishClone, FishTime } from "@/registry/nelumbo/ui/fish-plot"

// Illustrative: acute myeloid leukaemia sampled at diagnosis, remission and relapse. A founding clone
// with a DNMT3A mutation survives treatment; the NPM1/FLT3 clone that dominated at diagnosis is cleared,
// and a subclone with WT1, then NRAS, drives the relapse. Fractions are made up.

export const TIMES: FishTime[] = [
  { label: "Diagnosis", t: 0 },
  { label: "Remission", t: 120 },
  { label: "Relapse", t: 420 },
]

export const CLONES: FishClone[] = [
  { id: "1", name: "DNMT3A", fractions: [98, 6, 96], color: "blue" },
  { id: "2", parent: "1", name: "+NPM1, FLT3", fractions: [78, 1, 14], color: "red" },
  { id: "3", parent: "2", name: "+IDH2", fractions: [32, 0, 0], color: "amber" },
  { id: "4", parent: "1", name: "+WT1", fractions: [4, 2.5, 74], color: "green" },
  { id: "5", parent: "4", name: "+NRAS", fractions: [0, 0, 38], color: "purple" },
]

export const SOLID: FishClone[] = [
  { id: "a", name: "Truncal", fractions: [100, 100, 100, 100], color: "cyan" },
  { id: "b", parent: "a", name: "Subclone 1", fractions: [40, 55, 30, 10], color: "orange" },
  { id: "c", parent: "a", name: "Subclone 2", fractions: [5, 20, 50, 80], color: "pink" },
  { id: "d", parent: "c", name: "Subclone 3", fractions: [0, 4, 22, 55], color: "purple" },
]
export const SOLID_TIMES: FishTime[] = [
  { label: "Biopsy", t: 0 },
  { label: "Cycle 3", t: 90 },
  { label: "Cycle 6", t: 180 },
  { label: "Progression", t: 300 },
]
