"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Survival Plot
 *
 * Kaplan–Meier curves for time to an event, in the chart family's
 * language:
 *
 * - Each group a step line in full colour, its 95% confidence interval as a
 *   pale band behind it, each censored subject a small tick on the line.
 * - The share surviving on a value axis on the right without grid, time
 *   underneath; the median, where a curve crosses half, marked with a dot
 *   and named in the legend.
 * - The log-rank test across the groups as a tonal pill in the corner.
 * - A risk table underneath: how many are still followed at each tick.
 * - Pointing anywhere sets a guide at that time and names each group's
 *   survival and number at risk; `selectable` walks the ticks with the
 *   arrows and `onActiveChange` gets the time and the values.
 *
 *   <SurvivalPlot unit="months" groups={[{ name: "Mutant", time, event }, { name: "Wild type", time: t2, event: e2 }]} />
 *
 * Helpers: `kaplanMeier` (the estimate with Greenwood's log-log interval),
 * `logRank` (χ² and p across groups), `medianSurvival`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SurvivalGroup = {
  name: string
  /** Follow-up time of each subject. */
  time: ArrayLike<number>
  /** Whether each subject had the event (true) or was censored (false). */
  event: ArrayLike<boolean | number>
  color?: Color
}
export type KMStep = { t: number; s: number; lo: number; hi: number; atRisk: number; events: number; censored: number }
export type SurvivalFocus = { time: number; groups: { name: string; survival: number; atRisk: number }[] } | null

/** Kaplan–Meier estimate: one step per distinct time, starting at t = 0, with a 95% log-log interval (Greenwood). */
export function kaplanMeier(time: ArrayLike<number>, event: ArrayLike<boolean | number>): KMStep[] {
  const idx = Array.from({ length: time.length }, (_, i) => i).sort((a, b) => time[a] - time[b])
  let atRisk = idx.length
  let s = 1
  let g = 0 // Greenwood's sum
  const out: KMStep[] = [{ t: 0, s: 1, lo: 1, hi: 1, atRisk, events: 0, censored: 0 }]
  let k = 0
  while (k < idx.length) {
    const t = time[idx[k]]
    let d = 0
    let c = 0
    while (k < idx.length && time[idx[k]] === t) {
      if (event[idx[k]]) d++
      else c++
      k++
    }
    const n = atRisk
    if (d > 0) {
      s *= 1 - d / n
      if (n > d) g += d / (n * (n - d))
    }
    let lo = s
    let hi = s
    if (s > 0 && s < 1 && g > 0) {
      const se = Math.sqrt(g) / Math.abs(Math.log(s))
      lo = s ** Math.exp(1.96 * se)
      hi = s ** Math.exp(-1.96 * se)
    } else if (s === 0) {
      lo = 0
      hi = out[out.length - 1].hi
    }
    out.push({ t, s, lo, hi, atRisk: n, events: d, censored: c })
    atRisk -= d + c
  }
  return out
}

/** The first time the estimate falls to one half or below, or null if it never does. */
export function medianSurvival(steps: KMStep[]) {
  return steps.find((p) => p.s <= 0.5)?.t ?? null
}

/** Log-rank test of equal survival across groups: χ² with groups − 1 degrees of freedom, and its p. */
export function logRank(groups: { time: ArrayLike<number>; event: ArrayLike<boolean | number> }[]) {
  const G = groups.length
  const all: { t: number; g: number; e: boolean }[] = []
  groups.forEach((gr, g) => {
    for (let i = 0; i < gr.time.length; i++) all.push({ t: gr.time[i], g, e: !!gr.event[i] })
  })
  all.sort((a, b) => a.t - b.t)
  const n = groups.map((gr) => gr.time.length)
  const O = new Array(G).fill(0)
  const E = new Array(G).fill(0)
  const V: number[][] = Array.from({ length: G }, () => new Array(G).fill(0))
  let k = 0
  while (k < all.length) {
    const t = all[k].t
    const d = new Array(G).fill(0)
    const c = new Array(G).fill(0)
    while (k < all.length && all[k].t === t) {
      if (all[k].e) d[all[k].g]++
      else c[all[k].g]++
      k++
    }
    const N = n.reduce((a, b) => a + b, 0)
    const D = d.reduce((a, b) => a + b, 0)
    if (D > 0 && N > 1) {
      for (let i = 0; i < G; i++) {
        O[i] += d[i]
        E[i] += (D * n[i]) / N
        for (let j = 0; j < G; j++) V[i][j] += ((D * (N - D)) / (N * N * (N - 1))) * (i === j ? n[i] * (N - n[i]) : -n[i] * n[j])
      }
    }
    for (let i = 0; i < G; i++) n[i] -= d[i] + c[i]
  }
  // χ² = (O − E)ᵀ V⁻¹ (O − E) over the first G − 1 groups
  const m = G - 1
  if (m < 1) return { chi2: 0, df: 0, p: 1 }
  const A = Array.from({ length: m }, (_, i) => [...V[i].slice(0, m), O[i] - E[i]])
  for (let col = 0; col < m; col++) {
    let piv = col
    for (let r = col + 1; r < m; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r
    ;[A[col], A[piv]] = [A[piv], A[col]]
    if (Math.abs(A[col][col]) < 1e-12) return { chi2: 0, df: m, p: 1 }
    for (let r = 0; r < m; r++) {
      if (r === col) continue
      const f = A[r][col] / A[col][col]
      for (let cc = col; cc <= m; cc++) A[r][cc] -= f * A[col][cc]
    }
  }
  let chi2 = 0
  for (let i = 0; i < m; i++) chi2 += (O[i] - E[i]) * (A[i][m] / A[i][i])
  return { chi2, df: m, p: chiSquareP(chi2, m) }
}

// upper tail of χ² with k degrees of freedom: the regularised upper incomplete gamma Q(k/2, x/2)
function chiSquareP(x: number, k: number) {
  if (x <= 0) return 1
  const a = k / 2
  const z = x / 2
  const lg = lnGamma(a)
  if (z < a + 1) {
    let sum = 1 / a
    let term = sum
    for (let n = 1; n < 500; n++) {
      term *= z / (a + n)
      sum += term
      if (term < sum * 1e-15) break
    }
    return Math.max(0, 1 - sum * Math.exp(-z + a * Math.log(z) - lg))
  }
  // continued fraction (Lentz)
  let b = z + 1 - a
  let c = 1e300
  let d = 1 / b
  let h = d
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < 1e-300) d = 1e-300
    c = b + an / c
    if (Math.abs(c) < 1e-300) c = 1e-300
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-15) break
  }
  return Math.exp(-z + a * Math.log(z) - lg) * h
}
function lnGamma(x: number): number {
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5)
  let s = 1.000000000190015
  for (const c of g) s += c / ++y
  return -t + Math.log((2.5066282746310005 * s) / x)
}

