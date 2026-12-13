// Real: trastuzumab's Fab bound to HER2 (PDB 1N8Z, Cho et al. 2003, 2.5 Angstrom). The variable
// domains of the heavy (chain B, 1-120) and light (chain A, 1-107) chains, with their CDRs. Contacts
// are heavy atoms within 4.5 Angstrom of HER2's domain IV (residue 550 on), found with gemmi; a few
// crystal contacts with HER2's other domains are left out. Buried area per residue is the solvent
// accessible area of the Fab alone less that in the complex (Shrake-Rupley, 96 points, 1.4 probe),
// and exposure is the Fab's own area over the residue's maximum.

export const HEAVY = "EVQLVESGGGLVQPGGSLRLSCAASGFNIKDTYIHWVRQAPGKGLEWVARIYPTNGYTRYADSVKGRFTISADTSKNTAYLQMNSLRAEDTAVYYCSRWGGDGFYAMDYWGQGTLVTVSS"
export const LIGHT = "DIQMTQSPSSLSASVGDRVTITCRASQDVNTAVAWYQQKPGKAPKLLIYSASFLYSGVPSRFSGSRSGTDFTLTISSLQPEDFATYYCQQHYTTPPTFGQGTKVEIK"
export const HER2 = [[550, "G"], [551, "S"], [552, "V"], [553, "T"], [554, "C"], [555, "F"], [556, "G"], [557, "P"], [558, "E"], [559, "A"], [560, "D"], [561, "Q"], [562, "C"], [563, "V"], [564, "A"], [565, "C"], [566, "A"], [567, "H"], [568, "Y"], [569, "K"], [570, "D"], [571, "P"], [572, "P"], [573, "F"], [574, "C"], [575, "V"], [576, "A"], [577, "R"], [578, "C"], [579, "P"], [580, "S"], [591, "I"], [592, "W"], [593, "K"], [594, "F"], [595, "P"], [596, "D"], [597, "E"], [598, "E"], [599, "G"], [600, "A"], [601, "C"], [602, "Q"], [603, "P"], [604, "C"], [605, "P"], [606, "I"], [607, "N"]]
/** [antibody chain, residue number, HER2 residue number] within 4.5 Angstrom. */
export const CONTACTS: ["H" | "L", number, number][] = [["L", 28, 598], ["L", 30, 596], ["L", 30, 598], ["L", 30, 600], ["L", 30, 602], ["L", 31, 602], ["L", 32, 571], ["L", 50, 603], ["L", 53, 603], ["L", 53, 604], ["L", 53, 605], ["L", 91, 571], ["L", 91, 572], ["L", 92, 569], ["L", 92, 571], ["L", 92, 572], ["L", 93, 572], ["L", 94, 560], ["L", 94, 572], ["H", 33, 558], ["H", 33, 573], ["H", 50, 558], ["H", 50, 560], ["H", 50, 573], ["H", 52, 558], ["H", 57, 557], ["H", 57, 558], ["H", 58, 558], ["H", 59, 558], ["H", 59, 560], ["H", 59, 561], ["H", 99, 572], ["H", 99, 573], ["H", 103, 570], ["H", 103, 579], ["H", 103, 591], ["H", 103, 593], ["H", 104, 593], ["H", 105, 570], ["H", 105, 571], ["H", 105, 572], ["H", 105, 573]]
export const EPITOPE = [557, 558, 560, 561, 569, 570, 571, 572, 573, 579, 591, 593, 596, 598, 600, 602, 603, 604, 605]
