// Real: the Global Patterns dataset (Caporaso et al. 2011, PNAS, "Global patterns of 16S rRNA diversity
// at a depth of millions of sequences per sample"), as shipped with phyloseq: 26 samples from 9 kinds of
// environment, 19,216 OTUs. The 3 mock-community samples are left out. Relative abundances are of all
// reads; alpha diversity and the Bray-Curtis ordination come from samples rarefied to 50,000 reads
// (numpy, seed 5), and the PERMANOVA p-value from 999 permutations of the sample type.

export const SAMPLES = ["M11Fcsw", "M31Fcsw", "TS28", "TS29", "F21Plmr", "M11Plmr", "M31Plmr", "M11Tong", "M31Tong", "CC1", "CL3", "SV1", "LMEpi24M", "SLEpi20M", "AQC1cm", "AQC4cm", "AQC7cm", "TRRsed1", "TRRsed2", "TRRsed3", "NP2", "NP3", "NP5"]
export const TYPES = ["Feces", "Feces", "Feces", "Feces", "Skin", "Skin", "Skin", "Tongue", "Tongue", "Soil", "Soil", "Soil", "Freshwater", "Freshwater", "Freshwater (creek)", "Freshwater (creek)", "Freshwater (creek)", "Sediment (estuary)", "Sediment (estuary)", "Sediment (estuary)", "Ocean", "Ocean", "Ocean"]
export const OBSERVED = [559, 732, 792, 683, 1682, 2125, 1262, 1466, 490, 3632, 3352, 2747, 748, 823, 2122, 1974, 2081, 2802, 1992, 2244, 903, 1095, 854]
export const SHANNON = [3.278, 3.815, 4.101, 3.452, 4.853, 4.824, 4.256, 3.902, 2.651, 6.731, 6.52, 6.451, 3.083, 3.62, 3.485, 3.355, 3.975, 6.149, 4.827, 5.416, 4.204, 4.45, 4.562]
export const INVERSE_SIMPSON = [11.15, 13.74, 28.47, 12.26, 44.99, 20.95, 15.95, 15.7, 7.22, 211.61, 187.18, 265.33, 5.1, 10.73, 4.21, 3.88, 5.43, 132.7, 27.68, 53.83, 21.15, 35.41, 40.77]
export const CHAO1 = [996.0, 1226.0, 1272.0, 1289.0, 2490.0, 3049.0, 1992.0, 2866.0, 1057.0, 4728.0, 4693.0, 4107.0, 1356.0, 1554.0, 3355.0, 3142.0, 3082.0, 4165.0, 3287.0, 3602.0, 1694.0, 1929.0, 1446.0]
