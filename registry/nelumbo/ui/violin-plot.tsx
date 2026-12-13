"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Violin Plot
 *
 * A value's distribution in each group, the way expression is compared
 * across cell types, conditions or samples, in the chart family's language:
 *
 * - `kind="violin"` (default): a smooth density in each group's color with a
 *   slim pill for the middle half and a dot at the median inside it.
 *   `kind="box"`: a rounded box, a median bar and whiskers to 1.5 × IQR, with
 *   the points beyond them drawn. `kind="both"` puts the box in the violin.
 * - `points` jitters the values inside the shape, which is what a handful of
 *   bulk replicates should show; on by default up to 60 values a group.
 * - Two `series` per group sit side by side, or with `split` as the two
 *   halves of one violin, so a condition's shift reads at a glance.
 * - `comparisons` draw brackets between groups with your label ("p = 0.002",
 *   "**"); `mannWhitney` gives a two-sided p-value to put there.
 * - Pointing at a group lights it, dims the rest, and names its median;
 *   `selectable` makes the plot one keyboard stop where Left and Right walk
 *   the groups, and `onActiveChange` gets its summary (n, median, quartiles).
 *
 *   <ViolinPlot groups={[{ name: "B", values: [...] }, { name: "NK", values: [...] }]} valueLabel="MS4A1, log1p" />
 *   <ViolinPlot groups={rows} split colors={{ Healthy: "cyan", COVID: "red" }} />
 *
 * Helpers: `summarize` (n, mean, quartiles, whiskers, share above zero),
 * `kde` (a Gaussian density over a grid), `mannWhitney`, `formatP`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const PALETTE: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

export type ViolinGroup = {
  /** The group along the axis: a cell type, a condition. */
  name: string
  values: ArrayLike<number>
  /** A second level within the group (a condition per cell type): drawn side by side, or split. */
  series?: string
}

export type ViolinSummary = {
  n: number
  mean: number
  min: number
  max: number
  q1: number
  median: number
  q3: number
  /** The whiskers: the furthest values within 1.5 × IQR of the box. */
  lo: number
  hi: number
  /** Share of values above zero, 0 to 1: for expression, the share of cells expressing. */
  above: number
}

export type ViolinFocus = (ViolinSummary & { group: string; series?: string }) | null

export type ViolinComparison = {
  from: string
  to: string
  /** What to write over the bracket: "p = 0.002", "**", "ns". */
  label: string
}

// ---- statistics

function quantile(sorted: number[], p: number) {
  if (!sorted.length) return NaN
  const h = (sorted.length - 1) * p
  const i = Math.floor(h)
  return sorted[i] + (h - i) * ((sorted[Math.min(i + 1, sorted.length - 1)] ?? sorted[i]) - sorted[i])
}

/** n, mean, quartiles (linear interpolation), Tukey's whiskers and the share above zero. */
export function summarize(values: ArrayLike<number>): ViolinSummary {
  const s = Array.from(values)
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b)
  const n = s.length
  const q1 = quantile(s, 0.25)
  const median = quantile(s, 0.5)
  const q3 = quantile(s, 0.75)
  const fence = 1.5 * (q3 - q1)
  let lo = q1
  let hi = q3
  for (const v of s)
    if (v >= q1 - fence) {
      lo = v
      break
    }
  for (let i = n - 1; i >= 0; i--)
    if (s[i] <= q3 + fence) {
      hi = s[i]
      break
    }
  let sum = 0
  let above = 0
  for (const v of s) {
    sum += v
    if (v > 0) above++
  }
  return { n, mean: n ? sum / n : NaN, min: s[0], max: s[n - 1], q1, median, q3, lo, hi, above: n ? above / n : 0 }
}

/**
 * A Gaussian kernel density over `steps` points from `from` to `to`.
 * Bandwidth by Silverman's rule unless given; `adjust` scales it.
 */
