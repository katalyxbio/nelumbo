import { parseFam, type PedigreePerson } from "@/registry/nelumbo/ui/pedigree"

// Illustrative, not a real family: hereditary breast and ovarian cancer across three generations,
// a BRCA1 variant tested in the living relatives.
export const BRCA: PedigreePerson[] = [
  { id: "g1", sex: "male", deceased: true, notes: ["d. 81"] },
  { id: "g2", sex: "female", deceased: true, affected: ["Ovarian cancer"], notes: ["d. 58"] },
  { id: "p1", sex: "male", father: "g1", mother: "g2", notes: ["BRCA1 −"] },
  { id: "p1w", sex: "female"},
  { id: "p2", sex: "female", father: "g1", mother: "g2", affected: ["Breast cancer"], carrier: true, notes: ["dx 44", "BRCA1 +"] },
  { id: "p2h", sex: "male"},
  { id: "p3", sex: "female", father: "g1", mother: "g2", deceased: true, affected: ["Breast cancer", "Ovarian cancer"], notes: ["d. 52"] },
  { id: "c1", sex: "male", father: "p1", mother: "p1w" },
  { id: "c2", sex: "female", father: "p1", mother: "p1w" },
  { id: "c3", sex: "female", father: "p2h", mother: "p2", proband: true, affected: ["Breast cancer"], carrier: true, notes: ["dx 36", "BRCA1 +"] },
  { id: "c4", sex: "male", father: "p2h", mother: "p2", carrier: true, notes: ["BRCA1 +"] },
  { id: "c5", sex: "female", father: "p2h", mother: "p2", notes: ["BRCA1 −"] },
  { id: "c6", sex: "unknown", father: "p2h", mother: "p2", notes: ["not tested"] },
]

// A PLINK .fam: family, id, father, mother, sex, phenotype (2 affected). An autosomal recessive
// disorder: unaffected parents, affected children in one sibship.
export const FAM = `FAM1 F1 0 0 1 1
FAM1 M1 0 0 2 1
FAM1 F2 0 0 1 1
FAM1 A1 F1 M1 2 1
FAM1 A2 F1 M1 1 1
FAM1 A3 F1 M1 2 1
FAM1 K1 F2 A1 1 2
FAM1 K2 F2 A1 2 1
FAM1 K3 F2 A1 2 2
FAM1 K4 F2 A1 1 1
`
export const FROM_FAM = parseFam(FAM)
