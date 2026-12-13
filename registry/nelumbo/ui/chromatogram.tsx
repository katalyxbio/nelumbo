"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/nelumbo/ui/button"
import { Icon } from "@/registry/nelumbo/ui/icon"
import { IconButton } from "@/registry/nelumbo/ui/icon-button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/registry/nelumbo/ui/table"
import {
  readChromatogram,
  signalKind,
  type ChromatogramRun as ChromatogramData,
  type ChromatogramFraction,
  type ChromatogramPeak,
  type ChromatogramSignal,
  type ChromatogramSignalKind,
} from "@/registry/nelumbo/ui/chromatogram-formats"

export * from "@/registry/nelumbo/ui/chromatogram-formats"

/**
 * Nelumbo Chromatogram
 *
 * A separation as the instrument recorded it, in the chart family's language:
 * the detector's trace over an area fading down in its color, every peak
 * filled to its baseline with its retention on a tonal pill over the apex,
 * the other signals (conductivity, the %B gradient, pH, pressure) as thinner
 * lines on scales of their own with their value at the right, fractions as a
 * row of tiles under the trace, injections as a dotted line. One peak is in
 * focus: the big readout says where it elutes, its share of the area, its
 * height and width and the fractions it went into; a line and a ring mark it,
 * its pill turns inverse, the arrow keys move it. Hovered, the readout follows
 * the pointer through every signal. Drag across the trace to zoom; a strip of
 * the whole run appears under it to pan with, and a double click goes back.
 *
 *   const run = await readChromatogram(file)        // .cdf, .ch, .res, .csv, .asc, .txt
 *   <Chromatogram data={run} />
 *   <ChromatogramPeakTable data={run} />
 *   <ChromatogramDrop onOpen={setRun} />             // a place to drop files
 *
 * Peaks come from the file when it has a peak table (AIA, LabSolutions), and
 * are found otherwise (`findPeaks`: a smoothed trace, a SNIP baseline, apexes
 * that stand out of the noise by their prominence, valley drop lines between
 * peaks that don't return to the baseline, areas against a straight baseline
 * under each cluster). To share them and the peak in focus between the chart
 * and the table, compute them once with `chromatogramPeaks` and pass `peaks`,
 * `peak` and `onPeakChange` to both.
 *
 * The x axis is the file's: retention time in minutes, or elution volume in
 * mL for an ÄKTA. Signal colors follow what they measure: absorbance blue,
 * conductivity orange, the gradient purple, pH green, pressure red,
 * temperature amber.
 */

type Peak = ChromatogramPeak & { height: number; area: number; width: number; baseline: [number, number] }

// ---------------------------------------------------------------- numbers

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** The first index whose x is at least `v`. */
function lowerBound(x: ArrayLike<number>, v: number) {
  let lo = 0
  let hi = x.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (x[m] < v) lo = m + 1
    else hi = m
  }
  return lo
}

/** The signal's value at `at`, between its two nearest points. */
export function valueAt(signal: Pick<ChromatogramSignal, "x" | "y">, at: number) {
  const { x, y } = signal
  if (!x.length) return NaN
  const i = lowerBound(x, at)
  if (i <= 0) return y[0]
  if (i >= x.length) return y[x.length - 1]
  const t = (at - x[i - 1]) / (x[i] - x[i - 1] || 1)
  return y[i - 1] + (y[i] - y[i - 1]) * t
}

function niceStep(span: number, target: number) {
  const raw = span / Math.max(1, target)
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p
}

function ticks(lo: number, hi: number, target: number) {
  if (!(hi > lo)) return [lo]
  const step = niceStep(hi - lo, target)
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v)
  return out
}

const decimals = (step: number) => Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)))

/** A value as a person would read it off the trace: fewer decimals the bigger it is. */
export function formatSignal(v: number) {
  if (!Number.isFinite(v)) return "–"
  const a = Math.abs(v)
  const s = a >= 1000 ? Math.round(v).toLocaleString("en-US") : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : v.toFixed(3)
  return s.replace(/^-/, "−")
}

/** Retention time or volume: two decimals. */
export function formatX(v: number) {
  return Number.isFinite(v) ? v.toFixed(2).replace(/^-/, "−") : "–"
}

const formatArea = (v: number) =>
  !Number.isFinite(v) ? "–" : Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : Math.abs(v) >= 1 ? v.toFixed(1) : v.toPrecision(2)

// ---------------------------------------------------------------- peaks

export type FindPeaksOptions = {
  /** A peak must stand out by this share of the tallest one. Default 0.02. */
  threshold?: number
  /** At most this many, the largest by area. Default 40. */
  maxPeaks?: number
  /** Only between these x values. */
  from?: number
  to?: number
}

/** Moving average, twice (a triangle), over an odd window. */
function smooth(y: ArrayLike<number>, w: number) {
  const n = y.length
  let a = Float64Array.from(y)
  if (w < 3) return a
  const h = w >> 1
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float64Array(n)
    let sum = 0
    let count = 0
    for (let i = -h; i < n; i++) {
      const add = i + h
      if (add < n) {
        sum += a[add]
        count++
      }
      const drop = i - h - 1
      if (drop >= 0) {
        sum -= a[drop]
        count--
      }
      if (i >= 0) out[i] = sum / count
    }
    a = out
  }
  return a
}

/** SNIP: the background under the peaks, clipped from below, worked on at most 1500 points and spread back. */
function snipBaseline(y: Float64Array, iterations = 8) {
  const n = y.length
  const m = Math.min(n, 1500)
  const k = n / m
  const at = new Float64Array(m)
  const v = new Float64Array(m)
  for (let j = 0; j < m; j++) {
    const i0 = Math.floor(j * k)
    const i1 = Math.max(i0 + 1, Math.floor((j + 1) * k))
    let lo = Infinity
    let li = i0
    for (let i = i0; i < i1; i++)
      if (y[i] < lo) {
        lo = y[i]
        li = i
      }
    v[j] = lo
    at[j] = li
  }
  const P = Math.max(2, Math.round(m / iterations))
  let a = v
  for (let p = 1; p <= P; p++) {
    const next = Float64Array.from(a)
    for (let j = p; j < m - p; j++) next[j] = Math.min(a[j], (a[j - p] + a[j + p]) / 2)
    a = next
  }
  // back to every point
  const b = new Float64Array(n)
  let j = 0
  for (let i = 0; i < n; i++) {
    while (j < m - 2 && at[j + 1] < i) j++
    const t = clamp((i - at[j]) / (at[j + 1] - at[j] || 1), 0, 1)
    b[i] = m > 1 ? a[j] + (a[j + 1] - a[j]) * t : a[0]
  }
  return b
}

/**
 * Peaks in a signal, the way integration software finds them: apexes that
 * stand out of the noise by their prominence, each running out to where the
 * trace meets the baseline, or to a drop line at the valley it shares with
 * its neighbour; the area above a straight baseline under each cluster.
 */