export function kde(values: ArrayLike<number>, { from, to, steps = 80, bandwidth, adjust = 1 }: { from: number; to: number; steps?: number; bandwidth?: number; adjust?: number }) {
  const v = Array.from(values).filter((x) => Number.isFinite(x))
  const n = v.length
  const s = [...v].sort((a, b) => a - b)
  const mean = v.reduce((a, b) => a + b, 0) / (n || 1)
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1))
  const iqr = quantile(s, 0.75) - quantile(s, 0.25)
  const spread = Math.min(sd, iqr / 1.34) || sd || Math.abs(mean) * 0.1 || 1
  const bw = (bandwidth ?? 0.9 * spread * Math.pow(n || 1, -0.2)) * adjust
  const ys: number[] = []
  const xs: number[] = []
  const norm = 1 / (n * bw * Math.sqrt(2 * Math.PI))
  for (let i = 0; i < steps; i++) {
    const x = steps === 1 ? from : from + ((to - from) * i) / (steps - 1)
    let d = 0
    for (const xi of v) {
      const z = (x - xi) / bw
      if (z > -5 && z < 5) d += Math.exp(-0.5 * z * z)
    }
    xs.push(x)
    ys.push(d * norm)
  }
  return { x: xs, y: ys, bandwidth: bw }
}

function erfc(x: number) {
  // Numerical Recipes' erfc, relative error under 1.2e-7
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const r =
    t *
    Math.exp(
      -z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
    )
  return x >= 0 ? r : 2 - r
}

/**
 * Mann–Whitney U (Wilcoxon rank-sum), two-sided: exact for small samples
 * without ties, else by the normal approximation with tie and continuity
 * corrections.
 */
export function mannWhitney(a: ArrayLike<number>, b: ArrayLike<number>) {
  const all = [...Array.from(a, (v) => ({ v, g: 0 })), ...Array.from(b, (v) => ({ v, g: 1 }))].sort((p, q) => p.v - q.v)
  const n1 = a.length
  const n2 = b.length
  const N = n1 + n2
  let r1 = 0
  let ties = 0
  for (let i = 0; i < N; ) {
    let j = i
    while (j + 1 < N && all[j + 1].v === all[i].v) j++
    const rank = (i + j + 2) / 2
    const t = j - i + 1
    ties += t ** 3 - t
    for (let k = i; k <= j; k++) if (all[k].g === 0) r1 += rank
    i = j + 1
  }
  const u = r1 - (n1 * (n1 + 1)) / 2
  const mu = (n1 * n2) / 2
  if (!ties && n1 * n2 <= 400) {
    // exact: count the arrangements giving each U (f[i][j][u], built up one value at a time)
    let f: number[][] = Array.from({ length: n2 + 1 }, () => [1])
    for (let i = 1; i <= n1; i++) {
      const g: number[][] = [[1]]
      for (let j = 1; j <= n2; j++) {
        const len = i * j + 1
        const row = new Array(len).fill(0)
        // the largest value is from the first sample (adds j to U) or from the second
        const a = f[j]
        const b = g[j - 1]
        for (let k = 0; k < len; k++) row[k] = (k - j >= 0 ? (a[k - j] ?? 0) : 0) + (b[k] ?? 0)
        g.push(row)
      }
      f = g
    }
    const dist = f[n2]
    const all = dist.reduce((x, y) => x + y, 0)
    const lowU = Math.min(u, n1 * n2 - u)
    let tail = 0
    for (let k = 0; k <= lowU; k++) tail += dist[k] ?? 0
    return { u, p: Math.min(1, (2 * tail) / all) }
  }
  const sigma = Math.sqrt(((n1 * n2) / 12) * (N + 1 - ties / (N * (N - 1))))
  if (!sigma) return { u, p: 1 }
  const z = (Math.abs(u - mu) - 0.5) / sigma
  return { u, p: Math.min(1, erfc(Math.max(0, z) / Math.SQRT2)) }
}

/** "p = 0.032", "p < 0.001", or as stars ("***", "**", "*", "ns"). */
export function formatP(p: number, { stars = false }: { stars?: boolean } = {}) {
  if (stars) return p < 0.001 ? "***" : p < 0.01 ? "**" : p < 0.05 ? "*" : "ns"
  if (p < 0.001) return "p < 0.001"
  return `p = ${p < 0.01 ? p.toFixed(3) : p.toFixed(2)}`
}

// ---- the plot

type ViolinPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  groups: ViolinGroup[]
  kind?: "violin" | "box" | "both"
  /** Jittered values inside the shape. Default: when a group has at most 60. */
  points?: boolean
  /** With two series, draw them as the halves of one violin. */
  split?: boolean
  /** Colors by series, or by group when there are none; the rest take the palette in order. */
  colors?: Partial<Record<string, Color>>
  /** The value axis's name: "MS4A1, log1p". */
  valueLabel?: string
  /** The value axis's range. Default: the data's, from zero when all values are positive. */
  domain?: [number, number]
  /** Violin widths: all the same at their widest (`width`), equal areas (`area`), or by group size (`count`). */
  scale?: "width" | "area" | "count"
  /** Multiplies the density's bandwidth: below 1 shows more detail. Default 1. */
  smoothing?: number
  /** n under each group's name. Default true. */
  counts?: boolean
  comparisons?: ViolinComparison[]
  /** The series legend. Default true when there are series. */
  legend?: boolean
  /** Height in px of the plot area. Default 300. */
  height?: number
  format?: (v: number) => string
  selectable?: boolean
  onActiveChange?: (focus: ViolinFocus) => void
  /** The group (or "group|series") lit at first. */
  defaultSelected?: string
}

type Item = {
  key: string
  group: string
  series?: string
  values: number[]
  stats: ViolinSummary
  density: { x: number[]; y: number[] }
  color: string
}

const NICE = [1, 2, 2.5, 5, 10]
function niceTicks(lo: number, hi: number, count: number) {
  const raw = (hi - lo) / Math.max(1, count)
  const p = 10 ** Math.floor(Math.log10(raw || 1))
  const step = (NICE.find((m) => m * p >= raw) ?? 10) * p
  const out: number[] = []
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v)
  return { ticks: out, step }
}

function defaultFormat(v: number) {
  const a = Math.abs(v)
  if (a >= 10000) return `${(v / 1000).toLocaleString("en-US", { maximumFractionDigits: 0 })}k`
  if (a >= 100 || Number.isInteger(v)) return v.toLocaleString("en-US", { maximumFractionDigits: 0 })
  return v.toLocaleString("en-US", { maximumFractionDigits: a >= 10 ? 1 : 2 })
}

