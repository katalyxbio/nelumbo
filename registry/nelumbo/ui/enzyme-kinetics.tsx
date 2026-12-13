"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Enzyme Kinetics
 *
 * Initial velocity against substrate with a Michaelis–Menten curve through
 * each series, or the same data as a Lineweaver–Burk double reciprocal:
 *
 * - Each series in its hue: measurements as dots, the fitted hyperbola as a
 *   3px line, Vmax as a dotted ceiling with a pill, and Km as a drop line
 *   from half of Vmax.
 * - The fit is `fitMichaelisMenten`: least squares on the velocities
 *   themselves (Levenberg–Marquardt on Vmax and Km, started from the
 *   double-reciprocal line), the way R's nls does it. The Lineweaver–Burk
 *   view draws that same fit as a straight line, not a regression of the
 *   reciprocals, which would weigh the lowest concentrations most.
 * - The view is switched by the pills above the plot (or `view` and
 *   `onViewChange`). Chips name each series with its Vmax and Km; pointing
 *   at one lights it. `selectable` makes the plot one keyboard stop where
 *   the arrows walk the measurements; `onActiveChange` gets the one in focus.
 *
 *   <EnzymeKinetics series={[{ name: "Treated", points: [[0.02, 76], [0.06, 97], …] }]} />
 *
 * Helpers: `fitMichaelisMenten`, `michaelisMenten`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type MichaelisMenten = { vmax: number; km: number }
export type KineticsView = "michaelis-menten" | "lineweaver-burk"
export type KineticsSeries = { name: string; points: [number, number][]; color?: Color; fit?: MichaelisMenten }
export type KineticsFocus = { series: string; substrate: number; velocity: number; fitted: number } | null

export function michaelisMenten(s: number, p: MichaelisMenten) {
  return (p.vmax * s) / (p.km + s)
}

/** Nonlinear least squares of v = Vmax S / (Km + S), started from the Lineweaver–Burk line. */
export function fitMichaelisMenten(points: [number, number][]): MichaelisMenten & { rss: number } {
  const pos = points.filter(([s, v]) => s > 0 && v > 0)
  // 1/v = (Km/Vmax)(1/S) + 1/Vmax
  const xs = pos.map((p) => 1 / p[0])
  const ys = pos.map((p) => 1 / p[1])
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / (xs.reduce((a, x) => a + (x - mx) ** 2, 0) || 1)
  const icpt = my - slope * mx
  const vmax0 = icpt > 0 ? 1 / icpt : Math.max(...points.map((p) => p[1])) * 1.2
  const km0 = icpt > 0 && slope > 0 ? slope / icpt : points[Math.floor(points.length / 2)][0]
  let th = [vmax0, km0]
  const f = (t: number[], s: number) => (t[0] * s) / (t[1] + s)
  const rss = (t: number[]) => points.reduce((a, [s, v]) => a + (v - f(t, s)) ** 2, 0)
  let cur = rss(th)
  let lambda = 1e-3
  for (let it = 0; it < 200; it++) {
    // analytic Jacobian of the model
    const J = points.map(([s]) => [s / (th[1] + s), (-th[0] * s) / (th[1] + s) ** 2])
    const r = points.map(([s, v]) => v - f(th, s))
    const A = [0, 1].map((i) => [0, 1].map((j) => J.reduce((a, row) => a + row[i] * row[j], 0)))
    const g = [0, 1].map((i) => J.reduce((a, row, n) => a + row[i] * r[n], 0))
    let improved = false
    for (let tries = 0; tries < 20; tries++) {
      const a = A[0][0] * (1 + lambda) + 1e-12
      const d = A[1][1] * (1 + lambda) + 1e-12
      const b = A[0][1]
      const det = a * d - b * b
      if (!det) break
      const next = [th[0] + (d * g[0] - b * g[1]) / det, th[1] + (a * g[1] - b * g[0]) / det]
      const n = rss(next)
      if (Number.isFinite(n) && n < cur && next[1] > 0) {
        improved = cur - n > 1e-14 * (1 + cur)
        th = next
        cur = n
        lambda = Math.max(1e-12, lambda / 3)
        break
      }
      lambda *= 4
    }
    if (!improved) break
  }
  return { vmax: th[0], km: th[1], rss: cur }
}

type EnzymeKineticsProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: KineticsSeries[]
  substrateLabel?: string
  velocityLabel?: string
  /** Controlled view; leave unset to let the pills switch it. */
  view?: KineticsView
  defaultView?: KineticsView
  onViewChange?: (view: KineticsView) => void
  /** Show the view pills. Default true. */
  switcher?: boolean
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: KineticsFocus) => void
}