export function findPeaks(signal: Pick<ChromatogramSignal, "x" | "y">, options: FindPeaksOptions = {}): Peak[] {
  const { threshold = 0.02, maxPeaks = 40 } = options
  const X = signal.x
  const n = X.length
  if (n < 8) return []
  const i0 = options.from !== undefined ? lowerBound(X, options.from) : 0
  const i1 = options.to !== undefined ? Math.min(n, lowerBound(X, options.to)) : n
  const raw = Float64Array.from({ length: i1 - i0 }, (_, i) => signal.y[i0 + i])
  const x = Float64Array.from({ length: i1 - i0 }, (_, i) => X[i0 + i])
  const N = raw.length
  if (N < 8) return []
  const w = clamp(Math.round(N / 1500) | 1, 3, 25)
  const sm = smooth(raw, w)
  const base = snipBaseline(sm)
  const s = sm.map((v, i) => v - base[i])
  // noise: the median step between neighbours
  const steps = new Float64Array(N - 1)
  for (let i = 1; i < N; i++) steps[i - 1] = Math.abs(raw[i] - raw[i - 1])
  steps.sort()
  const noise = (steps[steps.length >> 1] * 1.4826) / Math.SQRT2 || 1e-9
  let top = 0
  for (let i = 0; i < N; i++) top = Math.max(top, s[i])
  if (top <= 0) return []
  const minProm = Math.max(threshold * top, 6 * noise)
  // apexes
  const cand: number[] = []
  for (let i = 1; i < N - 1; i++) {
    if (s[i] < minProm || !(s[i] > s[i - 1]) || s[i] < s[i + 1]) continue
    // the end of a plateau: walk to its far side
    let j = i
    while (j < N - 1 && s[j + 1] === s[i]) j++
    if (j < N - 1 && s[j + 1] > s[i]) continue
    cand.push((i + j) >> 1)
  }
  // prominence: the drop to the higher of the lowest points on either side before a taller apex
  const kept: number[] = []
  for (const i of cand) {
    let l = i
    let lMin = s[i]
    while (l > 0 && s[l - 1] <= s[i]) {
      l--
      if (s[l] < lMin) lMin = s[l]
    }
    let r = i
    let rMin = s[i]
    while (r < N - 1 && s[r + 1] <= s[i]) {
      r++
      if (s[r] < rMin) rMin = s[r]
    }
    if (s[i] - Math.max(lMin, rMin) >= minProm) kept.push(i)
  }
  if (!kept.length) return []
  // bounds: back to the baseline, or a drop line at the valley between two peaks
  const ends = kept.map((i) => Math.max(2.5 * noise, s[i] * 0.004))
  const valley = (a: number, b: number) => {
    let v = a
    for (let k = a; k <= b; k++) if (s[k] < s[v]) v = k
    return v
  }
  const bounds = kept.map((i, k) => {
    const prev = k > 0 ? kept[k - 1] : 0
    const next = k < kept.length - 1 ? kept[k + 1] : N - 1
    const vl = k > 0 ? valley(prev, i) : 0
    const vr = k < kept.length - 1 ? valley(i, next) : N - 1
    let a = i
    while (a > vl && s[a] > ends[k]) a--
    let b = i
    while (b < vr && s[b] > ends[k]) b++
    return { a, b, dropL: a === vl && k > 0 && s[vl] > ends[k], dropR: b === vr && k < kept.length - 1 && s[vr] > ends[k] }
  })
  // clusters joined by drop lines share one straight baseline
  const peaks: Peak[] = []
  let c0 = 0
  for (let k = 0; k < kept.length; k++) {
    if (bounds[k].dropR && k < kept.length - 1) continue
    const ia = bounds[c0].a
    const ib = bounds[k].b
    const xa = x[ia]
    const xb = x[ib]
    const ba = base[ia] + Math.min(0, s[ia])
    const bb = base[ib] + Math.min(0, s[ib])
    const line = (xx: number) => ba + ((bb - ba) * (xx - xa)) / (xb - xa || 1)
    for (let q = c0; q <= k; q++) {
      const { a, b } = bounds[q]
      const i = kept[q]
      let area = 0
      for (let p = a; p < b; p++) area += ((raw[p] - line(x[p]) + raw[p + 1] - line(x[p + 1])) / 2) * (x[p + 1] - x[p])
      // smoothing flattens a narrow peak: its top is the highest raw point near the smoothed one,
      // and the apex lies between samples, on a parabola through it and its neighbours
      let t = i
      for (let q2 = Math.max(a, i - w); q2 <= Math.min(b, i + w); q2++) if (raw[q2] > raw[t]) t = q2
      const tl = Math.max(0, t - 1)
      const tr = Math.min(N - 1, t + 1)
      const d = raw[tl] - 2 * raw[t] + raw[tr]
      const off = d < 0 ? clamp((raw[tl] - raw[tr]) / (2 * d), -0.5, 0.5) : 0
      const apex = x[t] + off * (x[tr] - x[t])
      const height = raw[t] - line(x[t])
      peaks.push({
        apex,
        start: x[a],
        end: x[b],
        height,
        area,
        width: halfWidth(x, raw.length > 4000 ? sm : raw, line, t, a, b, height),
        baseline: [line(x[a]), line(x[b])],
      })
    }
    c0 = k + 1
  }
  const big = peaks.filter((p) => p.area > 0 && p.height > 0)
  return (big.length > maxPeaks ? [...big].sort((a, b) => b.area - a.area).slice(0, maxPeaks) : big).sort((a, b) => a.apex - b.apex)
}

function halfWidth(x: ArrayLike<number>, y: ArrayLike<number>, line: (x: number) => number, i: number, a: number, b: number, height: number) {
  const half = height / 2
  const over = (k: number) => y[k] - line(x[k])
  let l = i
  while (l > a && over(l) > half) l--
  let r = i
  while (r < b && over(r) > half) r++
  const cross = (p: number, q: number) => {
    const vp = over(p)
    const vq = over(q)
    return x[p] + ((half - vp) / (vq - vp || 1)) * (x[q] - x[p])
  }
  const xl = l < i ? cross(l, l + 1) : x[a]
  const xr = r > i ? cross(r - 1, r) : x[b]
  return Math.max(0, xr - xl)
}

/** A peak from a file, with its baseline, height and width filled in from the trace where the file leaves them out. */
function completePeak(signal: Pick<ChromatogramSignal, "x" | "y">, p: ChromatogramPeak): Peak {
  const baseline = p.baseline ?? [valueAt(signal, p.start), valueAt(signal, p.end)]
  const line = (xx: number) => baseline[0] + ((baseline[1] - baseline[0]) * (xx - p.start)) / (p.end - p.start || 1)
  const x = signal.x
  const a = lowerBound(x, p.start)
  const b = Math.max(a, Math.min(x.length - 1, lowerBound(x, p.end)))
  const i = clamp(lowerBound(x, p.apex), a, b)
  const height = p.height ?? valueAt(signal, p.apex) - line(p.apex)
  let area = p.area
  if (area === undefined) {
    area = 0
    for (let k = a; k < b; k++) area += ((signal.y[k] - line(x[k]) + signal.y[k + 1] - line(x[k + 1])) / 2) * (x[k + 1] - x[k])
  }
  return { ...p, baseline, height, area, width: p.width ?? halfWidth(x, signal.y, line, i, a, b, valueAt(signal, p.apex) - line(p.apex)) }
}

/** The peaks of a run's signal: the file's own table for signals[0] when it has one, else found. */
export function chromatogramPeaks(data: ChromatogramData, { signal = 0, ...options }: FindPeaksOptions & { signal?: number } = {}): Peak[] {
  const s = data.signals[signal]
  if (!s) return []
  if (signal === 0 && data.peaks?.length) return data.peaks.map((p) => completePeak(s, p)).sort((a, b) => a.apex - b.apex)
  return findPeaks(s, options)
}

/** The fractions a stretch went into, waste left out. */
export function fractionsIn(fractions: ChromatogramFraction[] | undefined, start: number, end: number) {
  return (fractions ?? []).filter((f) => !f.waste && f.end > start && f.start < end)
}

const sayFractions = (fs: ChromatogramFraction[]) =>
  !fs.length ? "" : fs.length === 1 ? `fraction ${fs[0].label}` : fs.length === 2 ? `fractions ${fs[0].label} and ${fs[1].label}` : `fractions ${fs[0].label} to ${fs[fs.length - 1].label}`

// ---------------------------------------------------------------- colors

const KIND_COLOR: Record<ChromatogramSignalKind, string> = {
  absorbance: "blue",
  fluorescence: "green",
  fid: "blue",
  refractive: "blue",
  conductivity: "orange",
  gradient: "purple",
  ph: "green",
  pressure: "red",
  temperature: "amber",
  flow: "cyan",
  other: "pink",
}

