"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo QQ Plot
 *
 * Observed against expected p-values, the check that goes beside every
 * Manhattan plot, in the chart family's language:
 *
 * - Each test is a dot at its expected and observed −log10 p; a study with
 *   no signal lies on the diagonal, inflation lifts the whole curve off it,
 *   and true associations break away only at the top.
 * - The 95% band of the expected order statistics (Beta quantiles) is a
 *   pale fill around the diagonal, so where the points leave it reads
 *   without a test.
 * - The genomic inflation factor λ (median χ² over its expectation) is a
 *   chip beside each series' name. Several `series` share one plot (before
 *   and after a correction, two phenotypes).
 * - Millions of tests are thinned to what can be seen: every point that
 *   moves at least a pixel and a half is kept, the top ones always.
 * - Pointing at the plot rings the nearest point and names its rank.
 *
 *   <QQPlot p={pvalues} />
 *   <QQPlot series={[{ name: "Uncorrected", p: raw }, { name: "PCs 1 to 10", p: adjusted }]} />
 *
 * Helpers: `genomicInflation` (λ from p-values).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const PALETTE: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

export type QQSeries = { name: string; p: ArrayLike<number>; color?: Color }
export type QQFocus = { series: string; rank: number; p: number; expected: number } | null

// inverse normal CDF (Acklam), relative error about 1e-9
function qnorm(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  if (p <= 0) return -Infinity
  if (p >= 1) return Infinity
  const lo = 0.02425
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - lo) return -qnorm(1 - p)
  const q = p - 0.5
  const r = q * q
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

/** Genomic inflation λ: the median χ² (1 df) of the p-values over 0.4549, its value with no inflation. */
export function genomicInflation(p: ArrayLike<number>) {
  const s = Array.from(p)
    .filter((v) => v > 0 && v <= 1)
    .sort((a, b) => a - b)
  if (!s.length) return NaN
  const med = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
  const z = qnorm(1 - med / 2)
  return (z * z) / 0.454936423119572
}

// regularized incomplete beta I_x(a, b) by its continued fraction (Numerical Recipes)
function lgamma(x: number): number {
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5)
  let s = 1.000000000190015
  for (const k of g) s += k / ++y
  return -t + Math.log((2.5066282746310005 * s) / x)
}
function betacf(a: number, b: number, x: number) {
  let c = 1
  let d = 1 - ((a + b) * x) / (a + 1)
  if (Math.abs(d) < 1e-30) d = 1e-30
  d = 1 / d
  let h = d
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < 1e-30) d = 1e-30
    c = 1 + aa / c
    if (Math.abs(c) < 1e-30) c = 1e-30
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + 1 + m2))
    d = 1 + aa * d
    if (Math.abs(d) < 1e-30) d = 1e-30
    c = 1 + aa / c
    if (Math.abs(c) < 1e-30) c = 1e-30
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-10) break
  }
  return h
}
function ibeta(x: number, a: number, b: number) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b
}
/** The q quantile of Beta(a, b), by bisection on log x (the quantiles here span many orders of magnitude). */
function qbeta(q: number, a: number, b: number) {
  let lo = -300
  let hi = 0
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2
    if (ibeta(10 ** mid, a, b) < q) lo = mid
    else hi = mid
  }
  return 10 ** ((lo + hi) / 2)
}

type QQPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** One set of p-values. */
  p?: ArrayLike<number>
  /** Or several, sharing the plot. */
  series?: QQSeries[]
  /** The 95% band of the expected order statistics. Default true. */
  band?: boolean
  /** The axis stops here; points past it are triangles at the top. Default: from the data. */
  yMax?: number
  /** Height in px. Default: the width, at most 360. */
  height?: number
  onActiveChange?: (focus: QQFocus) => void
}

const PAD = { l: 6, r: 44, t: 22, b: 46 }

