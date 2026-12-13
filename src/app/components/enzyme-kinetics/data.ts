// Real: Puromycin (Treloar 1974, in R's datasets package). Initial velocity of an enzymatic reaction (counts/min/min)
// against substrate concentration (ppm), in cells treated with puromycin and untreated. R's nls Michaelis–Menten fit:
// treated Vmax 212.7, Km 0.0641; untreated Vmax 160.3, Km 0.0477.

/** [substrate, velocity] */
export const TREATED: [number, number][] = [[0.02, 76.0], [0.02, 47.0], [0.06, 97.0], [0.06, 107.0], [0.11, 123.0], [0.11, 139.0], [0.22, 159.0], [0.22, 152.0], [0.56, 191.0], [0.56, 201.0], [1.1, 207.0], [1.1, 200.0]]
export const UNTREATED: [number, number][] = [[0.02, 67.0], [0.02, 51.0], [0.06, 84.0], [0.06, 86.0], [0.11, 98.0], [0.11, 115.0], [0.22, 131.0], [0.22, 124.0], [0.56, 144.0], [0.56, 158.0], [1.1, 160.0]]