/** A color role per signal, by what it measures; a second absorbance takes the next free one. */
export function signalColors(signals: ChromatogramSignal[]) {
  const used = new Set<string>()
  const out: string[] = new Array(signals.length)
  const wants = signals.map((s) => KIND_COLOR[signalKind(s)])
  // first every signal whose color is still free, in order; then the rest from what's left
  wants.forEach((w, i) => {
    if (!used.has(w)) {
      used.add(w)
      out[i] = w
    }
  })
  const spare = ["cyan", "pink", "amber", "red", "green", "purple", "orange", "blue"]
  wants.forEach((w, i) => {
    if (out[i]) return
    const c = spare.find((x) => !used.has(x)) ?? w
    used.add(c)
    out[i] = c
  })
  return out.map((c) => `var(--${c})`)
}

const tint = (c: string, pct: number) => `color-mix(in oklab, ${c} ${pct}%, transparent)`

const LABEL: Partial<Record<ChromatogramSignalKind, string>> = { gradient: "Gradient", conductivity: "Conductivity", ph: "pH", pressure: "Pressure", temperature: "Temperature", flow: "Flow" }

/** A signal's name for people: "UV 1_280" → "UV 280 nm", "Conc B" kept. */
export function signalLabel(s: ChromatogramSignal) {
  const uv = /^UV\s*\d*_(\d{3})/i.exec(s.name)
  if (uv) return `UV ${uv[1]} nm`
  if (/^cond$/i.test(s.name)) return "Conductivity"
  if (/^temp$/i.test(s.name)) return "Temperature"
  if (s.name === "UV" && s.unit && /mau/i.test(s.unit)) return "UV"
  return s.name || LABEL[signalKind(s)] || "Signal"
}

const unitOf = (s: ChromatogramSignal) => (s.unit === "mAu" ? "mAU" : s.unit) ?? ""

// ---------------------------------------------------------------- drawing helpers

