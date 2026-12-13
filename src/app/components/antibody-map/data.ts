// Real: trastuzumab's Fab bound to HER2 (PDB 1N8Z, Cho et al. 2003, 2.5 Angstrom). The variable
// domains of the heavy (chain B, 1-120) and light (chain A, 1-107) chains, with their CDRs. Contacts
// are heavy atoms within 4.5 Angstrom of HER2's domain IV (residue 550 on), found with gemmi; a few
// crystal contacts with HER2's other domains are left out. Buried area per residue is the solvent
// accessible area of the Fab alone less that in the complex (Shrake-Rupley, 96 points, 1.4 probe),
// and exposure is the Fab's own area over the residue's maximum.

export const HEAVY = "EVQLVESGGGLVQPGGSLRLSCAASGFNIKDTYIHWVRQAPGKGLEWVARIYPTNGYTRYADSVKGRFTISADTSKNTAYLQMNSLRAEDTAVYYCSRWGGDGFYAMDYWGQGTLVTVSS"
export const LIGHT = "DIQMTQSPSSLSASVGDRVTITCRASQDVNTAVAWYQQKPGKAPKLLIYSASFLYSGVPSRFSGSRSGTDFTLTISSLQPEDFATYYCQQHYTTPPTFGQGTKVEIK"
export const HEAVY_REGIONS = [{"name": "FR1", "start": 0, "end": 25}, {"name": "CDR1", "start": 25, "end": 33}, {"name": "FR2", "start": 33, "end": 50}, {"name": "CDR2", "start": 50, "end": 58}, {"name": "FR3", "start": 58, "end": 96}, {"name": "CDR3", "start": 96, "end": 109}, {"name": "FR4", "start": 109, "end": 120}]
export const LIGHT_REGIONS = [{"name": "FR1", "start": 0, "end": 26}, {"name": "CDR1", "start": 26, "end": 32}, {"name": "FR2", "start": 32, "end": 49}, {"name": "CDR2", "start": 49, "end": 52}, {"name": "FR3", "start": 52, "end": 88}, {"name": "CDR3", "start": 88, "end": 97}, {"name": "FR4", "start": 97, "end": 107}]
/** Residue numbers (1-based along each domain) that touch HER2. */
export const HEAVY_CONTACTS = [33, 50, 52, 57, 58, 59, 99, 103, 104, 105]
export const LIGHT_CONTACTS = [28, 30, 31, 32, 50, 53, 91, 92, 93, 94]
/** The share of each residue's surface that is exposed in the Fab alone. */
export const HEAVY_EXPOSURE = [0.842, 0.147, 0.443, 0.022, 0.353, 0.035, 0.369, 0.268, 0.177, 0.121, 0.255, 0.029, 0.562, 0.414, 0.436, 0.169, 0.396, 0.168, 0.451, 0.0, 0.152, 0.007, 0.283, 0.095, 0.367, 0.653, 0.094, 0.44, 0.006, 0.135, 0.48, 0.026, 0.187, 0.0, 0.0, 0.0, 0.0, 0.064, 0.105, 0.25, 0.602, 0.75, 0.574, 0.305, 0.067, 0.303, 0.054, 0.0, 0.0, 0.112, 0.019, 0.186, 0.119, 0.529, 0.409, 0.408, 0.592, 0.276, 0.393, 0.193, 0.088, 0.706, 0.369, 0.0, 0.636, 0.756, 0.16, 0.019, 0.357, 0.028, 0.266, 0.299, 0.215, 0.459, 0.698, 0.556, 0.135, 0.067, 0.01, 0.113, 0.0, 0.258, 0.0, 0.267, 0.217, 0.0, 0.442, 0.567, 0.678, 0.0, 0.162, 0.0, 0.202, 0.0, 0.038, 0.0, 0.0, 0.091, 0.066, 0.056, 0.262, 0.564, 0.713, 0.178, 0.314, 0.02, 0.0, 0.098, 0.222, 0.099, 0.024, 0.41, 0.152, 0.139, 0.228, 0.0, 0.075, 0.071, 0.195, 0.638]
export const LIGHT_EXPOSURE = [0.566, 0.037, 0.483, 0.05, 0.514, 0.02, 0.399, 0.309, 0.523, 0.412, 0.125, 0.334, 0.059, 0.259, 0.466, 0.452, 0.37, 0.616, 0.029, 0.358, 0.0, 0.211, 0.0, 0.497, 0.062, 0.391, 0.385, 0.419, 0.02, 0.402, 0.296, 0.153, 0.0, 0.0, 0.004, 0.0, 0.089, 0.073, 0.262, 0.372, 0.731, 0.483, 0.156, 0.014, 0.536, 0.028, 0.031, 0.0, 0.212, 0.272, 0.029, 0.396, 0.482, 0.348, 0.16, 0.659, 0.789, 0.143, 0.355, 0.665, 0.16, 0.029, 0.348, 0.075, 0.359, 0.349, 0.562, 0.458, 0.278, 0.211, 0.005, 0.18, 0.006, 0.088, 0.006, 0.4, 0.276, 0.0, 0.209, 0.157, 0.343, 0.012, 0.026, 0.01, 0.194, 0.0, 0.034, 0.0, 0.0, 0.0, 0.159, 0.452, 0.331, 0.269, 0.166, 0.014, 0.168, 0.098, 0.021, 0.609, 0.054, 0.0, 0.225, 0.0, 0.253, 0.0, 0.412]