/** A smooth outline through points, by quadratic curves between midpoints. */
function smooth(pts: [number, number][], move = true) {
  if (!pts.length) return ""
  let d = `${move ? "M" : "L"}${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]
    const [nx, ny] = pts[i + 1]
    d += `Q${x},${y} ${(x + nx) / 2},${(y + ny) / 2}`
  }
  const last = pts[pts.length - 1]
  return d + `L${last[0]},${last[1]}`
}

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const AXIS_W = 44

function ViolinPlot({
  groups: input,
  kind = "violin",
  points: pointsProp,
  split = false,
  colors,
  valueLabel,
  domain,
  scale = "width",
  smoothing = 1,
  counts = true,
  comparisons = [],
  legend,
  height = 300,
  format = defaultFormat,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: ViolinPlotProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  // ---- groups and series, in order of first appearance
  const names = [...new Set(input.map((g) => g.name))]
  const seriesNames = [...new Set(input.filter((g) => g.series != null).map((g) => g.series!))]
  const hasSeries = seriesNames.length > 0
  const halves = split && seriesNames.length === 2
  const colorOf = React.useMemo(() => {
    const keys = hasSeries ? seriesNames : names
    const used = new Set(Object.values(colors ?? {}))
    const free = PALETTE.filter((c) => !used.has(c))
    let k = 0
    const m = new Map(keys.map((g) => [g, `var(--${colors?.[g] ?? free[k++ % free.length]})`]))
    return (g: string) => m.get(g) ?? "var(--blue)"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names.join("|"), seriesNames.join("|"), colors])

  // ---- value range
  const [v0, v1] = React.useMemo(() => {
    if (domain) return domain
    let lo = Infinity
    let hi = -Infinity
    for (const g of input)
      for (let i = 0; i < g.values.length; i++) {
        const v = g.values[i]
        if (!Number.isFinite(v)) continue
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
    if (!Number.isFinite(lo)) return [0, 1]
    if (lo >= 0 && lo < (hi - lo) * 0.6) lo = 0
    const pad = (hi - lo || Math.abs(hi) || 1) * 0.04
    return [lo === 0 ? 0 : lo - pad, hi + pad]
  }, [input, domain])

  const items: Item[] = React.useMemo(
    () =>
      input.map((g) => {
        const values = Array.from(g.values).filter((v) => Number.isFinite(v))
        const stats = summarize(values)
        // past the last value by one bandwidth, so the ends taper rather than stop flat; never below
        // zero for values that cannot be negative (expression), where the flat base is the truth
        let density: { x: number[]; y: number[] } = { x: [stats.min], y: [1] }
        if (stats.n > 1 && stats.max > stats.min) {
          const bw = kde(values, { from: stats.min, to: stats.min, steps: 1, adjust: smoothing }).bandwidth
          const from = stats.min >= 0 ? Math.max(0, stats.min - bw) : stats.min - bw
          density = kde(values, { from, to: stats.max + bw, steps: 80, adjust: smoothing })
        }
        return {
          key: g.series != null ? `${g.name}|${g.series}` : g.name,
          group: g.name,
          series: g.series,
          values,
          stats,
          density,
          color: colorOf(g.series ?? g.name),
        }
      }),
    [input, smoothing, colorOf]
  )

  // ---- layout
  const maxCount = Math.max(...items.map((i) => i.stats.n), 1)
  const showPoints = pointsProp ?? items.every((i) => i.stats.n <= 60)
  const iw = Math.max(1, width - AXIS_W - 4)
  const band = iw / Math.max(1, names.length)
  const slots = halves || !hasSeries ? 1 : seriesNames.length
  const sub = band / slots
  // a name too wide for its band goes on two lines, split where the longer line is shortest;
  // tilted only when even that does not fit
  const textW = (t: string) => t.length * 6.4
  const lines = names.map((n) => {
    if (textW(n) <= band - 8) return [n]
    const words = n.split(" ")
    let best: string[] = [n]
    let bw = Infinity
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")]
      const w = Math.max(...pair.map(textW))
      if (w < bw) {
        bw = w
        best = pair
      }
    }
    return best
  })
  const labelW = Math.max(...names.map(textW))
  const tilt = lines.some((l) => Math.max(...l.map(textW)) > band - 8)
  const twoLines = !tilt && lines.some((l) => l.length > 1)
  const bottom = (tilt ? Math.min(90, labelW * 0.6 + 14) : twoLines ? 38 : 22) + (counts && !tilt ? 16 : 0) + 6

  // brackets stack above the data, each on the lowest level free across its span
  const placedBrackets = React.useMemo(() => {
    const levels: [number, number][][] = []
    return comparisons
      .map((c) => {
        const a = names.indexOf(c.from)
        const b = names.indexOf(c.to)
        if (a < 0 || b < 0 || a === b) return null
        const [i, j] = a < b ? [a, b] : [b, a]
        let level = 0
        while (levels[level]?.some(([p, q]) => i <= q && j >= p)) level++
        ;(levels[level] ??= []).push([i, j])
        return { ...c, i, j, level }
      })
      .filter((c): c is NonNullable<typeof c> => c != null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparisons, names.join("|")])
  const top = 12 + (placedBrackets.length ? (Math.max(...placedBrackets.map((b) => b.level)) + 1) * 26 : 0)
  const total = top + height + bottom

  const y = React.useCallback((v: number) => top + height - ((v - v0) / (v1 - v0 || 1)) * height, [top, height, v0, v1])
  const { ticks } = niceTicks(v0, v1, Math.max(3, Math.round(height / 60)))

  const slotOf = (it: Item) => {
    const gi = names.indexOf(it.group)
    const si = halves || !hasSeries ? 0 : seriesNames.indexOf(it.series ?? "")
    return AXIS_W + gi * band + si * sub + sub / 2
  }
  const halfMax = Math.max(4, Math.min(sub * (halves ? 0.44 : 0.4), 54))
  const dmaxAll = Math.max(...items.map((i) => Math.max(...i.density.y)), 1e-12)
  const widthOf = (it: Item) => {
    const dmax = Math.max(...it.density.y, 1e-12)
    if (scale === "area") return halfMax / dmaxAll
    if (scale === "count") return (halfMax / dmax) * Math.sqrt(it.stats.n / maxCount)
    return halfMax / dmax
  }
  const halfAt = (it: Item, v: number) => {
    const { x, y: d } = it.density
    if (x.length < 2) return halfMax * 0.5
    const t = ((v - x[0]) / (x[x.length - 1] - x[0])) * (x.length - 1)
    const i = Math.max(0, Math.min(x.length - 2, Math.floor(t)))
    const f = Math.max(0, Math.min(1, t - i))
    return (d[i] * (1 - f) + d[i + 1] * f) * widthOf(it)
  }

  // ---- focus
  const keys = items.map((i) => i.key)
  const [hover, setHover] = React.useState<string | null>(null)
  const [hoverSeries, setHoverSeries] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<string | null>(defaultSelected ?? null)
  const [cursor, setCursor] = React.useState<string>(defaultSelected ?? keys[0] ?? "")
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const isOn = (it: Item) => (hoverSeries != null ? it.series === hoverSeries : active == null || it.key === active || (!it.series && it.group === active))
  const anyFocus = hoverSeries != null || active != null

  const focusOf = (k: string | null): ViolinFocus => {
    const it = k == null ? undefined : items.find((i) => i.key === k)
    return it ? { ...it.stats, group: it.group, series: it.series } : null
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, items])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    const gi = Math.floor((px - AXIS_W) / band)
    if (gi < 0 || gi >= names.length) return null
    const name = names[gi]
    if (!hasSeries) return name
    const series = halves ? seriesNames[px - (AXIS_W + gi * band + band / 2) < 0 ? 0 : 1] : seriesNames[Math.min(slots - 1, Math.floor((px - AXIS_W - gi * band) / sub))]
    const k = `${name}|${series}`
    return keys.includes(k) ? k : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const i = keys.indexOf(cursor)
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = keys[(i + 1) % keys.length]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = keys[(i - 1 + keys.length) % keys.length]
    else if (ev.key === "Home") next = keys[0]
    else if (ev.key === "End") next = keys[keys.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  // ---- jittered points, the same on every render
  const jitter = React.useMemo(() => {
    if (!showPoints) return new Map<string, [number, number][]>()
    return new Map(
      items.map((it, n) => {
        const r = rng(n * 7919 + 13)
        const cap = 400
        const step = Math.max(1, it.values.length / cap)
        const out: [number, number][] = []
        for (let i = 0; i < it.values.length; i += step) {
          const v = it.values[Math.floor(i)]
          out.push([r(), v])
        }
        return [it.key, out]
      })
    )
  }, [items, showPoints])

  const label =
    ariaLabel ??
    `${kind === "box" ? "Box" : "Violin"} plot${valueLabel ? ` of ${valueLabel}` : ""}: ${items
      .map((it) => `${it.series ? `${it.group}, ${it.series}` : it.group}, median ${format(it.stats.median)}, n ${it.stats.n}`)
      .join("; ")}`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const nameOf = (k: string) => k.replace("|", ", ")

  return (
    <div data-slot="violin-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": keys.length,
              "aria-valuenow": Math.max(1, keys.indexOf(cursor) + 1),
              "aria-valuetext": f ? `${nameOf(f.series ? `${f.group}|${f.series}` : f.group)}: median ${format(f.median)}, middle half ${format(f.q1)} to ${format(f.q3)}, n ${f.n}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const k = at(ev)
                setSelected(k)
                if (k != null) setCursor(k)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* value axis: dotted rules and their values */}
            {ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS_W} x2={width - 2} y1={y(t)} y2={y(t)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeDasharray="0 5" strokeLinecap="round" />
                <text x={AXIS_W - 10} y={y(t)} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520] tracking-[0.02em] tabular-nums">
                  {format(t)}
                </text>
              </g>
            ))}
            {valueLabel && (
              <text x={2} y={top + height / 2} transform={`rotate(-90 2 ${top + height / 2})`} dy="0.8em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem]">
                {valueLabel}
              </text>
            )}

            {/* the lit group's band, under everything */}
            {active != null &&
              hoverSeries == null &&
              (() => {
                const it = items.find((i) => i.key === active)
                if (!it) return null
                const cx = slotOf(it)
                const w = halves ? band : sub
                return <rect x={cx - w / 2 + 3} y={top - 6} width={w - 6} height={height + 12} rx={14} fill="var(--surface-container)" />
              })()}

            {items.map((it) => {
              const on = isOn(it)
              const dimmed = anyFocus && !on
              const c = it.color
              const stroke = dimmed ? `color-mix(in oklab, ${c} 30%, var(--background))` : c
              const fill = dimmed ? `color-mix(in oklab, ${c} 10%, var(--background))` : `color-mix(in oklab, ${c} 34%, var(--background))`
              const cx = slotOf(it)
              const side = halves ? (seriesNames.indexOf(it.series!) === 0 ? -1 : 1) : 0
              const s = it.stats
              const k = widthOf(it)
              const violin = kind !== "box" && it.density.x.length > 1
              // the outline: one side down from the top, the other back up (a half for split)
              let d = ""
              if (violin) {
                const right: [number, number][] = it.density.x.map((v, i) => [cx + (side === -1 ? -1 : 1) * it.density.y[i] * k, y(v)] as [number, number]).reverse()
                if (side === 0) {
                  const left: [number, number][] = [...right].reverse().map(([px, py]) => [2 * cx - px, py] as [number, number])
                  d = smooth(right) + smooth(left, false) + "Z"
                } else d = smooth(right) + `L${cx},${y(s.min)}L${cx},${y(s.max)}Z`
              }
              const boxW = kind === "box" ? Math.min(halfMax * 1.3, 44) : kind === "both" ? Math.max(8, Math.min(18, halfMax * 0.36)) : 7
              const bx = side === 0 ? cx - boxW / 2 : side === -1 ? cx - boxW - 3 : cx + 3
              const mid = bx + boxW / 2
              const pts = jitter.get(it.key)
              return (
                <g key={it.key} style={{ transition: "opacity 160ms" }}>
                  {violin && <path d={d} fill={fill} stroke={stroke} strokeWidth={2} strokeLinejoin="round" />}
                  {kind !== "box" && it.density.x.length < 2 && s.n > 0 && (
                    <line x1={cx - halfMax / 2} x2={cx + halfMax / 2} y1={y(s.median)} y2={y(s.median)} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
                  )}

                  {/* points, inside the shape */}
                  {pts?.map(([r, v], i) => {
                    const room = kind === "box" ? boxW * 0.42 : Math.max(1.5, halfAt(it, v) * 0.82 - 2)
                    const off = side === 0 ? (r - 0.5) * 2 * room : side * (2 + r * Math.max(0, room - 2))
                    return <circle key={i} cx={cx + off} cy={y(v)} r={s.n > 150 ? 1.6 : 2.6} fill={dimmed ? stroke : c} fillOpacity={kind === "box" ? 0.55 : 0.75} />
                  })}

                  {kind === "violin" && s.n > 0 && (
                    <>
                      {/* whiskers, the middle half as a slim pill, the median as a dot in it */}
                      <line x1={mid} x2={mid} y1={y(s.lo)} y2={y(s.hi)} stroke={dimmed ? stroke : "var(--foreground)"} strokeOpacity={dimmed ? 1 : 0.55} strokeWidth={1.5} strokeLinecap="round" />
                      <rect x={bx} y={y(s.q3)} width={boxW} height={Math.max(boxW, y(s.q1) - y(s.q3))} rx={boxW / 2} fill={dimmed ? stroke : "var(--foreground)"} fillOpacity={dimmed ? 1 : 0.8} transform={y(s.q1) - y(s.q3) < boxW ? `translate(0 ${-(boxW - (y(s.q1) - y(s.q3))) / 2})` : undefined} />
                      <circle cx={mid} cy={y(s.median)} r={2.2} fill="var(--background)" />
                    </>
                  )}

                  {kind !== "violin" && s.n > 0 && (
                    <>
                      <g stroke={stroke} strokeWidth={2} strokeLinecap="round">
                        <line x1={mid} x2={mid} y1={y(s.hi)} y2={y(s.q3)} />
                        <line x1={mid} x2={mid} y1={y(s.q1)} y2={y(s.lo)} />
                        {kind === "box" && (
                          <>
                            <line x1={mid - boxW * 0.22} x2={mid + boxW * 0.22} y1={y(s.hi)} y2={y(s.hi)} />
                            <line x1={mid - boxW * 0.22} x2={mid + boxW * 0.22} y1={y(s.lo)} y2={y(s.lo)} />
                          </>
                        )}
                      </g>
                      <rect
                        x={bx}
                        y={y(s.q3)}
                        width={boxW}
                        height={Math.max(2, y(s.q1) - y(s.q3))}
                        rx={Math.min(8, boxW / 2, (y(s.q1) - y(s.q3)) / 2)}
                        fill={kind === "box" ? fill : dimmed ? stroke : `color-mix(in oklab, ${c} 55%, var(--background))`}
                        stroke={stroke}
                        strokeWidth={2}
                      />
                      <line x1={bx + 3} x2={bx + boxW - 3} y1={y(s.median)} y2={y(s.median)} stroke={dimmed ? stroke : "var(--foreground)"} strokeWidth={3} strokeLinecap="round" />
                      {/* beyond the whiskers, when the values are not drawn already */}
                      {kind === "box" &&
                        !pts &&
                        it.values
                          .filter((v) => v < s.lo || v > s.hi)
                          .slice(0, 200)
                          .map((v, i) => <circle key={i} cx={mid} cy={y(v)} r={2.5} fill="none" stroke={stroke} strokeWidth={1.5} />)}
                    </>
                  )}
                </g>
              )
            })}

            {/* brackets between groups, labels above them */}
            {placedBrackets.map((b) => {
              const x1 = AXIS_W + b.i * band + band / 2
              const x2 = AXIS_W + b.j * band + band / 2
              const yy = top - 4 - b.level * 26
              return (
                <g key={`${b.from}-${b.to}`}>
                  <path d={`M${x1},${yy + 6}V${yy}H${x2}V${yy + 6}`} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                  <text x={(x1 + x2) / 2} y={yy - 5} textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[560] tabular-nums">
                    {b.label}
                  </text>
                </g>
              )
            })}

            {/* the median of the group in focus, named beside it */}
            {active != null &&
              hoverSeries == null &&
              (() => {
                const it = items.find((i) => i.key === active)
                if (!it || !it.stats.n) return null
                const text = `median ${format(it.stats.median)}`
                const w = text.length * 6.4 + 16
                const cx = slotOf(it)
                const side = halves ? (seriesNames.indexOf(it.series!) === 0 ? -1 : 1) : 1
                const reach = kind === "box" ? Math.min(halfMax * 1.3, 44) / 2 : halves ? halfMax : Math.max(halfAt(it, it.stats.median), 8)
                let x0 = side === 1 ? cx + reach + 8 : cx - reach - 8 - w
                if (x0 + w > width - 2) x0 = cx - reach - 8 - w
                if (x0 < AXIS_W) x0 = cx + reach + 8
                const yy = Math.max(top + 11, Math.min(top + height - 11, y(it.stats.median)))
                return (
                  <g>
                    <rect x={x0} y={yy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={yy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}

            {/* group names, and n under each */}
            {names.map((n, gi) => {
              const x = AXIS_W + gi * band + band / 2
              const lit = active == null || active === n || active.startsWith(`${n}|`)
              const its = items.filter((i) => i.group === n)
              const yy = top + height + 18
              return (
                <g key={n}>
                  {tilt ? (
                    <text x={x} y={yy - 4} transform={`rotate(-40 ${x} ${yy - 4})`} textAnchor="end" className={cn("text-[0.75rem] font-medium", lit ? "fill-foreground" : "fill-muted-foreground")}>
                      {n}
                    </text>
                  ) : (
                    <text x={x} y={yy} textAnchor="middle" className={cn("text-[0.75rem] font-medium", lit ? "fill-foreground" : "fill-muted-foreground")}>
                      {lines[gi].map((l, li) => (
                        <tspan key={li} x={x} dy={li ? 15 : 0}>
                          {l}
                        </tspan>
                      ))}
                    </text>
                  )}
                  {counts && !tilt && (
                    <text x={x} y={yy + 16 + (twoLines ? 15 : 0)} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                      n = {its.map((i) => i.stats.n.toLocaleString("en-US")).join(" / ")}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
      </div>

      {(legend ?? hasSeries) && hasSeries && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Series">
          {seriesNames.map((s) => (
            <span
              key={s}
              role="listitem"
              onPointerEnter={() => setHoverSeries(s)}
              onPointerLeave={() => setHoverSeries(null)}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground"
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(s) }} />
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { ViolinPlot, type ViolinPlotProps }
