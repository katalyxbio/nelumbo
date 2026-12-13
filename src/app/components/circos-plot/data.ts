import type { CircosLink, CircosTrack } from "@/registry/nelumbo/ui/circos-plot"

// Simulated, illustrative: one tumour's genome. Copy number in 2 Mb bins (gains of 1q and 8q, losses of 4
// and 17p), mutations per 5 Mb, and the structural variants found, some of them named fusions.

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
const r = rng(17)
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r())

const LENGTHS: Record<string, number> = {
  "1": 248956422, "2": 242193529, "3": 198295559, "4": 190214555, "5": 181538259, "6": 170805979, "7": 159345973, "8": 145138636,
  "9": 138394717, "10": 133797422, "11": 135086622, "12": 133275309, "13": 114364328, "14": 107043718, "15": 101991189, "16": 90338345,
  "17": 83257441, "18": 80373285, "19": 58617616, "20": 64444167, "21": 46709983, "22": 50818468, X: 156040895,
}
const EVENTS = [
  { chr: "1", start: 145e6, end: 249e6, log2: 0.42 },
  { chr: "4", start: 0, end: 191e6, log2: -0.6 },
  { chr: "8", start: 101e6, end: 146e6, log2: 0.45 },
  { chr: "8", start: 125e6, end: 130.5e6, log2: 1.5 },
  { chr: "17", start: 0, end: 24e6, log2: -0.62 },
  { chr: "20", start: 0, end: 65e6, log2: 0.4 },
  { chr: "13", start: 30e6, end: 60e6, log2: -0.55 },
]

const copyNumber: CircosTrack["data"] = []
const mutations: CircosTrack["data"] = []
for (const [chr, len] of Object.entries(LENGTHS)) {
  for (let pos = 1e6; pos < len; pos += 2e6) {
    const ev = EVENTS.filter((e) => e.chr === chr && pos >= e.start && pos <= e.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0]
    copyNumber.push({ chr, pos, value: (ev?.log2 ?? 0) + gauss() * 0.07 })
  }
  for (let pos = 2.5e6; pos < len; pos += 5e6) {
    // a kataegis-like cluster on 6p and 19, otherwise a few a Mb
    const burst = (chr === "6" && pos > 30e6 && pos < 45e6) || (chr === "19" && pos > 10e6 && pos < 20e6) ? 9 : 0
    mutations.push({ chr, pos, value: Math.max(0.2, 2.2 + burst * r() + gauss() * 0.7) })
  }
}

export const TRACKS: CircosTrack[] = [
  { name: "Copy number (log₂)", kind: "bars", data: copyNumber, color: "red", negative: "blue", domain: [-1.5, 1.5] },
  { name: "Mutations per Mb", kind: "points", data: mutations, color: "purple" },
]

export const LINKS: CircosLink[] = [
  { a: { chr: "9", pos: 130_700_000 }, b: { chr: "22", pos: 23_200_000 }, kind: "Translocation", label: "BCR::ABL1" },
  { a: { chr: "8", pos: 127_700_000 }, b: { chr: "14", pos: 105_600_000 }, kind: "Translocation", label: "IGH::MYC" },
  { a: { chr: "12", pos: 11_900_000 }, b: { chr: "21", pos: 34_800_000 }, kind: "Translocation", label: "ETV6::RUNX1" },
  { a: { chr: "2", pos: 29_400_000 }, b: { chr: "2", pos: 42_300_000 }, kind: "Inversion", label: "EML4::ALK" },
  { a: { chr: "21", pos: 38_400_000 }, b: { chr: "21", pos: 41_500_000 }, kind: "Deletion", label: "TMPRSS2::ERG" },
  { a: { chr: "3", pos: 60_000_000 }, b: { chr: "11", pos: 69_500_000 }, kind: "Translocation" },
  { a: { chr: "5", pos: 150_000_000 }, b: { chr: "17", pos: 40_000_000 }, kind: "Translocation" },
  { a: { chr: "1", pos: 160_000_000 }, b: { chr: "1", pos: 205_000_000 }, kind: "Duplication" },
  { a: { chr: "6", pos: 33_000_000 }, b: { chr: "6", pos: 44_000_000 }, kind: "Inversion" },
  { a: { chr: "10", pos: 89_000_000 }, b: { chr: "10", pos: 95_000_000 }, kind: "Deletion" },
  { a: { chr: "8", pos: 126_000_000, end: 130_500_000 }, b: { chr: "16", pos: 78_000_000, end: 80_000_000 }, kind: "Insertion" },
  { a: { chr: "7", pos: 55_000_000 }, b: { chr: "X", pos: 66_800_000 }, kind: "Translocation" },
  { a: { chr: "15", pos: 74_000_000 }, b: { chr: "17", pos: 41_000_000 }, kind: "Translocation", label: "PML::RARA" },
]

export const KINDS = [
  { name: "Translocation", color: "red" as const },
  { name: "Inversion", color: "green" as const },
  { name: "Deletion", color: "blue" as const },
  { name: "Duplication", color: "orange" as const },
  { name: "Insertion", color: "purple" as const },
]
