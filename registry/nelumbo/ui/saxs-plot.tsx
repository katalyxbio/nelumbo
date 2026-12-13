"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo SAXS Plot
 *
 * Small-angle scattering curves in the three views a SAXS analysis is
 * read through, switched by pills above the plot (or `view`):
 *
 * - Log: intensity on a log axis against q, each curve as dots in its hue
 *   (errors as a pale band), the points used for the Guinier fit solid.
 * - Guinier: ln(I / I₀) against q² over the low-q range, the fitted line
 *   through the points used and the rest of the range pale. Its slope is
 *   −Rg² / 3.
 * - Kratky, dimensionless: (q Rg)² I / I₀ against q Rg, so curves of
 *   different sizes share one scale. A compact globular protein peaks at
 *   1.104 where q Rg = √3 (marked); a flexible chain rises towards a
 *   plateau instead.
 *
 * `autoGuinier` picks the Guinier range the way AUTORG does: the longest
 * stretch from the low-q end, ending where q Rg reaches 1.3, whose fit
 * (weighted by the errors) stays within its noise. Give `guinier` to use
 * a range of your own. Chips give each curve's Rg and I₀; pointing at one
 * lights its curve. `selectable` makes the plot one keyboard stop where
 * ↑ ↓ pick a curve and ← → walk it; `onActiveChange` gets the point.
 *
 *   <SaxsPlot series={[{ name: "BSA", points: [[0.087, 56.6, 3.8], …] }]} />
 *
 * Helpers: `autoGuinier`, `guinierFit`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SaxsView = "log" | "guinier" | "kratky"
/** [q, I, σ] */
export type SaxsPoint = [number, number, number]
export type SaxsSeries = { name: string; points: SaxsPoint[]; color?: Color; guinier?: [number, number] }
export type GuinierFit = { rg: number; i0: number; first: number; last: number; chi2: number }
export type SaxsFocus = { name: string; q: number; intensity: number; error: number } | null

/** Weighted least squares of ln I against q² over points first..last (inclusive). */
export function guinierFit(points: SaxsPoint[], first: number, last: number): GuinierFit {
  let W = 0
  let mx = 0
  let my = 0
  const rows: [number, number, number][] = []
  for (let i = first; i <= last; i++) {
    const [q, I, e] = points[i]
    if (I <= 0) continue
    const w = (I / (e || I * 0.05)) ** 2
    rows.push([q * q, Math.log(I), w])
    W += w
    mx += w * q * q
    my += w * Math.log(I)
  }
  mx /= W || 1
  my /= W || 1
  let sxy = 0
  let sxx = 0
  for (const [x, y, w] of rows) {
    sxy += w * (x - mx) * (y - my)
    sxx += w * (x - mx) ** 2
  }
  const slope = sxy / (sxx || 1)
  const icpt = my - slope * mx
  const rg = slope < 0 ? Math.sqrt(-3 * slope) : NaN
  let chi = 0
  for (const [x, y, w] of rows) chi += w * (y - (icpt + slope * x)) ** 2
  return { rg, i0: Math.exp(icpt), first, last, chi2: chi / Math.max(1, rows.length - 2) }
}

/** An AUTORG-like choice of Guinier range: the longest good one from the low-q end with q·Rg ≤ 1.3. */
export function autoGuinier(points: SaxsPoint[]): GuinierFit | null {
  const n = points.length
  let best: (GuinierFit & { score: number }) | null = null
  for (let a = 0; a < Math.max(1, Math.floor(n / 10)); a++) {
    for (let b = a + 6; b < Math.floor(n / 2); b++) {
      const fit = guinierFit(points, a, b)
      if (!Number.isFinite(fit.rg)) continue
      if (points[b][0] * fit.rg > 1.3) break
      if (points[a][0] * fit.rg > 1.0) break
      const score = (b - a) / (1 + Math.max(0, fit.chi2 - 1))
      if (!best || score > best.score) best = { ...fit, score }
    }
  }
  if (!best) return null
  const { score: _score, ...fit } = best
  return fit
}

type SaxsPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: SaxsSeries[]
  view?: SaxsView
  defaultView?: SaxsView
  onViewChange?: (view: SaxsView) => void
  switcher?: boolean
  /** The unit of q. Default "nm⁻¹". */
  qUnit?: string
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SaxsFocus) => void
}

const HUES: Color[] = ["blue", "orange", "green", "purple", "red", "cyan"]
const PAD = { l: 8, r: 52, t: 30, b: 40 }
const VIEWS: [SaxsView, string][] = [
  ["log", "Log"],
  ["guinier", "Guinier"],
  ["kratky", "Kratky"],
]

function niceStep(span: number, n: number) {
  const raw = span / n || 1
  const p = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= raw) ?? 10) * p
}
const sup = (e: number) =>
  String(e)
    .split("")
    .map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"["0123456789-".indexOf(c)])
    .join("")

function SaxsPlot({
  series,
  view: viewProp,
  defaultView = "log",
  onViewChange,
  switcher = true,
  qUnit = "nm⁻¹",
  height = 380,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SaxsPlotProps) {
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
  const clip = `saxs-${React.useId().replace(/:/g, "")}`
  const [ownView, setOwnView] = React.useState<SaxsView>(defaultView)
  const view = viewProp ?? ownView
  const setView = (v: SaxsView) => {
    setOwnView(v)
    onViewChange?.(v)
  }

  const fits = React.useMemo(() => series.map((s) => (s.guinier ? guinierFit(s.points, s.guinier[0], s.guinier[1]) : autoGuinier(s.points))), [series])
  const colorOf = (k: number) => `var(--${series[k].color ?? HUES[k % HUES.length]})`

  // each view's coordinates of a point, or null when it is off the view
  const coord = (k: number, i: number): [number, number] | null => {
    const [q, I] = series[k].points[i]
    const f = fits[k]
    if (view === "log") return I > 0 ? [q, Math.log10(I)] : null
    if (!f || !Number.isFinite(f.rg)) return null
    if (view === "guinier") return I > 0 && q * f.rg <= 1.6 ? [q * q, Math.log(I / f.i0)] : null
    return [q * f.rg, (q * f.rg) ** 2 * (I / f.i0)]
  }
  const pts = series.flatMap((s, k) => s.points.map((_, i) => coord(k, i)).filter((p): p is [number, number] => p != null))
  let xMin = view === "guinier" || view === "kratky" ? 0 : Math.min(...pts.map((p) => p[0]))
  let xMax = Math.max(...pts.map((p) => p[0]))
  let yMin = Math.min(...pts.map((p) => p[1]))
  let yMax = Math.max(...pts.map((p) => p[1]))
  if (view === "kratky") {
    xMax = Math.min(xMax, 10)
    const inView = pts.filter((p) => p[0] <= xMax).map((p) => p[1])
    yMin = Math.min(0, ...inView)
    yMax = Math.min(Math.max(1.6, ...inView.slice().sort((a, b) => a - b).slice(Math.floor(inView.length * 0.02), Math.ceil(inView.length * 0.98))), 4)
  }
  if (view === "log") {
    yMin = Math.floor(yMin)
    yMax = Math.ceil(yMax)
    xMin = 0
  }
  // the tick count whose nice step overshoots the data least, so the axis ends near the last point
  const xStep = [6, 5, 7, 4]
    .map((n) => niceStep(xMax - xMin, n))
    .reduce((best, st) => (Math.ceil(xMax / st) * st < Math.ceil(xMax / best) * best ? st : best))
  const yStep = view === "log" ? 1 : niceStep(yMax - yMin, 5)
  if (view !== "log") {
    yMin = Math.floor(yMin / yStep) * yStep
    yMax = Math.ceil(yMax / yStep) * yStep
  }
  xMax = Math.ceil(xMax / xStep) * xStep
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (x: number) => PAD.l + ((x - xMin) / (xMax - xMin || 1)) * iw
  const sy = (y: number) => PAD.t + ih - ((Math.max(yMin, Math.min(yMax, y)) - yMin) / (yMax - yMin || 1)) * ih

  type Id = [number, number]
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverSeries, setHoverSeries] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState<Id>([0, fits[0]?.first ?? 0])
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const lit = hoverSeries ?? active?.[0] ?? null
  const focusOf = (a: Id | null): SaxsFocus => {
    if (!a) return null
    const [q, I, e] = series[a[0]].points[a[1]]
    return { name: series[a[0]].name, q, intensity: I, error: e }
  }
  const key = active ? `${active[0]}.${active[1]}` : ""
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const at = (ev: React.PointerEvent): Id | null => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: Id | null = null
    let bd = 12 * 12
    series.forEach((s, k) =>
      s.points.forEach((_, i) => {
        const c = coord(k, i)
        if (!c || c[0] > xMax || c[0] < xMin) return
        const d = (sx(c[0]) - mx) ** 2 + (sy(c[1]) - my) ** 2
        if (d < bd) {
          bd = d
          best = [k, i]
        }
      }),
    )
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const [k, i] = cursor
    const n = series[k].points.length
    let next: Id = cursor
    const step = ev.shiftKey ? 10 : 1
    if (ev.key === "ArrowRight") next = [k, Math.min(n - 1, i + step)]
    else if (ev.key === "ArrowLeft") next = [k, Math.max(0, i - step)]
    else if (ev.key === "ArrowUp") next = [Math.min(series.length - 1, k + 1), 0]
    else if (ev.key === "ArrowDown") next = [Math.max(0, k - 1), 0]
    else if (ev.key === "Home") next = [k, 0]
    else if (ev.key === "End") next = [k, n - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const xTicks: number[] = []
  for (let i = Math.ceil(xMin / xStep - 1e-9); i * xStep <= xMax + 1e-9; i++) xTicks.push(+(i * xStep).toPrecision(6) || 0)
  const yTicks: number[] = []
  for (let i = Math.round(yMin / yStep); i * yStep <= yMax + 1e-9; i++) yTicks.push(+(i * yStep).toPrecision(6) || 0)
  const yCaption = view === "log" ? "Intensity" : view === "guinier" ? "ln(I / I₀)" : "(q Rg)² I / I₀"
  const xCaption = view === "log" ? `q (${qUnit})` : view === "guinier" ? `q² (${qUnit.replace("⁻¹", "⁻²")})` : "q Rg"
  const f = focusOf(selectable && focused ? cursor : selected)
  const aria =
    ariaLabel ??
    `SAXS, ${view} view, ${series.length} curves: ${series.map((s, k) => `${s.name} Rg ${fits[k] ? fits[k]!.rg.toFixed(2) : "unknown"} ${qUnit === "nm⁻¹" ? "nm" : "Å"}`).join(", ")}`
  const rgUnit = qUnit === "nm⁻¹" ? "nm" : "Å"

  return (
    <div data-slot="saxs-plot" className={cn("grid w-full gap-4", className)} {...props}>
      {switcher && (
        <div className="flex gap-1.5" role="radiogroup" aria-label="View">
          {VIEWS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                "inline-flex h-8 items-center rounded-full px-3.5 text-[0.8125rem] font-[560] outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                view === v ? "bg-secondary text-secondary-foreground" : "bg-surface-container text-muted-foreground hover:bg-surface-container-high",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "application",
              tabIndex: 0,
              "aria-roledescription": "SAXS plot",
              "aria-label": aria,
              "aria-description": f ? `${f.name}: q ${f.q}, I ${f.intensity}` : undefined,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a) setCursor(a)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <defs>
              <clipPath id={clip}>
                <rect x={PAD.l - 6} y={PAD.t - 6} width={iw + 12} height={ih + 12} />
              </clipPath>
            </defs>
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yCaption}
            </text>
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {view === "log" ? `10${sup(t)}` : +t.toPrecision(3)}
              </text>
            ))}
            {view !== "log" && yMin < 0 && <line x1={PAD.l} x2={width - PAD.r} y1={sy(0)} y2={sy(0)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(yMin)} y2={sy(yMin)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(yMin) + 6} y2={sy(yMin) + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {+t.toPrecision(3)}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xCaption}
            </text>
            {view === "kratky" && (
              <g>
                <line x1={sx(Math.sqrt(3))} x2={sx(Math.sqrt(3))} y1={PAD.t} y2={sy(yMin)} stroke="var(--outline)" strokeWidth={1.5} strokeDasharray="0 4" strokeLinecap="round" />
                <line x1={PAD.l} x2={width - PAD.r} y1={sy(3 / Math.E)} y2={sy(3 / Math.E)} stroke="var(--outline)" strokeWidth={1.5} strokeDasharray="0 4" strokeLinecap="round" />
                <rect x={sx(Math.sqrt(3)) + 8} y={PAD.t} width={92} height={20} rx={10} fill="var(--surface-container, var(--muted))" />
                <text x={sx(Math.sqrt(3)) + 54} y={PAD.t + 10} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[620] tabular-nums">
                  globular: √3, 1.104
                </text>
              </g>
            )}
            <g clipPath={`url(#${clip})`}>
              {series.map((s, k) => {
                const on = lit == null || lit === k
                const fit = fits[k]
                const used = (i: number) => fit != null && i >= fit.first && i <= fit.last
                return (
                  <g key={s.name} opacity={on ? 1 : 0.2}>
                    {view === "log" && (
                      <path
                        d={
                          s.points
                            .map(([q, I, e], i) => (I - e > 0 ? `${i ? "L" : "M"}${sx(q).toFixed(1)} ${sy(Math.log10(I + e)).toFixed(1)}` : ""))
                            .join("") +
                          s.points
                            .slice()
                            .reverse()
                            .map(([q, I, e]) => (I - e > 0 ? `L${sx(q).toFixed(1)} ${sy(Math.log10(I - e)).toFixed(1)}` : ""))
                            .join("") +
                          "Z"
                        }
                        fill={`color-mix(in oklab, ${colorOf(k)} 16%, transparent)`}
                      />
                    )}
                    {view === "guinier" && fit && (
                      <line
                        x1={sx(0)}
                        x2={sx(Math.min(xMax, (1.6 / fit.rg) ** 2))}
                        y1={sy(0)}
                        y2={sy((-(fit.rg ** 2) / 3) * Math.min(xMax, (1.6 / fit.rg) ** 2))}
                        stroke={colorOf(k)}
                        strokeWidth={3}
                        strokeLinecap="round"
                        opacity={0.55}
                      />
                    )}
                    {s.points.map((_, i) => {
                      const c = coord(k, i)
                      if (!c || c[0] > xMax) return null
                      const solid = view === "kratky" || used(i)
                      return (
                        <circle
                          key={i}
                          cx={sx(c[0])}
                          cy={sy(c[1])}
                          r={view === "log" ? 1.8 : 2.6}
                          fill={solid ? colorOf(k) : `color-mix(in oklab, ${colorOf(k)} 40%, var(--background))`}
                        />
                      )
                    })}
                  </g>
                )
              })}
            </g>
            {active &&
              (() => {
                const c = coord(active[0], active[1])
                if (!c) return null
                const fo = focusOf(active)!
                const x = sx(c[0])
                const y = sy(c[1])
                const text = `${fo.name}  q ${+fo.q.toPrecision(3)}  I ${+fo.intensity.toPrecision(3)}`
                const w = text.length * 6.2 + 20
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={8} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={y - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Curves">
          {series.map((s, k) => {
            const fit = fits[k]
            return (
              <span
                key={s.name}
                role="listitem"
                onPointerEnter={() => setHoverSeries(k)}
                onPointerLeave={() => setHoverSeries(null)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground tabular-nums transition-colors",
                  lit === k ? "bg-surface-container-high" : "bg-surface-container",
                )}
              >
                <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
                {s.name}
                <span className="text-muted-foreground">
                  {fit
                    ? `Rg ${fit.rg.toFixed(2)} ${rgUnit}, I₀ ${+fit.i0.toPrecision(3)}, points ${fit.first + 1}–${fit.last + 1}`
                    : "no Guinier range"}
                </span>
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

export { SaxsPlot, type SaxsPlotProps }
