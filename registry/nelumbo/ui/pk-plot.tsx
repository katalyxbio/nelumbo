"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo PK Plot
 *
 * Concentration against time for every subject, with the non-compartmental
 * analysis of the one in focus drawn on the curve, in the chart family's
 * language:
 *
 * - A thin pale line per subject; the subject in focus in full color with
 *   its sampling points, the area under it shaded (linear trapezoids while
 *   the concentration rises, log trapezoids while it falls, as WinNonlin and
 *   PKNCA do), Cmax ringed with its Tmax dropped to the axis, and the
 *   terminal phase as a dashed line through the points the half-life was
 *   taken from (the last three or more points whose log-linear fit has the
 *   best adjusted R²).
 * - A readout for the subject: Cmax, Tmax, AUClast, terminal half-life,
 *   AUC to infinity and the share that was extrapolated.
 * - Linear or log concentration axis, switched by two chips; the value axis
 *   on the right, no grid. Pointing at a curve lights it; `selectable`
 *   walks the subjects with the arrows and `onActiveChange` gets the one in
 *   focus with its analysis.
 *
 *   <PkPlot subjects={[{ name: "1", points: [[0, 0.7], [0.25, 2.8], [1.12, 10.5]] }]} />
 *
 * `nca(points)` is the analysis on its own.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type PkSubject = { name: string; points: [number, number][]; dose?: number }
export type Nca = {
  cmax: number
  tmax: number
  tlast: number
  clast: number
  auclast: number
  /** Terminal rate constant, 1/time; null when fewer than three points fall after Cmax. */
  lambdaZ: number | null
  halfLife: number | null
  aucInf: number | null
  /** Share of AUC to infinity that lies past the last sample, 0 to 1. */
  extrapolated: number | null
  r2: number | null
  /** The points the terminal phase was fitted to, with its line. */
  terminal: { from: number; to: number; intercept: number; slope: number; n: number } | null
}
export type PkFocus = { subject: string; index: number; nca: Nca } | null

type PkPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  subjects: PkSubject[]
  /** Concentration unit, as in the axis title and the readout. */
  unit?: string
  timeUnit?: string
  /** Unit of a subject's `dose`, shown beside it. */
  doseUnit?: string
  scale?: "linear" | "log"
  color?: Color
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: PkFocus) => void
}

export function nca(points: [number, number][]): Nca {
  const p = [...points].filter((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])).sort((a, b) => a[0] - b[0])
  let ci = 0
  p.forEach((q, i) => {
    if (q[1] > p[ci][1]) ci = i
  })
  let li = -1
  p.forEach((q, i) => {
    if (q[1] > 0) li = i
  })
  if (li < 0) return { cmax: 0, tmax: 0, tlast: 0, clast: 0, auclast: 0, lambdaZ: null, halfLife: null, aucInf: null, extrapolated: null, r2: null, terminal: null }
  let auc = 0
  for (let i = 1; i <= li; i++) {
    const [t1, c1] = p[i - 1]
    const [t2, c2] = p[i]
    const dt = t2 - t1
    auc += c2 < c1 && c1 > 0 && c2 > 0 ? ((c1 - c2) * dt) / Math.log(c1 / c2) : ((c1 + c2) / 2) * dt
  }
  // terminal phase: the last k points after Cmax, k from 3 up, best adjusted R²
  const tail = p.slice(ci + 1, li + 1).filter((q) => q[1] > 0)
  let best: { k: number; adj: number; slope: number; intercept: number; r2: number } | null = null
  for (let k = 3; k <= tail.length; k++) {
    const s = tail.slice(tail.length - k)
    const xs = s.map((q) => q[0])
    const ys = s.map((q) => Math.log(q[1]))
    const mx = xs.reduce((a, b) => a + b, 0) / k
    const my = ys.reduce((a, b) => a + b, 0) / k
    let sxx = 0
    let sxy = 0
    let syy = 0
    for (let i = 0; i < k; i++) {
      sxx += (xs[i] - mx) ** 2
      sxy += (xs[i] - mx) * (ys[i] - my)
      syy += (ys[i] - my) ** 2
    }
    if (sxx === 0 || syy === 0) continue
    const slope = sxy / sxx
    const r2 = (sxy * sxy) / (sxx * syy)
    const adj = k > 2 ? 1 - ((1 - r2) * (k - 1)) / (k - 2) : r2
    if (slope < 0 && (!best || adj > best.adj - 1e-4)) best = { k, adj, slope, intercept: my - slope * mx, r2 }
  }
  const lz = best ? -best.slope : null
  const clast = p[li][1]
  const aucInf = lz ? auc + clast / lz : null
  return {
    cmax: p[ci][1],
    tmax: p[ci][0],
    tlast: p[li][0],
    clast,
    auclast: auc,
    lambdaZ: lz,
    halfLife: lz ? Math.LN2 / lz : null,
    aucInf,
    extrapolated: aucInf ? (aucInf - auc) / aucInf : null,
    r2: best ? best.r2 : null,
    terminal: best ? { from: tail[tail.length - best.k][0], to: p[li][0], intercept: best.intercept, slope: best.slope, n: best.k } : null,
  }
}

