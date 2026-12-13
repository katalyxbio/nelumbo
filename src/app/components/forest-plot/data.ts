import { poolFixed, poolRandom, type ForestRow } from "@/registry/nelumbo/ui/forest-plot"

// Illustrative, simulated: the odds of type 2 diabetes per copy of the TCF7L2 rs7903146 T allele across
// cohorts in three ancestries, pooled within and across them; and a trial's hazard ratios by subgroup.

type Study = { label: string; note: string; estimate: number; lo: number; hi: number }
const ANCESTRIES: { name: string; studies: Study[] }[] = [
  {
    name: "European",
    studies: [
      { label: "Cohort A", note: "n 9,210", estimate: 1.41, lo: 1.29, hi: 1.54 },
      { label: "Cohort B", note: "n 4,870", estimate: 1.32, lo: 1.15, hi: 1.52 },
      { label: "Cohort C", note: "n 12,400", estimate: 1.38, lo: 1.29, hi: 1.48 },
      { label: "Cohort D", note: "n 2,150", estimate: 1.55, lo: 1.24, hi: 1.94 },
    ],
  },
  {
    name: "East Asian",
    studies: [
      { label: "Cohort E", note: "n 6,300", estimate: 1.62, lo: 1.31, hi: 2.0 },
      { label: "Cohort F", note: "n 3,100", estimate: 1.21, lo: 0.88, hi: 1.66 },
    ],
  },
  {
    name: "African",
    studies: [
      { label: "Cohort G", note: "n 2,900", estimate: 1.28, lo: 1.08, hi: 1.52 },
      { label: "Cohort H", note: "n 1,450", estimate: 1.19, lo: 0.91, hi: 1.56 },
    ],
  },
]

const all = ANCESTRIES.flatMap((a) => a.studies)
const overall = poolRandom(all)
export const I2 = overall.i2
export const META: ForestRow[] = [
  ...ANCESTRIES.flatMap((a) => {
    const f = poolFixed(a.studies)
    const w = (s: Study) => overall.weights[all.indexOf(s)]
    return [
      { label: a.name, kind: "heading" as const },
      ...a.studies.map((s) => ({ ...s, weight: w(s) })),
      { label: "Subtotal", note: `I² ${Math.round(f.i2 * 100)}%`, kind: "summary" as const, estimate: f.estimate, lo: f.lo, hi: f.hi, color: "purple" as const },
    ]
  }),
  { label: "Overall, random effects", note: `I² ${Math.round(overall.i2 * 100)}%`, kind: "summary", estimate: overall.estimate, lo: overall.lo, hi: overall.hi, color: "red" },
]

export const SUBGROUPS: ForestRow[] = [
  { label: "All patients", note: "240", estimate: 0.58, lo: 0.41, hi: 0.83, kind: "summary" },
  { label: "Age", kind: "heading" },
  { label: "Under 65", note: "131", estimate: 0.52, lo: 0.32, hi: 0.84 },
  { label: "65 or over", note: "109", estimate: 0.66, lo: 0.4, hi: 1.08 },
  { label: "Sex", kind: "heading" },
  { label: "Female", note: "104", estimate: 0.61, lo: 0.36, hi: 1.03 },
  { label: "Male", note: "136", estimate: 0.56, lo: 0.35, hi: 0.89 },
  { label: "ECOG status", kind: "heading" },
  { label: "0", note: "142", estimate: 0.49, lo: 0.3, hi: 0.8 },
  { label: "1 or 2", note: "98", estimate: 0.74, lo: 0.44, hi: 1.24 },
  { label: "Prior lines of therapy", kind: "heading" },
  { label: "One", note: "160", estimate: 0.55, lo: 0.36, hi: 0.84 },
  { label: "Two or more", note: "80", estimate: 0.71, lo: 0.36, hi: 1.4 },
  { label: "Brain metastases", note: "22", estimate: 0.9, lo: 0.31, hi: 2.6 },
]
