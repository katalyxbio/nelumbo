import { parseSam } from "@/registry/nelumbo/ui/read-pileup"

// Simulated, illustrative: 50 bp reads over 80 bases around BRAF V600E (chr7:140,753,336 A>T on the
// forward strand, GRCh38) in a tumour at about 40% allele fraction, with a heterozygous germline SNP, a
// small subclonal deletion, an insertion seen in two reads only, a few soft-clipped reads and the odd
// sequencing error. The reference is invented: only the coordinates and the variant are BRAF's.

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
const r = rng(3)
const B = "ACGT"
const other = (b: string) => B.replace(b, "")[Math.floor(r() * 3)]

export const CHR = "7"
export const START = 140_753_296
const LEN = 80
const PAD = 60
const F0 = START - PAD
let full = Array.from({ length: LEN + 2 * PAD }, () => B[Math.floor(r() * 4)]).join("")
const V1 = 140_753_336 // BRAF V600E, A>T
const V2 = START + 62 // germline, C>T
const D0 = START + 14 // a 2 bp deletion
const I0 = START + 70 // an insertion in two reads
const set = (pos: number, b: string) => (full = full.slice(0, pos - F0) + b + full.slice(pos - F0 + 1))
set(V1, "A")
set(V2, "C")
export const REFERENCE = full.slice(PAD, PAD + LEN)

const READ = 50
const lines: string[] = ["@HD\tVN:1.6\tSO:coordinate", `@SQ\tSN:chr${CHR}\tLN:159345973`]
let insertions = 0
for (let k = 0; k < 120; k++) {
  const pos = F0 + 10 + Math.floor(r() * (LEN + 2 * PAD - READ - 20))
  if (pos + READ < START || pos > START + LEN) {
    k--
    continue
  }
  const somatic = r() < 0.42
  const germ = r() < 0.5
  const del = r() < 0.3
  const ins = insertions < 2 && pos < I0 - 8 && pos + READ > I0 + 8 && r() < 0.2
  if (ins) insertions++
  const clip = r() < 0.06 ? 6 + Math.floor(r() * 6) : 0
  const ops: [string, number][] = []
  const push = (op: string, n: number) => (ops.length && ops[ops.length - 1][0] === op ? (ops[ops.length - 1][1] += n) : ops.push([op, n]))
  let seq = ""
  if (clip) {
    for (let j = 0; j < clip; j++) seq += B[Math.floor(r() * 4)]
    push("S", clip)
  }
  let p = pos
  while (seq.length < READ) {
    if (del && p === D0) {
      push("D", 2)
      p += 2
      continue
    }
    if (ins && p === I0) {
      seq += "GA"
      push("I", 2)
    }
    let b = full[p - F0]
    if (p === V1 && somatic) b = "T"
    if (p === V2 && germ) b = "T"
    if (r() < 0.004) b = other(b)
    seq += b
    push("M", 1)
    p++
  }
  seq = seq.slice(0, READ)
  // trim the last op so the CIGAR matches the read's length
  let n = ops.reduce((s, [op, l]) => s + (op === "D" ? 0 : l), 0)
  while (n > READ) {
    const last = ops[ops.length - 1]
    const cut = Math.min(last[1], n - READ)
    last[1] -= cut
    n -= cut
    if (!last[1]) ops.pop()
  }
  const flag = r() < 0.5 ? 0 : 16
  lines.push([`read${k + 1}`, flag, `chr${CHR}`, pos, 60, ops.map(([op, l]) => `${l}${op}`).join(""), "*", 0, 0, seq, "*"].join("\t"))
}
export const SAM = lines.join("\n")
export const READS = parseSam(SAM)