const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toPrecision(2))
const niceStep = (range: number, n: number) => {
  const raw = range / n
  const m = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 5, 10].find((k) => k * m >= raw) ?? 10) * m
}

function PkPlot({ subjects, unit = "mg/L", timeUnit = "h", doseUnit = "", scale: scaleProp, color = "blue", height = 300, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: PkPlotProps) {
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

  const [scaleState, setScale] = React.useState<"linear" | "log">("linear")
  const scale = scaleProp ?? scaleState
  const hue = `var(--${color})`
  const accent = "var(--orange)"
  const analyses = React.useMemo(() => subjects.map((s) => nca(s.points)), [subjects])

  const PAD = { l: 4, r: 48, t: 26, b: 52 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const tMax = Math.max(...subjects.flatMap((s) => s.points.map((q) => q[0])))
  const cMax = Math.max(...subjects.flatMap((s) => s.points.map((q) => q[1])))
  const cMinPos = Math.min(...subjects.flatMap((s) => s.points.filter((q) => q[1] > 0).map((q) => q[1])))
  const tStep = niceStep(tMax, 6)
  const tHi = Math.ceil(tMax / tStep) * tStep
  const logLo = 10 ** Math.floor(Math.log10(cMinPos))
  const logHi = 10 ** Math.ceil(Math.log10(cMax * 1.05))
  const cStep = niceStep(cMax * 1.05, 5)
  const cHi = Math.ceil((cMax * 1.05) / cStep) * cStep
  const x = (t: number) => PAD.l + (t / tHi) * iw
  const y = (c: number) =>
    scale === "log" ? PAD.t + ih - ((Math.log10(Math.max(c, logLo)) - Math.log10(logLo)) / (Math.log10(logHi) - Math.log10(logLo))) * ih : PAD.t + ih - (c / cHi) * ih
  const yTicks: number[] = []
  if (scale === "log") for (let v = logLo; v <= logHi * 1.0001; v *= 10) yTicks.push(v)
  else for (let v = 0; v <= cHi + 1e-9; v += cStep) yTicks.push(+v.toFixed(6))
  const xTicks: number[] = []
  for (let v = 0; v <= tHi + 1e-9; v += tStep) xTicks.push(v)

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ subject: subjects[active].name, index: active, nca: analyses[active] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, subjects])

  const path = (pts: [number, number][]) => {
    let d = ""
    let pen = false
    for (const [t, c] of pts) {
      if (scale === "log" && c <= 0) {
        pen = false
        continue
      }
      d += `${pen ? "L" : "M"}${x(t).toFixed(1)} ${y(c).toFixed(1)}`
      pen = true
    }
    return d
  }
  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    let best = -1
    let bd = 22
    subjects.forEach((s, i) => {
      const pts = [...s.points].sort((a, b) => a[0] - b[0]).filter((q) => scale !== "log" || q[1] > 0)
      for (let k = 1; k < pts.length; k++) {
        const x1 = x(pts[k - 1][0])
        const y1 = y(pts[k - 1][1])
        const x2 = x(pts[k][0])
        const y2 = y(pts[k][1])
        const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1
        const u = Math.max(0, Math.min(1, ((mx - x1) * (x2 - x1) + (my - y1) * (y2 - y1)) / l2))
        const d = Math.hypot(mx - (x1 + u * (x2 - x1)), my - (y1 + u * (y2 - y1)))
        if (d < bd) {
          bd = d
          best = i
        }
      }
    })
    return best < 0 ? null : best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(subjects.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const a = active != null ? analyses[active] : null
  const half = analyses.map((q) => q.halfLife).filter((v): v is number => v != null).sort((p, q) => p - q)
  const medianHalf = half.length ? (half.length % 2 ? half[(half.length - 1) / 2] : (half[half.length / 2 - 1] + half[half.length / 2]) / 2) : null
  const label = ariaLabel ?? `Concentration against time for ${subjects.length} subjects${medianHalf ? `, median half-life ${fmt(medianHalf)} ${timeUnit}` : ""}`

  return (
    <div data-slot="pk-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemin": 0,
              "aria-valuemax": subjects.length - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": a ? `Subject ${subjects[active!].name}: Cmax ${fmt(a.cmax)} ${unit} at ${fmt(a.tmax)} ${timeUnit}${a.halfLife ? `, half-life ${fmt(a.halfLife)} ${timeUnit}` : ""}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h)
                if (h != null) setCursor(h)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
              {`Concentration (${unit})`}
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {v >= 1 ? v.toLocaleString("en-US") : v}
              </text>
            ))}
            {a && active != null && (
              <path
                d={`${path(subjects[active].points.filter((q) => q[0] <= a.tlast))}L${x(a.tlast).toFixed(1)} ${y(0).toFixed(1)}L${x(subjects[active].points[0][0]).toFixed(1)} ${y(0).toFixed(1)}Z`}
                fill={`color-mix(in oklab, ${hue} 16%, transparent)`}
              />
            )}
            {subjects.map((s, i) => (
              <path key={s.name} d={path([...s.points].sort((p, q) => p[0] - q[0]))} fill="none" stroke={hue} strokeWidth={i === active ? 0 : 1.5} strokeLinejoin="round" opacity={active == null ? 0.55 : 0.18} />
            ))}
            {a && active != null && (
              <g>
                <path d={path([...subjects[active].points].sort((p, q) => p[0] - q[0]))} fill="none" stroke={hue} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
                {subjects[active].points.filter((q) => scale !== "log" || q[1] > 0).map(([t, c]) => (
                  <circle key={t} cx={x(t)} cy={y(c)} r={3.5} fill={hue} stroke="var(--background)" strokeWidth={1.5} />
                ))}
                {a.terminal && (
                  <line x1={x(a.terminal.from)} x2={x(a.terminal.to)} y1={y(Math.exp(a.terminal.intercept + a.terminal.slope * a.terminal.from))} y2={y(Math.exp(a.terminal.intercept + a.terminal.slope * a.terminal.to))} stroke={accent} strokeWidth={2.5} strokeDasharray="6 5" strokeLinecap="round" />
                )}
                <line x1={x(a.tmax)} x2={x(a.tmax)} y1={y(a.cmax)} y2={y(scale === "log" ? logLo : 0)} stroke={hue} strokeDasharray="2 4" />
                <circle cx={x(a.tmax)} cy={y(a.cmax)} r={8} fill="none" stroke={hue} strokeWidth={2} />
              </g>
            )}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(scale === "log" ? logLo : 0)} y2={y(scale === "log" ? logLo : 0)} stroke="var(--outline)" />
            {xTicks.map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={PAD.t + ih} y2={PAD.t + ih + 5} stroke="var(--outline)" />
                <text x={x(v)} y={PAD.t + ih + 19} textAnchor={v === 0 ? "start" : "middle"} className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {v}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={PAD.t + ih + 44} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`Time after the dose (${timeUnit})`}
            </text>
            {(() => {
              const rows: [string, string][] = a
                ? [
                    ["Cmax", `${fmt(a.cmax)} ${unit} at ${fmt(a.tmax)} ${timeUnit}`],
                    ["AUClast", `${fmt(a.auclast)} ${unit}·${timeUnit}`],
                    ["Half-life", a.halfLife ? `${fmt(a.halfLife)} ${timeUnit}` : "not estimable"],
                    ["AUCinf", a.aucInf ? `${fmt(a.aucInf)} (${Math.round((a.extrapolated ?? 0) * 100)}% extrapolated)` : "not estimable"],
                  ]
                : []
              const w = 268
              const hgt = 32 + rows.length * 22
              const tx = PAD.l + iw - w - 6
              const ty = PAD.t + 6
              return a ? (
                <g>
                  <rect x={tx} y={ty} width={w} height={hgt} rx={14} fill="var(--inverse-surface)" />
                  <text x={tx + 14} y={ty + 21} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                    {`Subject ${subjects[active!].name}`}
                    {subjects[active!].dose != null ? `, dose ${subjects[active!].dose}${doseUnit ? " " + doseUnit : ""}` : ""}
                  </text>
                  {rows.map(([k, v], r) => (
                    <g key={k}>
                      <text x={tx + 14} y={ty + 44 + r * 22} className="text-[0.6875rem]" fill="var(--inverse-foreground)" opacity={0.7}>
                        {k}
                      </text>
                      <text x={tx + w - 14} y={ty + 44 + r * 22} textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                        {v}
                      </text>
                    </g>
                  ))}
                </g>
              ) : medianHalf ? (
                <g>
                  <rect x={PAD.l + iw - 190} y={PAD.t + 4} width={190} height={22} rx={11} fill={`color-mix(in oklab, ${hue} 18%, var(--background))`} />
                  <text x={PAD.l + iw - 95} y={PAD.t + 15} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {`Median half-life ${fmt(medianHalf)} ${timeUnit}`}
                  </text>
                </g>
              ) : null
            })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {!scaleProp && (
          <div role="radiogroup" aria-label="Concentration axis" className="inline-flex gap-1.5">
            {(["linear", "log"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={scale === s}
                onClick={() => setScale(s)}
                className="inline-flex h-7 items-center rounded-full px-3 text-[0.75rem] text-foreground transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring"
                style={{ background: `color-mix(in oklab, ${hue} ${scale === s ? 26 : 10}%, transparent)` }}
              >
                {s === "linear" ? "Linear" : "Log"}
              </button>
            ))}
          </div>
        )}
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
          <span className="inline-block h-0 w-4 border-t-[2.5px] border-dashed" style={{ borderColor: accent }} />
          Terminal phase
        </span>
        <span className="inline-flex h-7 items-center rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">{`${subjects.length} subjects`}</span>
      </div>
    </div>
  )
}

export { PkPlot, type PkPlotProps }
