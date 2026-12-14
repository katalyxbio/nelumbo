"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Dose-Response Plot
 *
 * Responses against dose on a log axis, with a four-parameter log-logistic
 * curve fitted to each series, the way drc and GraphPad draw them:
 *
 * - Each series in its hue: its measurements as dots (a zero dose sits at
 *   the left edge, past a break in the axis), the fitted curve as a 3px
 *   smooth line, and its ED50 marked with a dotted drop line and a pill.
 * - The fit is `fitLogLogistic` (least squares, Levenberg–Marquardt, on
 *   b, c, d and log e), the same model as drc's `LL.4`; give `fit` instead to
 *   draw a curve fitted elsewhere.
 * - Chips name each series with its ED50 and slope; pointing at one lights
 *   its series. Pointing at a dot names it; `selectable` makes the plot one
 *   keyboard stop where the arrows walk the measurements and
 *   `onActiveChange` gets the one in focus.
 *
 *   <DoseResponsePlot series={[{ name: "Glyphosate", points: [[0, 4.7], [7.5, 4.4], …] }]} xLabel="Dose (g/ha)" />
 *
 * Helpers: `fitLogLogistic`, `logLogistic`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

/** Four-parameter log-logistic: c + (d - c) / (1 + exp(b (log x - log e))). */
export type LogLogistic = { b: number; c: number; d: number; e: number }

export function logLogistic(x: number, p: LogLogistic) {
  if (x <= 0) return p.b > 0 ? p.d : p.c
  return p.c + (p.d - p.c) / (1 + Math.exp(p.b * (Math.log(x) - Math.log(p.e))))
}

/** Least-squares fit of the four-parameter log-logistic (drc's LL.4) by Levenberg–Marquardt. */
export function fitLogLogistic(points: [number, number][]): LogLogistic & { rss: number } {
  const pos = points.map((p) => p[0]).filter((x) => x > 0).sort((a, b) => a - b)
  const first = fitFrom(points, 0)
  if (pos.length < 3 || first.rss < 1e-9) return first
  // a flat or step-like curve can leave the first start on a plateau: try the others and keep a clearly better fit
  let best = first
  for (const start of [1, 2, 3]) {
    const f = fitFrom(points, start)
    if (f.rss < best.rss * 0.999) best = f
  }
  return best
}

function fitFrom(points: [number, number][], start: number): LogLogistic & { rss: number } {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const pos = xs.filter((x) => x > 0).sort((a, b) => a - b)
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  // start: falling if the response at the lowest doses is the higher one
  const first = points.filter((p) => p[0] <= (pos[0] ?? 0)).map((p) => p[1])
  const last = points.filter((p) => p[0] >= (pos[pos.length - 1] ?? 0)).map((p) => p[1])
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / (v.length || 1)
  const falling = mean(first) >= mean(last)
  const q = [0.5, 0.15, 0.85, 0.3][start] ?? 0.5
  const b0 = [1, 4, 2, 8][start] ?? 1
  let th = [(falling ? 1 : -1) * b0, lo, hi, Math.log(pos[Math.min(pos.length - 1, Math.floor(pos.length * q))] ?? 1)]
  const f = (t: number[], x: number) => logLogistic(x, { b: t[0], c: t[1], d: t[2], e: Math.exp(t[3]) })
  const rss = (t: number[]) => points.reduce((s, [x, y]) => s + (y - f(t, x)) ** 2, 0)
  let cur = rss(th)
  let lambda = 1e-3
  for (let it = 0; it < 300; it++) {
    // Jacobian by central differences
    const J = points.map(([x]) =>
      th.map((_, k) => {
        const h = 1e-6 * Math.max(1, Math.abs(th[k]))
        const a = [...th]
        const b = [...th]
        a[k] += h
        b[k] -= h
        return (f(a, x) - f(b, x)) / (2 * h)
      }),
    )
    const r = points.map(([x, y]) => y - f(th, x))
    const A = th.map((_, i) => th.map((_, j) => J.reduce((s, row) => s + row[i] * row[j], 0)))
    const g = th.map((_, i) => J.reduce((s, row, n) => s + row[i] * r[n], 0))
    let improved = false
    for (let tries = 0; tries < 20; tries++) {
      const M = A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-12 : v)))
      const step = solve(M, g)
      if (!step) break
      const next = th.map((v, i) => v + step[i])
      const n = rss(next)
      if (Number.isFinite(n) && n < cur) {
        const gain = cur - n
        th = next
        cur = n
        lambda = Math.max(1e-12, lambda / 3)
        improved = gain > 1e-14 * (1 + cur)
        break
      }
      lambda *= 4
    }
    if (!improved) break
  }
  return { b: th[0], c: th[1], d: th[2], e: Math.exp(th[3]), rss: cur }
}