function QQPlot({ p, series: given, band = true, yMax, height: heightProp, onActiveChange, className, "aria-label": ariaLabel, ...props }: QQPlotProps) {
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
  const series = React.useMemo<QQSeries[]>(() => given ?? (p ? [{ name: "Observed", p }] : []), [given, p])
  const height = heightProp ?? Math.min(360, Math.max(220, width))

  const prepared = React.useMemo(
    () =>
      series.map((s, k) => {
        const sorted = Array.from(s.p)
          .filter((v) => v > 0 && v <= 1)
          .sort((a, b) => a - b)
        return { name: s.name, color: `var(--${s.color ?? PALETTE[k % PALETTE.length]})`, sorted, n: sorted.length, lambda: genomicInflation(sorted) }
      }),
    [series]
  )
  const n = Math.max(1, ...prepared.map((s) => s.n))
  const xMax = Math.ceil(-Math.log10(0.5 / n) * 10) / 10
  const top = React.useMemo(() => {
    if (yMax) return yMax
    let m = xMax
    for (const s of prepared) if (s.n) m = Math.max(m, -Math.log10(s.sorted[0]))
    return Math.ceil(m * 1.05)
  }, [prepared, yMax, xMax])

  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (e: number) => PAD.l + (e / xMax) * iw
  const sy = (o: number) => PAD.t + ih - (Math.min(o, top) / top) * ih

  // thinned points: every one a pixel and a half from the last kept, the top hundred always
  const points = React.useMemo(() => {
    if (!width) return []
    return prepared.map((s) => {
      const out: { i: number; x: number; y: number; e: number; o: number }[] = []
      let lx = -Infinity
      let ly = -Infinity
      for (let i = 0; i < s.n; i++) {
        const e = -Math.log10((i + 0.5) / s.n)
        const o = -Math.log10(s.sorted[i])
        const x = sx(e)
        const y = sy(o)
        if (i < 100 || Math.abs(x - lx) >= 1.5 || Math.abs(y - ly) >= 1.5) {
          out.push({ i, x, y, e, o })
          lx = x
          ly = y
        }
      }
      return out
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepared, width, height, top, xMax])

  // the 95% band: Beta(i, n − i + 1) quantiles at ranks spread evenly in −log10
  const bandPath = React.useMemo(() => {
    if (!band || !width) return ""
    const ranks: number[] = []
    for (let k = 0; k <= 60; k++) ranks.push(Math.max(1, Math.min(n, Math.round(10 ** ((k / 60) * Math.log10(n))))))
    const uniq = [...new Set(ranks)].sort((a, b) => b - a)
    const upper: string[] = []
    const lower: string[] = []
    for (const i of uniq) {
      const e = -Math.log10((i - 0.5) / n)
      upper.push(`${sx(e).toFixed(1)},${sy(-Math.log10(qbeta(0.025, i, n - i + 1))).toFixed(1)}`)
      lower.push(`${sx(e).toFixed(1)},${sy(-Math.log10(qbeta(0.975, i, n - i + 1))).toFixed(1)}`)
    }
    return `M${upper.join("L")}L${lower.reverse().join("L")}Z`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [band, n, width, height, top, xMax])

  // ---- focus: the nearest thinned point
  const [hover, setHover] = React.useState<{ s: number; k: number } | null>(null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (!hover) return void cb.current?.(null)
    const pt = points[hover.s]?.[hover.k]
    if (pt) cb.current?.({ series: prepared[hover.s].name, rank: pt.i + 1, p: prepared[hover.s].sorted[pt.i], expected: 10 ** -pt.e })
  }, [hover, points, prepared])
  const onMove = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    const py = ev.clientY - b.top
    let best: { s: number; k: number } | null = null
    let bd = 14 * 14
    points.forEach((list, s) =>
      list.forEach((pt, k) => {
        const d = (pt.x - px) ** 2 + (pt.y - py) ** 2
        if (d < bd) {
          bd = d
          best = { s, k }
        }
      })
    )
    setHover(best)
  }

  const tickStep = (m: number) => (m <= 6 ? 1 : m <= 15 ? 2 : m <= 40 ? 5 : 10)
  const xTicks: number[] = []
  for (let v = 0; v <= xMax; v += tickStep(xMax)) xTicks.push(v)
  const yTicks: number[] = []
  for (let v = 0; v <= top; v += tickStep(top)) yTicks.push(v)
  const label =
    ariaLabel ??
    `QQ plot of ${prepared.map((s) => `${s.name}, ${s.n.toLocaleString("en-US")} tests, lambda ${s.lambda.toFixed(2)}`).join("; ")}`
  const fmtP = (v: number) => {
    if (v >= 0.001) return v.toPrecision(2)
    const e = Math.floor(Math.log10(v))
    return `${(v / 10 ** e).toFixed(1)}e${e}`
  }
  const act = hover ? points[hover.s]?.[hover.k] : undefined

  return (
    <div data-slot="qq-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div className="flex flex-wrap gap-1.5">
        {prepared.map((s) => (
          <span key={s.name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} />
            {s.name}
            <span className="tabular-nums text-muted-foreground">λ {s.lambda.toFixed(2)}</span>
          </span>
        ))}
      </div>
      <div ref={wrap} role="img" aria-label={label} className="relative w-full select-none" style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {bandPath && <path d={bandPath} fill="var(--surface-container-high)" />}
            <line x1={sx(0)} y1={sy(0)} x2={sx(Math.min(xMax, top))} y2={sy(Math.min(xMax, top))} stroke="var(--outline)" strokeWidth={2} strokeLinecap="round" />
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={PAD.t + ih + 6} y2={PAD.t + ih + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={PAD.t + ih + 24} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={PAD.l} y={10} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Observed −log₁₀ p
            </text>
            <text x={width - PAD.r} y={height - 2} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Expected −log₁₀ p
            </text>
            {points.map((list, s) => (
              <g key={prepared[s].name} fill={prepared[s].color} opacity={hover && hover.s !== s ? 0.35 : 1}>
                {list.map((pt) =>
                  pt.o > top ? (
                    <path key={pt.i} d={`M${pt.x},${pt.y - 4}l3.5,6h-7z`} />
                  ) : (
                    <circle key={pt.i} cx={pt.x} cy={pt.y} r={2.6} />
                  )
                )}
              </g>
            ))}
            {act &&
              hover &&
              (() => {
                const s = prepared[hover.s]
                const text = `Rank ${(act.i + 1).toLocaleString("en-US")}, p ${fmtP(s.sorted[act.i])}`
                const w = text.length * 6.6 + 16
                let lx = act.x + 12
                if (lx + w > width - 4) lx = act.x - 12 - w
                const ly = Math.max(12, act.y)
                return (
                  <g>
                    <circle cx={act.x} cy={act.y} r={7} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
    </div>
  )
}

export { QQPlot, type QQPlotProps }
