// Simulated, illustrative: a randomised trial of 240 patients, followed for up to four years, and a
// cohort split three ways by tumour subtype. Exponential times with administrative censoring and dropout.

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
const r = rng(11)

function arm(n: number, median: number, maxFollow = 48) {
  const time: number[] = []
  const event: boolean[] = []
  for (let i = 0; i < n; i++) {
    const t = (-Math.log(Math.max(1e-12, r())) * median) / Math.LN2
    // enrolled over three years, analysed at four: follow-up between 12 and 48 months, and some drop out
    const admin = maxFollow - r() * 36
    const drop = r() < 0.12 ? r() * admin : Infinity
    const c = Math.min(admin, drop)
    time.push(Math.round(Math.min(t, c) * 10) / 10)
    event.push(t <= c)
  }
  return { time, event }
}

export const TREATMENT = arm(120, 22)
export const CONTROL = arm(120, 13)

export const SUBTYPES = [
  { name: "Luminal A", ...arm(90, 60, 60) },
  { name: "HER2-enriched", ...arm(60, 30, 60) },
  { name: "Basal-like", ...arm(70, 18, 60) },
]