function useWidth() {
  const ref = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * The trace between two x values as screen points, at most two a pixel
 * column (its lowest and highest, in order), so a run of a hundred thousand
 * points draws as fast as one of a thousand and keeps every spike.
 */
function screenPoints(s: Pick<ChromatogramSignal, "x" | "y">, x0: number, x1: number, xOf: (v: number) => number, yOf: (v: number) => number) {
  const { x, y } = s
  const a = Math.max(0, lowerBound(x, x0) - 1)
  const b = Math.min(x.length, lowerBound(x, x1) + 1)
  const pts: [number, number][] = []
  let col = NaN
  let lo = 0
  let hi = 0
  let loI = 0
  let hiI = 0
  const flush = () => {
    if (Number.isNaN(col)) return
    if (loI === hiI) pts.push([xOf(x[loI]), yOf(y[loI])])
    else if (loI < hiI) pts.push([xOf(x[loI]), yOf(lo)], [xOf(x[hiI]), yOf(hi)])
    else pts.push([xOf(x[hiI]), yOf(hi)], [xOf(x[loI]), yOf(lo)])
  }
  for (let i = a; i < b; i++) {
    const c = Math.round(xOf(x[i]) * 2)
    const v = y[i]
    if (c !== col) {
      flush()
      col = c
      lo = hi = v
      loI = hiI = i
    } else {
      if (v < lo) {
        lo = v
        loI = i
      }
      if (v > hi) {
        hi = v
        hiI = i
      }
    }
  }
  flush()
  return pts
}

const pathOf = (pts: [number, number][]) => {
  let d = ""
  for (let i = 0; i < pts.length; i++) d += `${i ? "L" : "M"}${Math.round(pts[i][0] * 10) / 10} ${Math.round(pts[i][1] * 10) / 10}`
  return d
}

/** The big number for what's in focus, as the charts have it. */
function Readout({ value, unit, label, detail }: { value: React.ReactNode; unit?: React.ReactNode; label?: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <style href="nelumbo-chart" precedence="default">
        {`@keyframes nelumbo-readout-in{0%{opacity:0;translate:0 8px}100%{opacity:1;translate:0 0}}`}
      </style>
      <div aria-live="polite" aria-atomic className="flex min-h-12 flex-wrap items-baseline gap-x-1.5">
        <span key={String(value)} className="type-display-md font-[460] tracking-[-0.03em] text-foreground tabular-nums motion-safe:animate-[nelumbo-readout-in_360ms_var(--ease-spring)]">
          {value}
        </span>
        {unit != null && unit !== "" && <span className="type-title-lg font-[620] text-foreground">{unit}</span>}
        {label != null && <span className="sr-only">, {label}</span>}
      </div>
      {label != null && (
        <div aria-hidden className="min-h-6 type-body-lg text-muted-foreground">
          {label}
        </div>
      )}
      <div className="min-h-5 type-body-md text-muted-foreground">{detail}</div>
    </div>
  )
}

// ---------------------------------------------------------------- the chart

// geometry, px
const AXIS_L = 48
const PILL_ROOM = 38
const STRIP_GAP = 10
const STRIP = 24
const XLABELS = 26
const OVERVIEW_GAP = 14
const OVERVIEW = 40
const SECONDARY_W = 100

type ChromatogramProps = Omit<React.ComponentProps<"div">, "children"> & {
  data: ChromatogramData
  /** The peaks to draw; default the file's, else found on the main signal. */
  peaks?: ChromatogramPeak[]
  /** The peak in focus (controlled). */
  peak?: number
  onPeakChange?: (index: number) => void
  /** Which signal is the main one, peaks and all. Default 0. */
  signal?: number
  /** Signals shown at first, by index; default every one. */
  defaultVisible?: number[]
  /** The x range shown (controlled); null for the whole run. */
  range?: [number, number] | null
  /** The x range shown at first (uncontrolled). */
  defaultRange?: [number, number] | null
  onRangeChange?: (range: [number, number] | null) => void
  /** px, the trace alone. Default 280. */
  height?: number
  /** The big readout over the chart. Default true. */
  readout?: boolean
  /** The signal chips. Default true when there is more than one signal. */
  legend?: boolean
  /** The row of fractions under the trace. Default true when the run has them. */
  fractions?: boolean
  /** Retention pills over the apexes. Default true. */
  labels?: boolean
  /** The line under the chart. Default true. */
  summary?: boolean
}

function Chromatogram({
  data,
  peaks: peaksProp,
  peak: peakProp,
  onPeakChange,
  signal: main = 0,
  defaultVisible,
  range: rangeProp,
  defaultRange = null,
  onRangeChange,
  height = 280,
  readout = true,
  legend,
  fractions: showFractions = true,
  labels = true,
  summary = true,
  className,
  "aria-label": ariaLabel,
  ...props
}: ChromatogramProps) {
  const [ref, width] = useWidth()
  const uid = "chrom" + React.useId().replace(/:/g, "")
  const signals = data.signals
  const primary = signals[main] ?? signals[0]
  const colors = React.useMemo(() => signalColors(signals), [signals])
  const color = colors[main] ?? "var(--blue)"
  const found = React.useMemo(() => (peaksProp ? peaksProp.map((p) => completePeak(primary, p)) : chromatogramPeaks(data, { signal: main })), [peaksProp, primary, data, main])
  const total = found.reduce((s, p) => s + Math.max(0, p.area), 0) || 1
  const biggest = found.reduce((b, p, i) => (p.height > (found[b]?.height ?? -Infinity) ? i : b), 0)

  const [peakInner, setPeakInner] = React.useState<number | null>(null)
  const focus = found.length ? clamp(peakProp ?? peakInner ?? biggest, 0, found.length - 1) : -1
  const setFocus = (i: number) => {
    setPeakInner(i)
    onPeakChange?.(i)
  }
  const cur = focus >= 0 ? found[focus] : null

  const [visible, setVisible] = React.useState<Set<number>>(() => new Set(defaultVisible ?? defaultSignals(signals)))
  React.useEffect(() => setVisible(new Set(defaultVisible ?? defaultSignals(signals))), [signals]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = signals.map((_, i) => i).filter((i) => i !== main && visible.has(i))

  // the whole run
  const full = React.useMemo<[number, number]>(() => {
    let lo = Infinity
    let hi = -Infinity
    for (const s of signals)
      if (s.x.length) {
        lo = Math.min(lo, s.x[0])
        hi = Math.max(hi, s.x[s.x.length - 1])
      }
    return Number.isFinite(lo) && hi > lo ? [lo, hi] : [0, 1]
  }, [signals])
  const [rangeInner, setRangeInner] = React.useState<[number, number] | null>(defaultRange)
  const range = rangeProp !== undefined ? rangeProp : rangeInner
  const setRange = (r: [number, number] | null) => {
    const minSpan = (full[1] - full[0]) / 400
    const next = r && r[1] - r[0] >= minSpan ? ([clamp(r[0], full[0], full[1]), clamp(r[1], full[0], full[1])] as [number, number]) : null
    const whole = next && next[0] <= full[0] && next[1] >= full[1]
    setRangeInner(whole ? null : next)
    onRangeChange?.(whole ? null : next)
  }
  const [v0, v1] = range ?? full
  const zoomed = !!range

  const runFractions = showFractions && data.fractions?.length ? data.fractions : undefined
  // on a narrow screen the other signals' values are in the readout only
  const roomy = width >= 560
  const hasSecondary = shown.length > 0 && roomy
  const right = hasSecondary ? SECONDARY_W : 8
  const plotL = AXIS_L
  const plotR = Math.max(plotL + 40, width - right)
  const plotTop = labels ? PILL_ROOM : 14
  const plotBottom = plotTop + height
  const stripTop = plotBottom + STRIP_GAP
  const xLabelsTop = (runFractions ? stripTop + STRIP : plotBottom) + 6
  const overviewTop = xLabelsTop + XLABELS + OVERVIEW_GAP
  const H = xLabelsTop + XLABELS + (zoomed ? OVERVIEW_GAP + OVERVIEW : 0)

  const xOf = (v: number) => plotL + ((v - v0) / (v1 - v0)) * (plotR - plotL)
  const xAt = (px: number) => v0 + ((px - plotL) / (plotR - plotL)) * (v1 - v0)
  // the main signal's scale follows what's in view
  const [lo, hi] = React.useMemo(() => {
    const { x, y } = primary
    const a = Math.max(0, lowerBound(x, v0) - 1)
    const b = Math.min(x.length, lowerBound(x, v1) + 1)
    let mn = Infinity
    let mx = -Infinity
    for (let i = a; i < b; i++) {
      if (y[i] < mn) mn = y[i]
      if (y[i] > mx) mx = y[i]
    }
    if (!Number.isFinite(mn)) return [0, 1]
    const span = mx - mn || Math.abs(mx) || 1
    return [Math.min(0, mn - span * 0.02), mx + span * 0.04]
  }, [primary, v0, v1])
  const yOf = (v: number) => plotBottom - ((v - lo) / (hi - lo || 1)) * (plotBottom - plotTop)
  const yTicks = ticks(lo, hi, Math.max(2, Math.round(height / 64)))
  const xTicks = ticks(v0, v1, Math.max(2, Math.round((plotR - plotL) / 96)))
  const xDec = decimals(niceStep(v1 - v0, Math.max(2, Math.round((plotR - plotL) / 96))))
  const yDec = decimals(niceStep(hi - lo, Math.max(2, Math.round(height / 64))))

  // each secondary signal on a scale of its own: a gradient 0 to 100 %, another absorbance the main one's,
  // the rest their own span, never less than a quarter of their level so noise stays noise
  const scales = React.useMemo(
    () =>
      signals.map((s) => {
        let mn = Infinity
        let mx = -Infinity
        for (let i = 0; i < s.y.length; i++) {
          if (s.y[i] < mn) mn = s.y[i]
          if (s.y[i] > mx) mx = s.y[i]
        }
        if (signalKind(s) === "gradient" && mn >= -1 && mx <= 101) return [0, 100] as const
        if (!Number.isFinite(mn)) return [0, 1] as const
        const mid = (mn + mx) / 2
        const span = Math.max(mx - mn, Math.abs(mid) * 0.25, 1e-6)
        const a = mid - span / 2
        return [a - span * 0.08, a + span * 1.12] as const
      }),
    [signals]
  )
  const sharesMain = (i: number) => i !== main && unitOf(signals[i]) !== "" && unitOf(signals[i]) === unitOf(primary) && signalKind(signals[i]) === signalKind(primary)
  const ySec = (i: number) =>
    sharesMain(i)
      ? yOf
      : (v: number) => {
          const [a, b] = scales[i]
          return plotBottom - ((v - a) / (b - a || 1)) * (plotBottom - plotTop) * 0.94
        }

  // interaction
  const [hover, setHover] = React.useState<number | null>(null)
  const [hoverFraction, setHoverFraction] = React.useState<number | null>(null)
  const [brush, setBrush] = React.useState<{ from: number; to: number } | null>(null)
  const press = React.useRef<{ x: number; at: number; moved: boolean } | null>(null)
  const surface = React.useRef<HTMLDivElement>(null)
  const localX = (e: { clientX: number }) => e.clientX - (surface.current?.getBoundingClientRect().left ?? 0)

  const peakAt = (v: number) => {
    let best = -1
    for (let i = 0; i < found.length; i++) if (v >= found[i].start && v <= found[i].end && (best < 0 || found[i].height > found[best].height)) best = i
    return best
  }
  const bring = (i: number) => {
    const p = found[i]
    if (!p || !range) return
    if (p.apex < v0 || p.apex > v1) {
      const span = v1 - v0
      setRange([p.apex - span / 2, p.apex + span / 2].map((v) => v) as [number, number])
    }
  }
  const zoomBy = (f: number, around: number) => {
    const span = (v1 - v0) * f
    const t = (around - v0) / (v1 - v0)
    let a = around - span * t
    let b = a + span
    if (a < full[0]) [a, b] = [full[0], full[0] + span]
    if (b > full[1]) [a, b] = [full[1] - span, full[1]]
    setRange([a, b])
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && found.length) {
      const next = clamp(focus + (e.key === "ArrowRight" ? 1 : -1), 0, found.length - 1)
      setFocus(next)
      bring(next)
    } else if (e.key === "Home" && found.length) {
      setFocus(0)
      bring(0)
    } else if (e.key === "End" && found.length) {
      setFocus(found.length - 1)
      bring(found.length - 1)
    } else if (e.key === "+" || e.key === "=") zoomBy(0.5, cur?.apex ?? (v0 + v1) / 2)
    else if (e.key === "-" || e.key === "_") zoomBy(2, cur?.apex ?? (v0 + v1) / 2)
    else if (e.key === "0" || (e.key === "Escape" && zoomed)) setRange(null)
    else return
    e.preventDefault()
  }

  // wheel: pinch or Ctrl zooms around the pointer; sideways pans
  React.useEffect(() => {
    const el = surface.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const px = e.clientX - el.getBoundingClientRect().left
      if (px < plotL || px > plotR) return
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomBy(Math.exp(e.deltaY * 0.01), xAt(px))
      } else if (zoomed && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault()
        const d = (e.deltaX / (plotR - plotL)) * (v1 - v0)
        const span = v1 - v0
        const a = clamp(v0 + d, full[0], full[1] - span)
        setRange([a, a + span])
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  })

  // the overview: drag the window to pan
  const pan = React.useRef<{ x: number; a: number } | null>(null)
  const oxOf = (v: number) => plotL + ((v - full[0]) / (full[1] - full[0])) * (plotR - plotL)
  const oxAt = (px: number) => full[0] + ((px - plotL) / (plotR - plotL)) * (full[1] - full[0])

  const fractionAt = (v: number) => (runFractions ?? []).findIndex((f) => v >= f.start && v < f.end)

  // what the readout says
  const unit = unitOf(primary)
  const xu = data.x
  let rv: React.ReactNode = ""
  let ru: React.ReactNode = ""
  let rl: React.ReactNode = ""
  let rd: React.ReactNode = ""
  if (hoverFraction !== null && runFractions?.[hoverFraction]) {
    const f = runFractions[hoverFraction]
    const inside = found.filter((p) => p.apex >= f.start && p.apex < f.end)
    rv = f.label
    rl = f.waste ? `To waste, ${formatX(f.start)} to ${formatX(f.end)} ${xu}` : `Fraction, ${formatX(f.start)} to ${formatX(f.end)} ${xu}`
    rd = `${formatX(f.end - f.start)} ${xu}${inside.length ? `, the peak at ${inside.map((p) => formatX(p.apex)).join(" and ")} ${xu}` : ""}`
  } else if (hover !== null) {
    const val = valueAt(primary, hover)
    const fi = fractionAt(hover)
    rv = formatSignal(val)
    ru = unit
    rl = `${signalLabel(primary)} at ${formatX(hover)} ${xu}${fi >= 0 && !runFractions![fi].waste ? `, in fraction ${runFractions![fi].label}` : ""}`
    rd = shown.length ? shown.map((i) => `${signalLabel(signals[i])} ${formatSignal(valueAt(signals[i], hover))}${unitOf(signals[i]) ? ` ${unitOf(signals[i])}` : ""}`).join(", ") : ""
  } else if (cur) {
    const fs = fractionsIn(runFractions, cur.start, cur.end)
    rv = formatX(cur.apex)
    ru = xu
    rl = `${cur.name ?? `Peak ${focus + 1}`}, ${((cur.area / total) * 100).toFixed(1)} % of the area`
    rd = [`${formatSignal(cur.height)}${unit ? ` ${unit}` : ""} high`, cur.width > 0 ? `${formatX(cur.width)} ${xu} wide at half height` : null, fs.length ? `in ${sayFractions(fs)}` : null].filter(Boolean).join(", ")
  } else {
    rv = signalLabel(primary)
    rl = "No peaks found"
  }

  const say = (i: number) => {
    const p = found[i]
    if (!p) return "No peaks"
    const fs = fractionsIn(runFractions, p.start, p.end)
    return `${p.name ?? `Peak ${i + 1}`} of ${found.length}, at ${formatX(p.apex)} ${xu}, ${((p.area / total) * 100).toFixed(1)} percent of the area, ${formatSignal(p.height)} ${unit} high${fs.length ? `, in ${sayFractions(fs)}` : ""}`
  }
  const label = ariaLabel ?? `Chromatogram${data.name ? `, ${data.name}` : ""}: ${signalLabel(primary)} against ${xu === "mL" ? "elution volume" : "retention time"}, ${found.length} peaks`

  // pills over the apexes: tallest first, skipping any that would overlap
  const { pills, hiddenInjections } = React.useMemo(() => {
    const none = { pills: [] as { i: number; x: number; w: number; y: number }[], hiddenInjections: new Set<number>() }
    if (!labels || !width) return none
    // the injection pills are there first, unless the peak in focus needs the room
    const injections = (data.injections ?? []).map((v, k) => ({ i: -1 - k, x: clamp(xOf(v), plotL + 40, plotR - 40), w: 84, y: Math.max(0, plotTop - 30), v }))
    const placed: { i: number; x: number; w: number; y: number }[] = injections.filter((q) => q.v >= v0 && q.v <= v1)
    const hits = (q: { x: number; w: number; y: number }, x: number, w: number, y: number) => Math.abs(q.x - x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < 26
    const hidden = new Set<number>()
    const order = found.map((_, i) => i).sort((a, b) => (a === focus ? -1 : b === focus ? 1 : found[b].height - found[a].height))
    for (const i of order) {
      const p = found[i]
      if (p.apex < v0 || p.apex > v1) continue
      const x = xOf(p.apex)
      const w = formatX(p.apex).length * 7.2 + 20
      const y = Math.max(2, yOf(valueAt(primary, p.apex)) - 32)
      if (i === focus) for (const q of placed) if (q.i < 0 && hits(q, x, w, y)) hidden.add(-1 - q.i)
      if (placed.some((q) => !(q.i < 0 && hidden.has(-1 - q.i)) && hits(q, x, w, y))) continue
      if (x - w / 2 < plotL - 8 || x + w / 2 > plotR + right) continue
      placed.push({ i, x, w, y })
    }
    return { pills: placed.filter((q) => q.i >= 0), hiddenInjections: hidden }
  }, [found, focus, labels, width, v0, v1, lo, hi, height, right]) // eslint-disable-line react-hooks/exhaustive-deps

  // the secondary signals' value labels on the right, nudged apart
  const endLabels = React.useMemo(() => {
    if (!roomy) return []
    const items = shown.map((i) => {
      const s = signals[i]
      const v = valueAt(s, v1)
      return { i, v, y: ySec(i)(v) }
    })
    items.sort((a, b) => a.y - b.y)
    for (let k = 1; k < items.length; k++) if (items[k].y - items[k - 1].y < 24) items[k].y = items[k - 1].y + 24
    const over = items.length ? items[items.length - 1].y - (plotBottom - 2) : 0
    if (over > 0) items.forEach((it) => (it.y -= over))
    return items
  }, [shown.join(), v1, signals, plotBottom, scales, roomy]) // eslint-disable-line react-hooks/exhaustive-deps

  const mainPts = width ? screenPoints(primary, v0, v1, xOf, yOf) : []
  const mainPath = pathOf(mainPts)
  const showLegend = legend ?? signals.length > 1
  const brushing = brush && Math.abs(xOf(brush.to) - xOf(brush.from)) > 3

  const collected = runFractions?.filter((f) => !f.waste).length ?? 0
  const sumLine = [
    `${found.length} ${found.length === 1 ? "peak" : "peaks"} on ${signalLabel(primary)}`,
    collected ? `${collected} fractions collected` : null,
    data.injections?.length ? `${data.injections.length === 1 ? "injection" : "injections"} at ${data.injections.map(formatX).join(", ")} ${xu}` : null,
    `${formatX(full[0])} to ${formatX(full[1])} ${xu}`,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <div data-slot="chromatogram" className={cn("grid w-full min-w-0 gap-4", className)} {...props}>
      {(readout || showLegend) && (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          {readout ? <Readout value={rv} unit={ru} label={rl} detail={rd} /> : <span />}
          {showLegend && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Signals">
              {signals.map((s, i) => {
                const isMain = i === main
                const on = isMain || visible.has(i)
                const chip = "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 type-label-md transition-[background-color,color] duration-200"
                const body = (
                  <>
                    <span aria-hidden className={cn("size-2 rounded-full transition-opacity", on ? "opacity-100" : "opacity-40")} style={{ background: colors[i] }} />
                    {signalLabel(s)}
                  </>
                )
                return isMain ? (
                  <span key={i} className={cn(chip, "bg-secondary text-secondary-foreground")} title="The main signal: peaks are found on it">
                    {body}
                  </span>
                ) : (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const next = new Set(visible)
                      if (on) next.delete(i)
                      else next.add(i)
                      setVisible(next)
                    }}
                    className={cn(
                      chip,
                      "state-layer tactile cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      on ? "bg-secondary text-secondary-foreground" : "bg-transparent text-muted-foreground"
                    )}
                  >
                    {body}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div ref={ref} className="relative w-full min-w-0">
        <div
          ref={surface}
          className="relative rounded-2xl outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          style={{ height: H }}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-roledescription="chromatogram"
          aria-valuemin={found.length ? 1 : 0}
          aria-valuemax={found.length}
          aria-valuenow={focus + 1}
          aria-valuetext={say(focus)}
          onKeyDown={onKeyDown}
          onPointerMove={(e) => {
            const px = localX(e)
            const y = e.clientY - e.currentTarget.getBoundingClientRect().top
            if (pan.current) {
              const span = v1 - v0
              const a = clamp(pan.current.a + oxAt(px) - oxAt(pan.current.x), full[0], full[1] - span)
              setRange([a, a + span])
              return
            }
            if (press.current) {
              if (Math.abs(px - press.current.x) > 3) press.current.moved = true
              if (press.current.moved) setBrush({ from: press.current.at, to: xAt(clamp(px, plotL, plotR)) })
            }
            const inPlot = px >= plotL && px <= plotR && y >= 0 && y <= plotBottom
            const inStrip = !!runFractions && px >= plotL && px <= plotR && y >= stripTop && y <= stripTop + STRIP
            setHover(inPlot ? xAt(px) : null)
            const fi = inStrip ? fractionAt(xAt(px)) : -1
            setHoverFraction(fi >= 0 ? fi : null)
          }}
          onPointerLeave={() => {
            setHover(null)
            setHoverFraction(null)
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            const px = localX(e)
            const y = e.clientY - e.currentTarget.getBoundingClientRect().top
            if (zoomed && y >= overviewTop && px >= plotL && px <= plotR) {
              // grab the window, or jump it to the pointer
              const span = v1 - v0
              const inside = px >= oxOf(v0) && px <= oxOf(v1)
              const a = inside ? v0 : clamp(oxAt(px) - span / 2, full[0], full[1] - span)
              if (!inside) setRange([a, a + span])
              pan.current = { x: px, a }
              e.currentTarget.setPointerCapture(e.pointerId)
              return
            }
            if (px < plotL || px > plotR || y > plotBottom) {
              const fi = runFractions && y >= stripTop && y <= stripTop + STRIP ? fractionAt(xAt(px)) : -1
              if (fi >= 0) {
                const f = runFractions![fi]
                const pi = found.findIndex((p) => p.apex >= f.start && p.apex < f.end)
                if (pi >= 0) setFocus(pi)
              }
              return
            }
            press.current = { x: px, at: xAt(px), moved: false }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerUp={(e) => {
            if (pan.current) {
              pan.current = null
              return
            }
            const p = press.current
            press.current = null
            if (!p) return
            if (p.moved && brush) {
              const a = Math.min(brush.from, brush.to)
              const b = Math.max(brush.from, brush.to)
              setBrush(null)
              if (Math.abs(xOf(b) - xOf(a)) > 6) setRange([a, b])
              return
            }
            setBrush(null)
            const i = peakAt(xAt(localX(e)))
            if (i >= 0) setFocus(i)
          }}
          onPointerCancel={() => {
            press.current = null
            pan.current = null
            setBrush(null)
          }}
          onDoubleClick={() => setRange(null)}
        >
          {width > 0 && (
            <svg width={width} height={H} aria-hidden className="absolute inset-0 block">
              <defs>
                <linearGradient id={`${uid}-fade`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={color} stopOpacity={0.16} />
                  <stop offset="1" stopColor={color} stopOpacity={0.01} />
                </linearGradient>
                <clipPath id={`${uid}-plot`}>
                  <rect x={plotL} y={0} width={plotR - plotL} height={plotBottom + 1} />
                </clipPath>
                <clipPath id={`${uid}-ov`}>
                  <rect x={plotL} y={overviewTop} width={plotR - plotL} height={OVERVIEW} rx={12} />
                </clipPath>
              </defs>

              {/* the faint horizontal grid and the main signal's scale */}
              {yTicks.map((t) => (
                <g key={t}>
                  <line x1={plotL} x2={plotR} y1={yOf(t)} y2={yOf(t)} strokeWidth={1} className={t === 0 ? "stroke-outline-variant" : "stroke-outline-variant/45"} />
                  <text x={plotL - 10} y={yOf(t)} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                    {t.toFixed(yDec).replace(/^-/, "−")}
                  </text>
                </g>
              ))}
              {unit && (
                <text x={plotL - 10} y={Math.max(10, plotTop - 22)} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[600]">
                  {unit}
                </text>
              )}

              <g clipPath={`url(#${uid}-plot)`}>
                {/* a hovered fraction's span */}
                {hoverFraction !== null && runFractions?.[hoverFraction] && (
                  <rect
                    x={xOf(runFractions[hoverFraction].start)}
                    y={plotTop - 8}
                    width={Math.max(1, xOf(runFractions[hoverFraction].end) - xOf(runFractions[hoverFraction].start))}
                    height={plotBottom - plotTop + 8}
                    rx={8}
                    className="fill-foreground/[0.05]"
                  />
                )}
                {/* injections */}
                {data.injections?.map((v, k) =>
                  v >= v0 && v <= v1 ? <line key={k} x1={xOf(v)} x2={xOf(v)} y1={plotTop - 6} y2={plotBottom} strokeWidth={1.5} strokeDasharray="1 5" strokeLinecap="round" className="stroke-foreground/60" /> : null
                )}

                {/* the area under the main trace, fading down */}
                {mainPts.length > 1 && <path d={`${mainPath}L${mainPts[mainPts.length - 1][0]} ${plotBottom}L${mainPts[0][0]} ${plotBottom}Z`} fill={`url(#${uid}-fade)`} />}

                {/* each peak filled down to its baseline */}
                {found.map((p, i) => {
                  if (p.end < v0 || p.start > v1) return null
                  const pts = screenPoints(primary, Math.max(p.start, v0), Math.min(p.end, v1), xOf, yOf).filter(([px]) => px >= xOf(p.start) - 0.5 && px <= xOf(p.end) + 0.5)
                  if (pts.length < 2) return null
                  const line = (v: number) => p.baseline[0] + ((p.baseline[1] - p.baseline[0]) * (v - p.start)) / (p.end - p.start || 1)
                  const a = Math.max(p.start, v0)
                  const b = Math.min(p.end, v1)
                  const on = i === focus
                  return (
                    <path
                      key={i}
                      d={`M${xOf(a)} ${yOf(line(a))}${pathOf(pts).replace(/^M/, "L")}L${xOf(b)} ${yOf(line(b))}Z`}
                      style={{ fill: tint(color, on ? 34 : 15) }}
                      className="transition-[fill] duration-200"
                    />
                  )
                })}

                {/* the focus: its baseline, its drop line */}
                {cur && cur.end >= v0 && cur.start <= v1 && (
                  <g>
                    <line x1={xOf(cur.start)} x2={xOf(cur.end)} y1={yOf(cur.baseline[0])} y2={yOf(cur.baseline[1])} strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round" className="stroke-foreground/55" />
                    {[cur.start, cur.end].map((v, k) => (
                      <line key={k} x1={xOf(v)} x2={xOf(v)} y1={yOf(cur.baseline[k]) - 5} y2={yOf(cur.baseline[k]) + 5} strokeWidth={2} strokeLinecap="round" className="stroke-foreground/70" />
                    ))}
                    <line
                      x1={xOf(cur.apex)}
                      x2={xOf(cur.apex)}
                      y1={yOf(valueAt(primary, cur.apex))}
                      y2={yOf(cur.baseline[0] + ((cur.baseline[1] - cur.baseline[0]) * (cur.apex - cur.start)) / (cur.end - cur.start || 1))}
                      strokeWidth={2}
                      strokeLinecap="round"
                      className="stroke-foreground"
                    />
                  </g>
                )}

                {/* the other signals, thinner, each on its own scale */}
                {shown.map((i) => {
                  const pts = screenPoints(signals[i], v0, v1, xOf, ySec(i))
                  return <path key={i} d={pathOf(pts)} fill="none" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: colors[i] }} className="opacity-85" />
                })}

                {/* the main trace */}
                <path d={mainPath} fill="none" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: color }} />

                {/* where the pointer is: a line, and a ring on each signal */}
                {hover !== null && (
                  <g>
                    <line x1={xOf(hover)} x2={xOf(hover)} y1={plotTop - 6} y2={plotBottom} strokeWidth={1.5} strokeLinecap="round" className="stroke-foreground/50" />
                    {shown.map((i) => (
                      <circle key={i} cx={xOf(hover)} cy={ySec(i)(valueAt(signals[i], hover))} r={4.5} strokeWidth={2} className="fill-background" style={{ stroke: colors[i] }} />
                    ))}
                    <circle cx={xOf(hover)} cy={yOf(valueAt(primary, hover))} r={6} strokeWidth={2.5} className="fill-background" style={{ stroke: color }} />
                  </g>
                )}
                {/* the ring on the peak in focus */}
                {cur && hover === null && cur.apex >= v0 && cur.apex <= v1 && (
                  <circle cx={xOf(cur.apex)} cy={yOf(valueAt(primary, cur.apex))} r={7} strokeWidth={2.5} className="fill-background stroke-foreground" />
                )}

                {/* the drag to zoom */}
                {brushing && brush && (
                  <rect
                    x={Math.min(xOf(brush.from), xOf(brush.to))}
                    y={plotTop - 8}
                    width={Math.abs(xOf(brush.to) - xOf(brush.from))}
                    height={plotBottom - plotTop + 8}
                    rx={10}
                    strokeWidth={1.5}
                    className="fill-foreground/[0.07] stroke-foreground/40"
                  />
                )}
              </g>

              {/* fractions: a tile each, tinted where a peak elutes, waste as a thin line */}
              {runFractions && (
                <g>
                  {runFractions.map((f, k) => {
                    if (f.end < v0 || f.start > v1) return null
                    const a = Math.max(xOf(f.start), plotL)
                    const b = Math.min(xOf(f.end), plotR)
                    const w = b - a
                    if (w <= 0) return null
                    const on = hoverFraction === k
                    if (f.waste) {
                      return (
                        <g key={k}>
                          <line x1={a + 3} x2={Math.max(a + 3, b - 3)} y1={stripTop + STRIP / 2} y2={stripTop + STRIP / 2} strokeWidth={2} strokeLinecap="round" strokeDasharray="1 5" className={on ? "stroke-foreground/70" : "stroke-outline"} />
                          {w > 72 && (
                            <g>
                              <rect x={(a + b) / 2 - 24} y={stripTop + 3} width={48} height={STRIP - 6} rx={(STRIP - 6) / 2} className="fill-background" />
                              <text x={(a + b) / 2} y={stripTop + STRIP / 2} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[560]">
                                Waste
                              </text>
                            </g>
                          )}
                        </g>
                      )
                    }
                    const inFocus = cur && f.end > cur.start && f.start < cur.end
                    const inPeak = found.some((p) => f.end > p.start && f.start < p.end)
                    const gap = w > 6 ? 1.5 : w > 3 ? 0.75 : 0
                    const text = f.label
                    const fits = w - 2 * gap >= text.length * 6.4 + 8
                    return (
                      <g key={k}>
                        <rect
                          x={a + gap}
                          y={stripTop}
                          width={Math.max(0.5, w - 2 * gap)}
                          height={STRIP}
                          rx={Math.min(8, (w - 2 * gap) / 2)}
                          className={cn("transition-[fill] duration-200", !inFocus && !inPeak && (on ? "fill-surface-container-highest" : "fill-surface-container-high"))}
                          style={inFocus ? { fill: tint(color, on ? 46 : 34) } : inPeak ? { fill: tint(color, on ? 26 : 14) } : undefined}
                        />
                        {fits && (
                          <text x={a + w / 2} y={stripTop + STRIP / 2} dy="0.35em" textAnchor="middle" className={cn("text-[0.6875rem] font-[600] tabular-nums", inFocus ? "fill-foreground" : "fill-muted-foreground")}>
                            {text}
                          </text>
                        )}
                      </g>
                    )
                  })}
                </g>
              )}

              {/* the x axis */}
              {xTicks.map((t, k) => (
                <text
                  key={t}
                  x={xOf(t)}
                  y={xLabelsTop + 12}
                  textAnchor={xOf(t) < plotL + 12 ? "start" : xOf(t) > plotR - 12 ? "end" : "middle"}
                  className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums"
                >
                  {`${t.toFixed(xDec).replace(/^-/, "−")}${k === xTicks.length - 1 ? ` ${xu}` : ""}`}
                </text>
              ))}

              {/* the whole run, with the window in view, when zoomed */}
              {zoomed && (
                <g>
                  <rect x={plotL} y={overviewTop} width={plotR - plotL} height={OVERVIEW} rx={12} className="fill-surface-container" />
                  <path
                    d={pathOf(
                      screenPoints(primary, full[0], full[1], oxOf, (v) => {
                        const [a, b] = [Math.min(0, lo), primaryMax(primary)]
                        return overviewTop + OVERVIEW - 5 - ((v - a) / (b - a || 1)) * (OVERVIEW - 10)
                      })
                    )}
                    fill="none"
                    strokeWidth={1.25}
                    strokeLinejoin="round"
                    style={{ stroke: color }}
                    className="opacity-70"
                  />
                  <path
                    fillRule="evenodd"
                    d={`M${plotL} ${overviewTop}h${plotR - plotL}v${OVERVIEW}h${-(plotR - plotL)}Z M${oxOf(v0)} ${overviewTop}h${Math.max(2, oxOf(v1) - oxOf(v0))}v${OVERVIEW}h${-Math.max(2, oxOf(v1) - oxOf(v0))}Z`}
                    className="fill-background/55"
                    clipPath={`url(#${uid}-ov)`}
                  />
                  <rect
                    x={oxOf(v0)}
                    y={overviewTop + 1}
                    width={Math.max(4, oxOf(v1) - oxOf(v0))}
                    height={OVERVIEW - 2}
                    rx={10}
                    strokeWidth={2}
                    fill="transparent"
                    className="cursor-grab stroke-foreground active:cursor-grabbing"
                  />
                </g>
              )}
            </svg>
          )}

          {/* retention pills over the apexes */}
          {pills.map(({ i, x, y }) => {
            const p = found[i]
            const on = i === focus
            return (
              <span
                key={i}
                aria-hidden
                className={cn(
                  "pointer-events-none absolute flex h-[22px] -translate-x-1/2 items-center rounded-full px-2.5 text-[0.75rem] font-[620] whitespace-nowrap tabular-nums transition-colors duration-200",
                  on ? "bg-inverse-surface text-inverse-foreground" : "text-foreground"
                )}
                style={{ left: x, top: y, ...(on ? {} : { background: tint(color, 20) }) }}
              >
                {formatX(p.apex)}
              </span>
            )
          })}

          {/* injection pills */}
          {data.injections?.map((v, k) =>
            v >= v0 && v <= v1 && width && !hiddenInjections.has(k) ? (
              <span
                key={k}
                aria-hidden
                className="pointer-events-none absolute flex h-[22px] -translate-x-1/2 items-center gap-1 rounded-full bg-surface-container-highest px-2 text-[0.75rem] font-[560] whitespace-nowrap text-foreground"
                style={{ left: clamp(xOf(v), plotL + 40, plotR - 40), top: Math.max(0, plotTop - 30) }}
              >
                <Icon name="syringe" size={14} />
                Injection
              </span>
            ) : null
          )}

          {/* the other signals' values at the right edge */}
          {width > 0 &&
            endLabels.map(({ i, v, y }) => (
              <span
                key={i}
                aria-hidden
                className="pointer-events-none absolute flex h-[22px] -translate-y-1/2 items-center rounded-full px-2 text-[0.75rem] font-[620] whitespace-nowrap text-foreground tabular-nums"
                style={{ left: plotR + 8, top: y, background: tint(colors[i], 20), maxWidth: SECONDARY_W - 10 }}
              >
                <span className="truncate">
                  {formatSignal(hover !== null ? valueAt(signals[i], hover) : v)}
                  {unitOf(signals[i]) ? ` ${unitOf(signals[i])}` : ""}
                </span>
              </span>
            ))}

          {zoomed && width > 0 && (
            <IconButton
              variant="secondary"
              size="sm"
              icon="zoom_out_map"
              label="Show the whole run"
              className="absolute"
              style={{ left: plotR - 36, top: Math.max(0, plotTop - 38) }}
              onClick={() => setRange(null)}
              onPointerDown={(e) => e.stopPropagation()}
            />
          )}
          {!primary.x.length && <p className="absolute inset-0 grid place-items-center type-body-md text-muted-foreground">No data</p>}
        </div>
      </div>

      {summary && (
        <p className="type-body-sm text-muted-foreground">
          {sumLine}. {zoomed ? "Drag the window below to move along the run, double-click to see all of it." : "Drag across the trace to zoom in."}
        </p>
      )}
    </div>
  )
}

/** What a run shows at first: the detectors, the conductivity and the gradient; pressure, temperature, pH and flow when asked. */
function defaultSignals(signals: ChromatogramSignal[]) {
  const many = signals.length > 3
  return signals.map((s, i) => [i, signalKind(s)] as const).filter(([, k]) => !many || !["pressure", "temperature", "flow", "ph", "other"].includes(k)).map(([i]) => i)
}

const maxCache = new WeakMap<object, number>()
function primaryMax(s: ChromatogramSignal) {
  const key = s.y as unknown as object
  const hit = maxCache.get(key)
  if (hit !== undefined) return hit
  let m = -Infinity
  for (let i = 0; i < s.y.length; i++) if (s.y[i] > m) m = s.y[i]
  maxCache.set(key, m)
  return m
}

// ---------------------------------------------------------------- the peak table

type ChromatogramPeakTableProps = Omit<React.ComponentProps<"div">, "children"> & {
  data: ChromatogramData
  peaks?: ChromatogramPeak[]
  peak?: number
  onPeakChange?: (index: number) => void
  signal?: number
}

/** The peaks as integration software lists them, one row each; a row selects its peak. */
function ChromatogramPeakTable({ data, peaks: peaksProp, peak, onPeakChange, signal: main = 0, className, ...props }: ChromatogramPeakTableProps) {
  const primary = data.signals[main] ?? data.signals[0]
  const found = React.useMemo(() => (peaksProp ? peaksProp.map((p) => completePeak(primary, p)) : chromatogramPeaks(data, { signal: main })), [peaksProp, primary, data, main])
  const color = signalColors(data.signals)[main] ?? "var(--blue)"
  const total = found.reduce((s, p) => s + Math.max(0, p.area), 0) || 1
  const unit = primary ? unitOf(primary) : ""
  const xu = data.x
  const areaUnit = unit ? `${unit}·${xu}` : ""
  const named = found.some((p) => p.name)
  const withFractions = !!data.fractions?.some((f) => !f.waste)
  const maxShare = Math.max(...found.map((p) => p.area / total), 0.0001)
  if (!found.length) return <p className={cn("type-body-md text-muted-foreground", className)}>No peaks</p>
  return (
    <div data-slot="chromatogram-peak-table" className={cn("w-full min-w-0", className)} {...props}>
      <Table density="compact" aria-label={`Peaks${data.name ? ` of ${data.name}` : ""}`}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">Peak</TableHead>
            {named && <TableHead>Name</TableHead>}
            <TableHead className="text-end">{xu === "mL" ? "Volume" : "Time"} ({xu})</TableHead>
            <TableHead className="text-end">Height{unit ? ` (${unit})` : ""}</TableHead>
            <TableHead className="text-end">Area{areaUnit ? ` (${areaUnit})` : ""}</TableHead>
            <TableHead className="w-[28%] min-w-36">Share of area</TableHead>
            <TableHead className="text-end">Width ({xu})</TableHead>
            {withFractions && <TableHead>Fractions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {found.map((p, i) => {
            const share = p.area / total
            const on = i === peak
            const fs = fractionsIn(data.fractions, p.start, p.end)
            return (
              <TableRow
                key={i}
                data-state={on ? "selected" : undefined}
                aria-selected={onPeakChange ? on : undefined}
                tabIndex={onPeakChange ? 0 : undefined}
                className={cn(onPeakChange && "cursor-pointer outline-none focus-visible:bg-foreground/[0.06]")}
                onClick={onPeakChange ? () => onPeakChange(i) : undefined}
                onKeyDown={
                  onPeakChange
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          onPeakChange(i)
                        }
                      }
                    : undefined
                }
              >
                <TableCell>
                  <span className={cn("inline-grid h-6 min-w-6 place-items-center rounded-full px-1.5 type-label-md tabular-nums", on ? "bg-inverse-surface text-inverse-foreground" : "text-foreground")} style={on ? undefined : { background: tint(color, 20) }}>
                    {i + 1}
                  </span>
                </TableCell>
                {named && <TableCell className="type-body-md">{p.name ?? <span className="text-muted-foreground">–</span>}</TableCell>}
                <TableCell className="text-end font-[560] tabular-nums">{formatX(p.apex)}</TableCell>
                <TableCell className="text-end tabular-nums">{formatSignal(p.height)}</TableCell>
                <TableCell className="text-end tabular-nums">{formatArea(p.area)}</TableCell>
                <TableCell>
                  <span className="flex items-center gap-2.5">
                    <span className="relative h-2 min-w-16 flex-1 overflow-hidden rounded-full" style={{ background: tint(color, 14) }}>
                      <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-(--ease-spring)" style={{ width: `${Math.max(2, (share / maxShare) * 100)}%`, background: color }} />
                    </span>
                    <span className="w-12 text-end type-label-md tabular-nums">{(share * 100).toFixed(1)} %</span>
                  </span>
                </TableCell>
                <TableCell className="text-end tabular-nums">{p.width > 0 ? formatX(p.width) : "–"}</TableCell>
                {withFractions && <TableCell className="whitespace-nowrap tabular-nums">{fs.length ? (fs.length === 1 ? fs[0].label : `${fs[0].label} to ${fs[fs.length - 1].label}`) : <span className="text-muted-foreground">–</span>}</TableCell>}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

// ---------------------------------------------------------------- opening files

const ACCEPT = ".cdf,.CDF,.ch,.CH,.res,.csv,.asc,.txt,.tsv,.arw"

type ChromatogramDropProps = Omit<React.ComponentProps<"div">, "children" | "onError"> & {
  /** Called with the run read from the files (several channels of one run become its signals). */
  onOpen: (run: ChromatogramData, files: File[]) => void
  onError?: (error: Error) => void
  /** A smaller zone, for when a run is already open. */
  compact?: boolean
}

/** A place to drop chromatography files, or to choose them. Reads them with `readChromatogram`. */
function ChromatogramDrop({ onOpen, onError, compact = false, className, ...props }: ChromatogramDropProps) {
  const input = React.useRef<HTMLInputElement>(null)
  const [over, setOver] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const open = async (list: FileList | File[] | null) => {
    const files = list ? Array.from(list) : []
    if (!files.length) return
    setBusy(true)
    setError(null)
    try {
      onOpen(await readChromatogram(files), files)
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e))
      setError(err.message)
      onError?.(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      data-slot="chromatogram-drop"
      data-over={over || undefined}
      className={cn(
        "relative grid justify-items-start gap-3 rounded-3xl border-2 border-dashed border-outline-variant p-6 transition-[background-color,border-color] duration-200",
        "data-over:border-foreground/50 data-over:bg-foreground/[0.04]",
        compact && "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-3",
        className
      )}
      onDragEnter={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = "copy"
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        open(e.dataTransfer.files)
      }}
      {...props}
    >
      <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => {
        open(e.target.files)
        e.target.value = ""
      }} />
      {!compact && (
        <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-surface-container-high text-foreground">
          <Icon name="upload_file" size={24} />
        </span>
      )}
      <div className={cn("grid gap-1", compact && "me-auto")}>
        <p className={compact ? "type-title-sm" : "type-title-md"}>{over ? "Drop to open" : "Open a chromatogram"}</p>
        <p className="max-w-xl type-body-md text-muted-foreground">
          {compact
            ? "Drop files here, or choose them."
            : "Drop files here, or choose them: AIA / ANDI (.cdf), Agilent ChemStation channels (.ch, several from one run together), ÄKTA UNICORN results (.res) and curve exports (.csv, .asc), Shimadzu LabSolutions ASCII (.txt), or any CSV with a time or volume column."}
        </p>
      </div>
      <Button size="sm" variant={compact ? "outline" : "secondary"} loading={busy} onClick={() => input.current?.click()}>
        <Icon name="file_open" />
        Choose files
      </Button>
      {error && (
        <p role="alert" className="flex items-start gap-2 type-body-md text-destructive">
          <Icon name="error" size={18} className="mt-0.5" />
          {error}
        </p>
      )}
    </div>
  )
}

export { Chromatogram, ChromatogramPeakTable, ChromatogramDrop }
export type { ChromatogramProps, ChromatogramPeakTableProps, ChromatogramDropProps, Peak as ChromatogramFoundPeak }
