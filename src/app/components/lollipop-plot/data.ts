import type { LollipopDomain, LollipopMutation, MutationType } from "@/registry/nelumbo/ui/lollipop-plot"

// Simulated: TP53 mutations in a cohort, hotspots at the residues known for them, counts made up.

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Human TP53 (UniProt P04637), 393 residues
const TP53 =
  "MEEPQSDPSVEPPLSQETFSDLWKLLPENNVLSPLPSQAMDDLMLSPDDIEQWFTEDPGPDEAPRMPEAAPPVAPAPAAPTPAAPAPAPSWPLSSSVPSQKTYQGSYGFRLGFLHSGTAKSVTCTYSPALNKMFCQLAKTCPVQLWVDSTPPPGTRVRAMAIYKQSQHMTEVVRRCPHHERCSDSDGLAPPQHLIRVEGNLRVEYLDDRNTFRHSVVVPYEPPEVGSDCTTIHYNYMCNSSCMGGMNRRPILTIITLEDSSGNLLGRNSFEVRVCACPGRDRRTEEENLRKKGEPHHELPPGSTKRALPNNTSSSPQPKKKPLDGEYFTLQIRGRERFEMFRELNEALELKDAQAGKEPGGSRAHSSHLKSKKGQSTSRHKKLMFKTEGPDSD"

export const LENGTH = TP53.length
export const DOMAINS: LollipopDomain[] = [
  { start: 6, end: 30, name: "TAD1" },
  { start: 35, end: 59, name: "TAD2" },
  { start: 64, end: 92, name: "Pro-rich" },
  { start: 102, end: 292, name: "DNA-binding" },
  { start: 323, end: 356, name: "Tetramer" },
]

const AA = "ACDEFGHIKLMNPQRSTVWY"
function cohort(seed: number, hot: [number, string[], number][], background: number, truncShare: number): LollipopMutation[] {
  const rand = mulberry32(seed)
  const out: LollipopMutation[] = []
  for (const [pos, alts, n] of hot) for (let k = 0; k < n; k++) {
    const alt = alts[Math.floor(rand() ** 1.6 * alts.length)]
    out.push({ position: pos, type: "missense", label: `${TP53[pos - 1]}${pos}${alt}` })
  }
  for (let k = 0; k < background; k++) {
    // most in the DNA-binding domain
    const pos = rand() < 0.82 ? 102 + Math.floor(rand() * 191) : 1 + Math.floor(rand() * LENGTH)
    const ref = TP53[pos - 1]
    const u = rand()
    const type: MutationType = u < truncShare ? "truncating" : u < truncShare + 0.05 ? "inframe" : u < truncShare + 0.1 ? "splice" : "missense"
    const label = type === "truncating" ? (rand() < 0.5 ? `${ref}${pos}*` : `${ref}${pos}fs`) : type === "inframe" ? `${ref}${pos}del` : type === "splice" ? `X${pos}_splice` : `${ref}${pos}${AA[Math.floor(rand() * 20)]}`
    out.push({ position: pos, type, label })
  }
  return out
}

export const SOMATIC = cohort(
  3,
  [
    [175, ["H", "C", "G"], 42],
    [248, ["Q", "W", "L"], 38],
    [273, ["H", "C", "L"], 36],
    [245, ["S", "D", "C"], 17],
    [249, ["S", "M"], 16],
    [282, ["W", "G"], 15],
    [220, ["C"], 10],
    [213, ["*"], 0],
    [176, ["F", "Y"], 7],
    [158, ["H", "L"], 7],
  ],
  210,
  0.24
)

export const GERMLINE = cohort(
  9,
  [
    [337, ["H"], 14],
    [248, ["Q", "W"], 9],
    [175, ["H"], 6],
    [273, ["H", "C"], 7],
    [245, ["S"], 4],
  ],
  40,
  0.18
)
