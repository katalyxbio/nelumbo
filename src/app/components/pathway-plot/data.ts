// MetaboLights MTBLS1 (urine NMR, 48 type 2 diabetes vs 84 controls): each named metabolite tested with a Mann–Whitney U test,
// then over-representation (hypergeometric) of those at p < 0.05 among the measured ones in each KEGG human metabolic pathway.
export const MEASURED = 24
export const CHANGED = 14
export const PATHWAYS = [
 {
  "name": "Nicotinate and nicotinamide metabolism",
  "id": "hsa00760",
  "size": 57,
  "measured": 5,
  "hits": 5,
  "p": 0.0471,
  "metabolites": [
   "fumarate",
   "2PY",
   "4PY",
   "N-methylnicotinamide",
   "nicotinate"
  ]
 },
 {
  "name": "Pyruvate metabolism",
  "id": "hsa00620",
  "size": 32,
  "measured": 3,
  "hits": 3,
  "p": 0.1798,
  "metabolites": [
   "formate",
   "fumarate",
   "lactate"
  ]
 },
 {
  "name": "D-Amino acid metabolism",
  "id": "hsa00470",
  "size": 71,
  "measured": 5,
  "hits": 4,
  "p": 0.2826,
  "metabolites": [
   "alanine",
   "glutamine",
   "histidine",
   "phenylalanine"
  ]
 },
 {
  "name": "Aminoacyl-tRNA biosynthesis",
  "id": "hsa00970",
  "size": 52,
  "measured": 5,
  "hits": 4,
  "p": 0.2826,
  "metabolites": [
   "alanine",
   "glutamine",
   "histidine",
   "phenylalanine"
  ]
 },
 {
  "name": "Alanine, aspartate and glutamate metabolism",
  "id": "hsa00250",
  "size": 28,
  "measured": 5,
  "hits": 4,
  "p": 0.2826,
  "metabolites": [
   "alanine",
   "citrate",
   "fumarate",
   "glutamine"
  ]
 },
 {
  "name": "Nitrogen metabolism",
  "id": "hsa00910",
  "size": 20,
  "measured": 2,
  "hits": 2,
  "p": 0.3297,
  "metabolites": [
   "formate",
   "glutamine"
  ]
 },
 {
  "name": "Phenylalanine metabolism",
  "id": "hsa00360",
  "size": 51,
  "measured": 2,
  "hits": 2,
  "p": 0.3297,
  "metabolites": [
   "fumarate",
   "phenylalanine"
  ]
 },
 {
  "name": "Propanoate metabolism",
  "id": "hsa00640",
  "size": 42,
  "measured": 2,
  "hits": 2,
  "p": 0.3297,
  "metabolites": [
   "2-hydroxybutyrate",
   "lactate"
  ]
 },
 {
  "name": "Glyoxylate and dicarboxylate metabolism",
  "id": "hsa00630",
  "size": 67,
  "measured": 4,
  "hits": 3,
  "p": 0.4368,
  "metabolites": [
   "citrate",
   "formate",
   "glutamine"
  ]
 },
 {
  "name": "Arginine biosynthesis",
  "id": "hsa00220",
  "size": 24,
  "measured": 3,
  "hits": 2,
  "p": 0.6294,
  "metabolites": [
   "fumarate",
   "glutamine"
  ]
 },
 {
  "name": "Citrate cycle (TCA cycle)",
  "id": "hsa00020",
  "size": 20,
  "measured": 3,
  "hits": 2,
  "p": 0.6294,
  "metabolites": [
   "citrate",
   "fumarate"
  ]
 },
 {
  "name": "Butanoate metabolism",
  "id": "hsa00650",
  "size": 47,
  "measured": 4,
  "hits": 2,
  "p": 0.8221,
  "metabolites": [
   "fumarate",
   "butyrate"
  ]
 }
]