const sup = (n: number) => String(n).replace(/[-0-9]/g, (d) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(d)])
function formatP(p: number) {
  if (p >= 0.001) return p.toPrecision(2)
  const e = Math.floor(Math.log10(p))
  const m = p / 10 ** e
  return `${Math.abs(m - 1) < 0.05 ? "" : `${Number(m.toFixed(1))} × `}10${sup(e)}`
}

const ORDER: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

type SurvivalPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  groups: SurvivalGroup[]
  /** The time axis's unit, as written under it. Default "months". */
  unit?: string
  /** Where the time axis ends; default the longest follow-up. */
  maxTime?: number
  /** Tick spacing on the time axis; default chosen from the span. */
  step?: number
  /** Confidence bands. Default true. */
  ci?: boolean
  /** The risk table under the plot. Default true. */
  riskTable?: boolean
  /** The log-rank pill, when there are two groups or more. Default true. */
  test?: boolean
  /** Label of the value axis. Default "Survival". */
  label?: string
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SurvivalFocus) => void
}

function SurvivalPlot({
  groups,
  unit = "months",
  maxTime,
  step,
  ci = true,
  riskTable = true,
  test = true,
  label: yLabel = "Survival",
  height = 280,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SurvivalPlotProps) {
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

  const gs = groups.map((g, k) => ({ ...g, color: g.color ?? ORDER[k % ORDER.length] }))
  const curves = React.useMemo(() => groups.map((g) => kaplanMeier(g.time, g.event)), [groups])
  const lr = React.useMemo(() => (groups.length > 1 ? logRank(groups) : null), [groups])
  const medians = curves.map(medianSurvival)
  const tMax = maxTime ?? Math.max(1, ...groups.flatMap((g) => Array.from(g.time)))
  const tick = step ?? (() => {
    const raw = tMax / 6
    const p = 10 ** Math.floor(Math.log10(raw))
    const m = raw / p
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p
  })()
  const ticks = Array.from({ length: Math.floor(tMax / tick + 1e-9) + 1 }, (_, i) => Math.round(i * tick * 1e6) / 1e6)

  const nameW = riskTable ? Math.min(140, Math.max(60, ...gs.map((g) => g.name.length * 7 + 22))) : 0
  const PAD = { l: Math.max(14, nameW + 18), r: 50, t: 26 }
  const iw = Math.max(10, width - PAD.l - PAD.r)
  const ih = height
  const x = (t: number) => PAD.l + (Math.min(t, tMax) / tMax) * iw
  const y = (s: number) => PAD.t + (1 - s) * ih
  const axisY = PAD.t + ih
  const rowH = 22
  const tableTop = axisY + 66
  const total = riskTable ? tableTop + gs.length * rowH + 4 : axisY + 44

  // the step at time t
  const at = (k: number, t: number) => {
    const c = curves[k]
    let i = 0
    while (i + 1 < c.length && c[i + 1].t <= t) i++
    return c[i]
  }
  const atRiskAt = (k: number, t: number) => {
    const g = groups[k]
    let n = 0
    for (let i = 0; i < g.time.length; i++) if (g.time[i] >= t) n++
    return n
  }

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(Math.min(ticks.length - 1, Math.floor(ticks.length / 2)))
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? ticks[cursor] : selected)
  const focusOf = (t: number | null): SurvivalFocus => (t == null ? null : { time: t, groups: gs.map((g, k) => ({ name: g.name, survival: at(k, t).s, atRisk: atRiskAt(k, t) })) })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, curves])

  const pick = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    const py = ev.clientY - b.top
    if (px < PAD.l - 4 || px > PAD.l + iw + 4 || py > axisY + 8) return null
    return Math.max(0, Math.min(tMax, ((px - PAD.l) / iw) * tMax))
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(ticks.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = ticks.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(ticks[j])
  }

  const pct = (s: number) => `${Math.round(s * 100)}%`
  const tFmt = (t: number) => (Number.isInteger(t) ? String(t) : t.toFixed(1))
  const f = focusOf(selected ?? (focused ? ticks[cursor] : null))
  const label =
    ariaLabel ??
    `Kaplan–Meier survival of ${gs.length} groups over ${tFmt(tMax)} ${unit}: ${gs
      .map((g, k) => `${g.name}, ${groups[k].time.length} subjects, median ${medians[k] != null ? `${tFmt(medians[k]!)} ${unit}` : "not reached"}`)
      .join("; ")}${lr ? `; log-rank p ${formatP(lr.p)}` : ""}`

  const stepPath = (c: KMStep[], key: "s" | "lo" | "hi") => {
    let d = `M${x(0)},${y(c[0][key])}`
    for (let i = 1; i < c.length; i++) {
      if (c[i].t > tMax) break
      d += `H${x(c[i].t)}V${y(c[i][key])}`
    }
    const last = c.filter((p) => p.t <= tMax)
    const lastT = Math.min(tMax, Math.max(...Array.from({ length: c.length }, (_, i) => c[i].t)))
    return d + `H${x(Math.max(last[last.length - 1].t, lastT))}`
  }
  const bandPath = (c: KMStep[]) => {
    const pts = c.filter((p) => p.t <= tMax)
    const end = pts[pts.length - 1].t
    let top = `M${x(0)},${y(pts[0].hi)}`
    for (let i = 1; i < pts.length; i++) top += `H${x(pts[i].t)}V${y(pts[i].hi)}`
    top += `H${x(end)}V${y(pts[pts.length - 1].lo)}`
    let bot = ""
    for (let i = pts.length - 1; i >= 1; i--) bot += `H${x(pts[i].t)}V${y(pts[i - 1].lo)}`
    return top + bot + `H${x(0)}Z`
  }

  return (
    <div data-slot="survival-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(pick(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": tMax,
              "aria-valuenow": f?.time ?? 0,
              "aria-valuetext": f ? `${tFmt(f.time)} ${unit}: ${f.groups.map((g) => `${g.name} ${pct(g.survival)}, ${g.atRisk} at risk`).join("; ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => setSelected(pick(ev)),
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <text key={v} x={PAD.l + iw + 14} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {pct(v)}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0.5)} y2={y(0.5)} stroke="var(--outline-variant)" strokeWidth={1} strokeDasharray="2 4" />
            {ticks.map((t) => (
              <text key={t} x={x(t)} y={axisY + 20} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {tFmt(t)}
              </text>
            ))}
            <text x={PAD.l + iw} dx={14} y={axisY + 20} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {unit}
            </text>

            {active != null && <line x1={x(active)} x2={x(active)} y1={PAD.t - 4} y2={riskTable ? total - 2 : axisY + 4} stroke="var(--foreground)" strokeOpacity={0.35} strokeWidth={1.5} strokeLinecap="round" />}

            {ci && curves.map((c, k) => <path key={`b${k}`} d={bandPath(c)} fill={`color-mix(in oklab, var(--${gs[k].color}) 16%, transparent)`} />)}
            {curves.map((c, k) => (
              <g key={k}>
                <path d={stepPath(c, "s")} fill="none" stroke={`var(--${gs[k].color})`} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                {c.map((p, i) =>
                  p.censored > 0 && p.t <= tMax ? <rect key={i} x={x(p.t) - 1.25} y={y(p.s) - 5} width={2.5} height={10} rx={1.25} fill={`var(--${gs[k].color})`} /> : null
                )}
                {medians[k] != null && medians[k]! <= tMax && <circle cx={x(medians[k]!)} cy={y(0.5)} r={4} fill={`var(--${gs[k].color})`} stroke="var(--background)" strokeWidth={1.5} />}
              </g>
            ))}

            {test && lr && (
              (() => {
                const text = `Log-rank p ${formatP(lr.p)}`
                const w = text.length * 6.6 + 20
                return (
                  <g>
                    <rect x={PAD.l + iw - w} y={PAD.t} width={w} height={24} rx={12} fill="var(--surface-container-high)" />
                    <text x={PAD.l + iw - w / 2} y={PAD.t + 12} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()
            )}

            {/* number at risk */}
            {riskTable && (
              <g>
                <text x={0} y={tableTop - 14} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  Number at risk
                </text>
                {gs.map((g, k) => (
                  <g key={g.name}>
                    <circle cx={5} cy={tableTop + k * rowH + rowH / 2} r={4} fill={`var(--${g.color})`} />
                    <text x={15} y={tableTop + k * rowH + rowH / 2} dy="0.35em" className="fill-foreground text-[0.75rem] font-[520]">
                      {g.name.length * 7 + 22 > nameW ? `${g.name.slice(0, Math.floor((nameW - 26) / 7))}…` : g.name}
                    </text>
                    {ticks.map((t) => (
                      <text key={t} x={x(t)} y={tableTop + k * rowH + rowH / 2} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                        {atRiskAt(k, t)}
                      </text>
                    ))}
                  </g>
                ))}
              </g>
            )}

            {active != null &&
              (() => {
                const lines = gs.map((g, k) => ({ g, s: at(k, active).s }))
                const text = `${tFmt(active)} ${unit}: ${lines.map((l) => `${l.g.name} ${pct(l.s)}`).join(", ")}`
                const w = text.length * 6.6 + 18
                let lx = x(active) + 10
                if (lx + w > width - 4) lx = x(active) - 10 - w
                lx = Math.max(0, lx)
                return (
                  <g>
                    {lines.map((l) => (
                      <circle key={l.g.name} cx={x(active)} cy={y(l.s)} r={4.5} fill={`var(--${l.g.color})`} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={lx} y={axisY - 34} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={axisY - 23} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem] text-foreground" aria-hidden>
          {gs.map((g, k) => (
            <span key={g.name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="h-1 w-4 rounded-full" style={{ background: `var(--${g.color})` }} />
              {g.name}
              <span className="text-muted-foreground tabular-nums">
                {groups[k].time.length}, median {medians[k] != null ? `${tFmt(medians[k]!)} ${unit}` : "not reached"}
              </span>
            </span>
          ))}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
            <span className="h-2.5 w-[2.5px] rounded-full bg-foreground" />
            Censored
          </span>
        </div>
      )}
    </div>
  )
}

export { SurvivalPlot, type SurvivalPlotProps }
