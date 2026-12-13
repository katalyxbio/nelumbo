// Real: the Global Patterns dataset (Caporaso et al. 2011, PNAS, "Global patterns of 16S rRNA diversity
// at a depth of millions of sequences per sample"), as shipped with phyloseq: 26 samples from 9 kinds of
// environment, 19,216 OTUs. The 3 mock-community samples are left out. Relative abundances are of all
// reads; alpha diversity and the Bray-Curtis ordination come from samples rarefied to 50,000 reads
// (numpy, seed 5), and the PERMANOVA p-value from 999 permutations of the sample type.

export const SAMPLES = ["M11Fcsw", "M31Fcsw", "TS28", "TS29", "F21Plmr", "M11Plmr", "M31Plmr", "M11Tong", "M31Tong", "CC1", "CL3", "SV1", "LMEpi24M", "SLEpi20M", "AQC1cm", "AQC4cm", "AQC7cm", "TRRsed1", "TRRsed2", "TRRsed3", "NP2", "NP3", "NP5"]
export const TYPES = ["Feces", "Feces", "Feces", "Feces", "Skin", "Skin", "Skin", "Tongue", "Tongue", "Soil", "Soil", "Soil", "Freshwater", "Freshwater", "Freshwater (creek)", "Freshwater (creek)", "Freshwater (creek)", "Sediment (estuary)", "Sediment (estuary)", "Sediment (estuary)", "Ocean", "Ocean", "Ocean"]
/** The first three axes of a PCoA of Bray-Curtis distances. */
export const COORDS: [number, number, number][] = [[-0.1736, -0.3273, 0.2928], [-0.2034, -0.3762, 0.3442], [-0.1916, -0.3692, 0.3216], [-0.1611, -0.3074, 0.2659], [-0.28, 0.4022, 0.0286], [-0.1392, 0.1974, 0.0194], [-0.2921, 0.4065, 0.0422], [-0.2085, 0.3789, 0.0353], [-0.2395, 0.3392, 0.0318], [0.0674, 0.0428, 0.0414], [0.0529, 0.0218, 0.0377], [0.012, 0.0261, 0.022], [-0.0189, 0.106, 0.0276], [0.0236, 0.0533, 0.017], [0.5524, 0.0862, 0.144], [0.5676, 0.0845, 0.1416], [0.5625, 0.0869, 0.1409], [-0.0196, -0.1865, -0.4395], [-0.06, -0.205, -0.4721], [-0.068, -0.2483, -0.4117], [0.0669, -0.0705, -0.2106], [0.0502, -0.0694, -0.2075], [0.0998, -0.072, -0.2126]]
export const EXPLAINED = [0.1402, 0.1302, 0.1172]
export const PERMANOVA = { F: 4.78, p: 0.001, permutations: 999 }
