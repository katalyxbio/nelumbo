// Simulated, illustrative: the pLDDT and predicted aligned error a structure prediction gives for
// calmodulin (its real sequence and lobes: two EF-hand pairs joined by a central linker), and for a
// designed three-helix binder on a target domain. Shaped like AlphaFold's output, drawn from a seeded
// generator so the page is the same each load; not a model's real numbers.

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// a smooth wobble along a chain: a few random sines
function wobble(r: () => number, n: number, amp: number) {
  const waves = Array.from({ length: 4 }, () => ({ f: 0.04 + r() * 0.25, p: r() * 6.28, a: amp * (0.4 + r() * 0.6) }))
  return Array.from({ length: n }, (_, i) => waves.reduce((s, w) => s + w.a * Math.sin(w.f * i + w.p), 0) / 2)
}

export const CALMODULIN = "MADQLTEEQIAEFKEAFSLFDKDGDGTITTKELGTVMRSLGQNPTEAELQDMINEVDADGNGTIDFPEFLTMMARKMKDTDSEEEIREAFRVFDKDGNGYISAAELRHVMTNLGEKLTDEEVDEMIREADIDGDGQVNYEEFVQMMTAK"

// lobes as indices [start, end): N-lobe 5–76, C-lobe 82–147 in UniProt numbering
const N_LOBE: [number, number] = [4, 76]
const C_LOBE: [number, number] = [81, 147]
const EF_LOOPS = [
  [20, 32],
  [56, 68],
  [93, 105],
  [129, 141],
]

function calmodulin() {
  const r = mulberry32(7)
  const n = CALMODULIN.length
  const w = wobble(r, n, 3)
  const plddt = Array.from({ length: n }, (_, i) => {
    let v = 93 + w[i]
    for (const [a, b] of EF_LOOPS) if (i >= a - 2 && i < b + 2) v -= 7 * Math.sin((Math.PI * (i - a + 2)) / (b - a + 4)) ** 2
    v += (r() - 0.5) * 1.2
    if (i < 4) v = 42 + i * 10 + w[i]
    if (i >= 70 && i < 86) v -= 17 * Math.exp(-(((i - 78) / 3.5) ** 2))
    if (i >= 145) v = 84 - (i - 145) * 11 + w[i]
    return Math.round(Math.max(25, Math.min(98.5, v)) * 10) / 10
  })
  const lobe = (i: number) => (i >= N_LOBE[0] && i < N_LOBE[1] ? 0 : i >= C_LOBE[0] && i < C_LOBE[1] ? 1 : -1)
  const cross = wobble(r, n, 1.2)
  const pae = plddt.map((pi, i) =>
    plddt.map((pj, j) => {
      const li = lobe(i)
      const lj = lobe(j)
      let e: number
      if (li >= 0 && li === lj) e = 0.9 + (Math.abs(i - j) / 25) * 0.6 + (100 - pj) * 0.11 + (100 - pi) * 0.03
      else e = 15.5 + cross[i] + cross[j] + (100 - pj) * 0.14 + (100 - pi) * 0.05
      // neighbours along the chain stay placed relative to each other, even across the linker
      e = Math.min(e, 1.2 + Math.abs(i - j) * 0.55 + (100 - pj) * 0.08)
      if (pj < 60) e = Math.max(e, 16 + (60 - pj) * 0.3)
      e += (r() - 0.5) * 0.8
      return Math.round(Math.max(0.3, Math.min(31.75, e)) * 10) / 10
    })
  )
  return { plddt, pae }
}

export const CAM = calmodulin()
export const CAM_DOMAINS = [
  { start: N_LOBE[0], end: N_LOBE[1], label: "N-lobe" },
  { start: C_LOBE[0], end: C_LOBE[1], label: "C-lobe" },
]

// a target domain of 118 residues (a flexible loop at 52–61) and a binder of 64 (three helices)
function complex() {
  const r = mulberry32(23)
  const nA = 118
  const nB = 64
  const wA = wobble(r, nA, 3)
  const wB = wobble(r, nB, 3)
  const plA = Array.from({ length: nA }, (_, i) => {
    let v = 90 + wA[i]
    v -= 26 * Math.exp(-(((i - 55.5) / 3.2) ** 2))
    v -= 18 * Math.exp(-i / 1.6)
    return Math.round(Math.max(30, Math.min(97, v)) * 10) / 10
  })
  const plB = Array.from({ length: nB }, (_, i) => {
    let v = 88 + wB[i]
    v -= 8 * Math.exp(-(((i - 21) / 2) ** 2)) + 8 * Math.exp(-(((i - 43) / 2) ** 2))
    v -= 16 * Math.exp(-i / 1.5) + 16 * Math.exp(-(nB - 1 - i) / 1.5)
    return Math.round(Math.max(30, Math.min(97, v)) * 10) / 10
  })
  const plddt = [...plA, ...plB]
  const n = nA + nB
  const chainOf = (i: number) => (i < nA ? 0 : 1)
  // the binder's second helix (B 26–40) packs on the target's 70–95
  const iface = (i: number) => (i < nA ? Math.exp(-(((i - 82) / 10) ** 2)) : Math.exp(-(((i - nA - 33) / 7) ** 2)))
  const pae = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      const pi = plddt[i]
      const pj = plddt[j]
      let e: number
      if (chainOf(i) === chainOf(j)) e = 1 + (Math.abs(i - j) / 30) * 0.8 + (100 - pj) * 0.12 + (100 - pi) * 0.03
      else e = 7 - 2.5 * (iface(i) + iface(j)) + (100 - pj) * 0.16 + (100 - pi) * 0.06
      e += (r() - 0.5) * 1
      return Math.round(Math.max(0.3, Math.min(31.75, e)) * 10) / 10
    })
  )
  return { plddt, pae, chains: [{ id: "A", length: nA }, { id: "B", length: nB }] }
}

export const BINDER = complex()

// Calmodulin's secondary structure from its crystal structure (PDB 1CLL): seven helices and the
// short paired strands of its four EF-hand loops, in UniProt numbering.
export const CAM_SS = "-----HHHHHHHHHHHHHHH-------EEHHHHHHHHH-------HHHHHHHHHHH-------EEHHHHHHHHHHHHHHHHHHHHHHHHHHHH-------EEHHHHHHHHHH------HHHHHHHHHHH-------EEHHHHHHHHH--"

// the binder as ESMFold might score it alone: lower at the termini and the turns
export const BINDER_ALONE = BINDER.plddt.map((v, i) => (i < 118 ? v - 6 - 4 * Math.sin(i / 9) : v - 9 - 6 * Math.cos((i - 118) / 6)))
// the complex's secondary structure: the target's sheet and helices, and the binder's three helices
export const BINDER_SS =
  "--EEEEE---HHHHHHHHHH----EEEEEE---EEEEE----HHHHHHHHH---------------EEEEEE----HHHHHHHHHHHHHHHH---EEEEEE----HHHHHHHHH----" +
  "--HHHHHHHHHHHHHHHHH----HHHHHHHHHHHHHHHHH----HHHHHHHHHHHHHHHHHH--"