function solve(A: number[][], b: number[]) {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let i = 0; i < n; i++) {
    let p = i
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k
    if (Math.abs(M[p][i]) < 1e-300) return null
    ;[M[i], M[p]] = [M[p], M[i]]
    for (let k = i + 1; k < n; k++) {
      const m = M[k][i] / M[i][i]
      for (let j = i; j <= n; j++) M[k][j] -= m * M[i][j]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n]
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]
    x[i] = s / M[i][i]
  }
  return x
}

export type DoseSeries = { name: string; points: [number, number][]; color?: Color; fit?: LogLogistic }
export type DoseFocus = { series: string; dose: number; response: number; fitted: number; ed50: number } | null

type DoseResponsePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: DoseSeries[]
  xLabel?: string
  yLabel?: string
  /** Mark each curve's ED50. Default true. */
  ed50?: boolean
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: DoseFocus) => void
}

const HUES: Color[] = ["blue", "orange", "green", "purple", "red", "cyan"]
const PAD = { l: 8, r: 48, t: 30, b: 40 }
const fmt = (v: number) => (v >= 1000 ? `${+(v / 1000).toPrecision(3)}k` : v >= 1 ? `${+v.toPrecision(3)}` : `${+v.toPrecision(2)}`)

function DoseResponsePlot({
  series,
  xLabel = "Dose",
  yLabel = "Response",
  ed50 = true,
  height = 360,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: DoseResponsePlotProps) {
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

  const fits = React.useMemo(() => series.map((s) => s.fit ?? fitLogLogistic(s.points)), [series])
  const colorOf = (k: number) => `var(--${series[k].color ?? HUES[k % HUES.length]})`
  const all = series.flatMap((s) => s.points)
  const pos = all.map((p) => p[0]).filter((x) => x > 0)
  const hasZero = all.some((p) => p[0] <= 0)
  const lx0 = Math.floor(Math.log10(Math.min(...pos)))
  const lx1 = Math.ceil(Math.log10(Math.max(...pos)))
  const ys = all.map((p) => p[1])
  const yMax = React.useMemo(() => {
    const m = Math.max(...ys)
    const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => m / s <= 6) ?? 500
    return Math.ceil(m / step) * step
  }, [ys])
  const yMin = Math.min(0, ...ys)
  const zeroGap = hasZero ? 46 : 0
  const iw = Math.max(1, width - PAD.l - PAD.r - zeroGap)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (x: number) => (x <= 0 ? PAD.l + 10 : PAD.l + zeroGap + ((Math.log10(x) - lx0) / (lx1 - lx0 || 1)) * iw)
  const sy = (y: number) => PAD.t + ih - ((y - yMin) / (yMax - yMin || 1)) * ih

  type Id = [number, number]
  const flat = React.useMemo(() => series.flatMap((s, k) => s.points.map((_, i) => [k, i] as Id).sort((a, b) => s.points[a[1]][0] - s.points[b[1]][0])), [series])
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverSeries, setHoverSeries] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (flat[cursor] ?? null) : selected)
  const lit = hoverSeries ?? active?.[0] ?? null
  const focusOf = (a: Id | null): DoseFocus => {
    if (!a) return null
    const [k, i] = a
    const [x, y] = series[k].points[i]
    return { series: series[k].name, dose: x, response: y, fitted: logLogistic(x, fits[k]), ed50: fits[k].e }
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
    let bd = 14 * 14
    series.forEach((s, k) =>
      s.points.forEach(([x, y], i) => {
        const d = (sx(x) - mx) ** 2 + (sy(y) - my) ** 2
        if (d < bd) {
          bd = d
          best = [k, i]
        }
      }),
    )
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(flat.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = flat.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(flat[next])
  }

  const curve = (k: number) => {
    const n = 120
    let d = ""
    for (let i = 0; i <= n; i++) {
      const lx = lx0 + ((lx1 - lx0) * i) / n
      const y = logLogistic(10 ** lx, fits[k])
      d += `${i ? "L" : "M"}${sx(10 ** lx).toFixed(1)} ${sy(Math.max(yMin, Math.min(yMax, y))).toFixed(1)}`
    }
    return d
  }
  const xTicks: number[] = []
  for (let e = lx0; e <= lx1; e++) xTicks.push(10 ** e)
  const yStep = (yMax - yMin) / 5
  const yTicks = Array.from({ length: 6 }, (_, i) => yMin + yStep * i)
  const f = focusOf(selected ?? (focused ? (flat[cursor] ?? null) : null))
  const aria = ariaLabel ?? `Dose-response of ${series.length} series: ${series.map((s, k) => `${s.name} ED50 ${fmt(fits[k].e)}`).join(", ")}`

  return (
    <div data-slot="dose-response-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              role: "slider",
              tabIndex: 0,
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": flat.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${f.series}: dose ${fmt(f.dose)}, response ${f.response}` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a)
                  setCursor(
                    Math.max(
                      0,
                      flat.findIndex((q) => q[0] === a[0] && q[1] === a[1]),
                    ),
                  )
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {+t.toPrecision(3)}
              </text>
            ))}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(yMin)} y2={sy(yMin)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {hasZero && (
              <g>
                <text x={PAD.l + 10} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  0
                </text>
                {/* the break between zero and the log axis */}
                <path d={`M${PAD.l + 22} ${sy(yMin) + 5}l5 -10M${PAD.l + 28} ${sy(yMin) + 5}l5 -10`} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
              </g>
            )}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(yMin) + 6} y2={sy(yMin) + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {fmt(t)}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xLabel}
            </text>
            {series.map((s, k) => {
              const on = lit == null || lit === k
              const p = fits[k]
              const ey = sy(logLogistic(p.e, p))
              const ex = sx(p.e)
              const label = `ED50 ${fmt(p.e)}`
              const w = label.length * 6.4 + 16
              return (
                <g key={s.name} opacity={on ? 1 : 0.3}>
                  {ed50 && p.e > 10 ** lx0 && p.e < 10 ** lx1 && (
                    <g>
                      <line x1={ex} x2={ex} y1={ey} y2={sy(yMin)} stroke={colorOf(k)} strokeWidth={2} strokeDasharray="0 5" strokeLinecap="round" />
                      <rect x={ex + 8} y={ey - 10} width={w} height={20} rx={10} fill={`color-mix(in oklab, ${colorOf(k)} 18%, var(--background))`} />
                      <text x={ex + 8 + w / 2} y={ey} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                        {label}
                      </text>
                    </g>
                  )}
                  <path d={curve(k)} fill="none" stroke={colorOf(k)} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  {s.points.map(([x, y], i) => (
                    <circle
                      key={i}
                      cx={sx(x)}
                      cy={sy(y)}
                      r={active && active[0] === k && active[1] === i ? 6 : 4}
                      fill={colorOf(k)}
                      stroke={active && active[0] === k && active[1] === i ? "var(--background)" : "none"}
                      strokeWidth={2}
                    />
                  ))}
                </g>
              )
            })}
            {active &&
              (() => {
                const fo = focusOf(active)!
                const x = sx(fo.dose)
                const y = sy(fo.response)
                const text = `${fo.series}  ${fmt(fo.dose)} → ${+fo.response.toPrecision(3)}`
                const w = text.length * 6.5 + 18
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={10} fill="none" stroke="var(--foreground)" strokeWidth={2} />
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
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Series">
          {series.map((s, k) => (
            <span
              key={s.name}
              role="listitem"
              onPointerEnter={() => setHoverSeries(k)}
              onPointerLeave={() => setHoverSeries(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                lit === k ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
              {s.name}
              <span className="tabular-nums text-muted-foreground">
                ED50 {fmt(fits[k].e)}, slope {fits[k].b.toFixed(2)}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { DoseResponsePlot, type DoseResponsePlotProps }
