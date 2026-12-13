// Real: adenylate kinase from E. coli, chain A, the open apo form 4AKE (Muller et al. 1996) and the form closed on
// the inhibitor Ap5A, 1AKE (Muller & Schulz 1992), both from RCSB. Secondary structure is the entries' own
// HELIX and SHEET records (author annotation); positions are indices into the 214 residues, residue number = index + 1.

export const SEQUENCE = "MRIILLGAPGAGKGTQAQFIMEKYGIPQISTGDMLRAAVKSGSELGKQAKDIMDAGKLVTDELVIALVKERIAQEDCRNGFLLDGFPRTIPQADAMKEAGINVDYVLEFDVPDELIVDRIVGRRVHAPSGRVYHVKFNPPKVEGKDDVTGEELTTRKDDQEETVRKRLVEYHQMTAPLIGYYSKEAEAGNTKYAKVDGTKPVAEVRADLEKILG"
/** [kind, first index, last index], H = helix, E = strand. */
export const SECONDARY: ["H" | "E", number, number][] = [["E",1,6],["H",12,23],["E",26,28],["H",30,39],["H",43,53],["H",60,72],["H",74,76],["E",80,83],["H",89,97],["E",104,109],["H",112,120],["E",122,125],["E",130,133],["H",160,186],["E",191,196],["H",201,212]]