const HUES: Color[] = ["blue", "orange", "green", "purple", "red", "cyan"]
const PAD = { l: 8, r: 52, t: 30, b: 40 }
const fmt = (v: number) => {
  const a = Math.abs(v)
  if (a === 0) return "0"
  if (a >= 1000) return `${+(v / 1000).toPrecision(3)}k`
  return `${+v.toPrecision(3)}`
}

function niceStep(span: number, n: number) {
  const raw = span / n
  const p = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= raw) ?? 10) * p
}

function EnzymeKinetics({
  series,
  substrateLabel = "Substrate",
  velocityLabel = "Velocity",
  view: viewProp,
  defaultView = "michaelis-menten",
  onViewChange,
  switcher = true,
  height = 360,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: EnzymeKineticsProps) {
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
  const [ownView, setOwnView] = React.useState<KineticsView>(defaultView)
  const view = viewProp ?? ownView
  const setView = (v: KineticsView) => {
    setOwnView(v)
    onViewChange?.(v)
  }
  const lb = view === "lineweaver-burk"

  const fits = React.useMemo(() => series.map((s) => s.fit ?? fitMichaelisMenten(s.points)), [series])
  const colorOf = (k: number) => `var(--${series[k].color ?? HUES[k % HUES.length]})`
  const all = series.flatMap((s) => s.points)

  // the plotted coordinates of a measurement in this view
  const pos = (s: number, v: number): [number, number] => (lb ? [1 / s, 1 / v] : [s, v])
  const pts = all.filter(([s, v]) => !lb || (s > 0 && v > 0)).map(([s, v]) => pos(s, v))
  // Lineweaver–Burk reaches left to −1/Km so the x-intercepts show
  const xLo = lb ? Math.min(0, ...fits.map((p) => -1 / p.km)) : 0
  const xHi0 = Math.max(...pts.map((p) => p[0]))
  const yHi0 = Math.max(...pts.map((p) => p[1]), ...(lb ? [] : fits.map((p) => p.vmax)))
  const xStep = niceStep(xHi0 - xLo, 6)
  const yStep = niceStep(yHi0, 5)
  const xMin = Math.floor(xLo / xStep) * xStep
  const xMax = Math.ceil((xHi0 * 1.02) / xStep) * xStep
  const yMax = Math.ceil((yHi0 * 1.04) / yStep) * yStep
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (x: number) => PAD.l + ((x - xMin) / (xMax - xMin || 1)) * iw
  const sy = (y: number) => PAD.t + ih - (y / (yMax || 1)) * ih

  type Id = [number, number]
  const flat = React.useMemo(() => series.flatMap((s, k) => s.points.map((_, i) => [k, i] as Id)).sort((a, b) => series[a[0]].points[a[1]][0] - series[b[0]].points[b[1]][0]), [series])
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverSeries, setHoverSeries] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (flat[cursor] ?? null) : selected)
  const lit = hoverSeries ?? active?.[0] ?? null
  const focusOf = (a: Id | null): KineticsFocus => {
    if (!a) return null
    const [k, i] = a
    const [s, v] = series[k].points[i]
    return { series: series[k].name, substrate: s, velocity: v, fitted: michaelisMenten(s, fits[k]) }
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
        if (lb && (x <= 0 || y <= 0)) return
        const [px, py] = pos(x, y)
        const d = (sx(px) - mx) ** 2 + (sy(py) - my) ** 2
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
    const p = fits[k]
    if (lb) {
      // 1/v = (Km/Vmax)(1/S) + 1/Vmax, from the x-intercept −1/Km to the right edge
      const a = Math.max(xMin, -1 / p.km)
      const y = (x: number) => (p.km / p.vmax) * x + 1 / p.vmax
      return `M${sx(a).toFixed(1)} ${sy(Math.max(0, y(a))).toFixed(1)}L${sx(xMax).toFixed(1)} ${sy(Math.min(yMax, y(xMax))).toFixed(1)}`
    }
    const n = 160
    let d = ""
    for (let i = 0; i <= n; i++) {
      const s = xMin + ((xMax - xMin) * i) / n
      d += `${i ? "L" : "M"}${sx(s).toFixed(1)} ${sy(michaelisMenten(s, p)).toFixed(1)}`
    }
    return d
  }
  const xTicks: number[] = []
  for (let x = xMin; x <= xMax + 1e-9; x += xStep) xTicks.push(+x.toPrecision(6))
  const yTicks: number[] = []
  for (let y = 0; y <= yMax + 1e-9; y += yStep) yTicks.push(+y.toPrecision(6))
  const f = focusOf(selected ?? (focused ? (flat[cursor] ?? null) : null))
  const aria =
    ariaLabel ??
    `${lb ? "Lineweaver–Burk plot" : "Michaelis–Menten plot"} of ${series.length} series: ${series.map((s, k) => `${s.name} Vmax ${fmt(fits[k].vmax)}, Km ${fmt(fits[k].km)}`).join("; ")}`
  const xCaption = lb ? `1 / ${substrateLabel}` : substrateLabel
  const yCaption = lb ? `1 / ${velocityLabel}` : velocityLabel

  return (
    <div data-slot="enzyme-kinetics" className={cn("grid w-full gap-4", className)} {...props}>
      {switcher && (
        <div className="flex gap-1.5" role="radiogroup" aria-label="View">
          {(
            [
              ["michaelis-menten", "Michaelis–Menten"],
              ["lineweaver-burk", "Lineweaver–Burk"],
            ] as const
          ).map(([v, label]) => (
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
              role: "slider",
              tabIndex: 0,
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": flat.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${f.series}: ${substrateLabel} ${f.substrate}, ${velocityLabel} ${f.velocity}` : aria,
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
              {yCaption}
            </text>
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {fmt(t)}
              </text>
            ))}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {lb && xMin < 0 && <line x1={sx(0)} x2={sx(0)} y1={PAD.t} y2={sy(0)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(0) + 6} y2={sy(0) + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {fmt(t)}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xCaption}
            </text>
            {series.map((s, k) => {
              const on = lit == null || lit === k
              const p = fits[k]
              const vLabel = `Vmax ${fmt(p.vmax)}`
              const kLabel = `Km ${fmt(p.km)}`
              const vw = vLabel.length * 6.4 + 16
              const kw = kLabel.length * 6.4 + 16
              // stack the Vmax pills so two ceilings close together do not overlap
              const pillX = PAD.l + 8
              return (
                <g key={s.name} opacity={on ? 1 : 0.3}>
                  {!lb && (
                    <g>
                      <line x1={PAD.l} x2={width - PAD.r} y1={sy(p.vmax)} y2={sy(p.vmax)} stroke={colorOf(k)} strokeWidth={2} strokeDasharray="0 5" strokeLinecap="round" />
                      <rect x={pillX} y={sy(p.vmax) - 10} width={vw} height={20} rx={10} fill={`color-mix(in oklab, ${colorOf(k)} 18%, var(--background))`} />
                      <text x={pillX + vw / 2} y={sy(p.vmax)} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                        {vLabel}
                      </text>
                      <line x1={sx(p.km)} x2={sx(p.km)} y1={sy(p.vmax / 2)} y2={sy(0)} stroke={colorOf(k)} strokeWidth={2} strokeDasharray="0 5" strokeLinecap="round" />
                      <rect x={sx(p.km) + 8} y={sy(0) - 32 - k * 26} width={kw} height={20} rx={10} fill={`color-mix(in oklab, ${colorOf(k)} 18%, var(--background))`} />
                      <text x={sx(p.km) + 8 + kw / 2} y={sy(0) - 22 - k * 26} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                        {kLabel}
                      </text>
                    </g>
                  )}
                  <path d={curve(k)} fill="none" stroke={colorOf(k)} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  {lb && <circle cx={sx(-1 / p.km)} cy={sy(0)} r={4} fill="var(--background)" stroke={colorOf(k)} strokeWidth={2} />}
                  {s.points.map(([x, y], i) => {
                    if (lb && (x <= 0 || y <= 0)) return null
                    const [px, py] = pos(x, y)
                    const on2 = active && active[0] === k && active[1] === i
                    return <circle key={i} cx={sx(px)} cy={sy(py)} r={on2 ? 6 : 4} fill={colorOf(k)} stroke={on2 ? "var(--background)" : "none"} strokeWidth={2} />
                  })}
                </g>
              )
            })}
            {active &&
              (() => {
                const fo = focusOf(active)!
                const [px, py] = pos(fo.substrate, fo.velocity)
                const x = sx(px)
                const y = sy(py)
                const text = `${fo.series}  ${fmt(fo.substrate)} → ${fmt(fo.velocity)}`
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
                Vmax {fmt(fits[k].vmax)}, Km {fmt(fits[k].km)}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { EnzymeKinetics, type EnzymeKineticsProps }
