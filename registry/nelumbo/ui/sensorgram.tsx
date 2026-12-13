"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Sensorgram
 *
 * SPR or BLI binding curves, one per analyte concentration, with a global
 * 1:1 Langmuir fit, the way Biacore and Octet software draw a kinetics run:
 *
 * - The association phase sits on a pale band; each cycle is a 2.5px line
 *   ramped from the hue's container (lowest concentration) to the hue
 *   (highest), and the fit is a thin line over it in the foreground colour.
 * - The fit is `fitLangmuir` (least squares, Levenberg–Marquardt on log ka,
 *   log kd and log Rmax, shared by every cycle): association
 *   R = Req (1 − e^−(ka C + kd) t), dissociation R = R(t₁) e^−kd (t − t₁).
 *   Give `fit` to draw one made elsewhere.
 * - Chips give ka, kd and KD = kd / ka, and one per concentration; pointing
 *   at one lights its cycle. Pointing at the plot names the nearest cycle
 *   and its response there. `selectable` makes the plot one keyboard stop:
 *   ↑ ↓ pick a cycle, ← → walk along it, and `onActiveChange` gets it.
 *
 *   <Sensorgram cycles={[{ concentration: 100, points: [[0, 1.5], [4.6, 15.3], …] }]} association={[0, 303]} />
 *
 * Helpers: `fitLangmuir`, `langmuir`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SensorgramCycle = { concentration: number; points: [number, number][] }
/** ka in 1/(M·s), kd in 1/s, rmax in the response's unit. */
export type LangmuirFit = { ka: number; kd: number; rmax: number }
export type SensorgramFocus = { concentration: number; time: number; response: number; fitted: number } | null

const MOLAR: Record<string, number> = { pM: 1e-12, nM: 1e-9, "µM": 1e-6, uM: 1e-6, mM: 1e-3, M: 1 }

/** The 1:1 model's response at time t for analyte at molar concentration c, injected over [t0, t1]. */
export function langmuir(t: number, c: number, [t0, t1]: [number, number], p: LangmuirFit) {
  if (t <= t0) return 0
  const kobs = p.ka * c + p.kd
  const req = (p.rmax * p.ka * c) / kobs
  const on = (u: number) => req * (1 - Math.exp(-kobs * u))
  if (t <= t1) return on(t - t0)
  return on(t1 - t0) * Math.exp(-p.kd * (t - t1))
}

/** Global 1:1 fit of every cycle at once. Concentrations are scaled to molar by `unit`. */
export function fitLangmuir(cycles: SensorgramCycle[], association: [number, number], unit = "nM"): LangmuirFit & { rms: number } {
  const scale = MOLAR[unit] ?? 1e-9
  const ys = cycles.flatMap((c) => c.points.map((p) => p[1]))
  const top = Math.max(...ys)
  const span = association[1] - association[0]
  const cs = cycles.map((c) => c.concentration * scale)
  const mid = cs[Math.floor(cs.length / 2)] || 1e-7
  const f = (th: number[], t: number, c: number) => langmuir(t, c, association, { ka: Math.exp(th[0]), kd: Math.exp(th[1]), rmax: Math.exp(th[2]) })
  const r = (th: number[]) => cycles.flatMap((cy, k) => cy.points.map(([t, y]) => y - f(th, t, cs[k])))
  // start: kd from a few half-lives across the injection, ka putting KD at the middle concentration
  const kd0 = 3 / span
  let best = [Math.log(kd0 / mid), Math.log(kd0), Math.log(top * 1.5)]
  let bestCost = Infinity
  for (const m of [0.1, 1, 10]) {
    const th = lm(r, [Math.log(kd0 / (mid * m)), Math.log(kd0), Math.log(top * 1.5)])
    const cost = r(th).reduce((s, v) => s + v * v, 0)
    if (cost < bestCost) {
      bestCost = cost
      best = th
    }
  }
  const n = cycles.reduce((s, c) => s + c.points.length, 0)
  return { ka: Math.exp(best[0]), kd: Math.exp(best[1]), rmax: Math.exp(best[2]), rms: Math.sqrt(bestCost / Math.max(1, n)) }
}

/** Levenberg–Marquardt on residuals r(θ), Jacobian by central differences. */
function lm(r: (th: number[]) => number[], start: number[]) {
  let th = [...start]
  let res = r(th)
  let cur = res.reduce((s, v) => s + v * v, 0)
  let lambda = 1e-3
  for (let it = 0; it < 200; it++) {
    const J = th.map((_, k) => {
      const h = 1e-5 * Math.max(1, Math.abs(th[k]))
      const a = [...th]
      const b = [...th]
      a[k] += h
      b[k] -= h
      const ra = r(a)
      const rb = r(b)
      return ra.map((v, i) => -(v - rb[i]) / (2 * h))
    })
    const A = th.map((_, i) => th.map((_, j) => J[i].reduce((s, v, n) => s + v * J[j][n], 0)))
    const g = th.map((_, i) => J[i].reduce((s, v, n) => s + v * res[n], 0))
    let improved = false
    for (let tries = 0; tries < 20; tries++) {
      const M = A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-12 : v)))
      const step = solve(M, g)
      if (!step) break
      const next = th.map((v, i) => v + step[i])
      const nr = r(next)
      const n = nr.reduce((s, v) => s + v * v, 0)
      if (Number.isFinite(n) && n < cur) {
        improved = cur - n > 1e-12 * (1 + cur)
        th = next
        res = nr
        cur = n
        lambda = Math.max(1e-12, lambda / 3)
        break
      }
      lambda *= 4
    }
    if (!improved) break
  }
  return th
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

type SensorgramProps = Omit<React.ComponentProps<"div">, "children"> & {
  cycles: SensorgramCycle[]
  /** When the analyte is injected and when buffer returns, in the points' time unit (s). */
  association: [number, number]
  /** The concentrations' unit. Default "nM". */
  unit?: string
  /** The response's unit. Default "RU". */
  responseUnit?: string
  color?: Color
  fit?: LangmuirFit
  /** Draw the fitted curves. Default true. */
  fitted?: boolean
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SensorgramFocus) => void
}

const PAD = { l: 8, r: 52, t: 48, b: 40 }
const sci = (v: number) => {
  const e = Math.floor(Math.log10(Math.abs(v)))
  const m = v / 10 ** e
  return e >= -2 && e <= 3 ? `${+v.toPrecision(3)}` : `${m.toFixed(2)}e${e}`
}
const conc = (v: number, unit: string) => `${+v.toPrecision(3)} ${unit}`
/** KD in the most readable unit. */
const molar = (m: number) => {
  for (const [u, s] of [
    ["pM", 1e-12],
    ["nM", 1e-9],
    ["µM", 1e-6],
    ["mM", 1e-3],
  ] as const)
    if (m < s * 1000) return `${+(m / s).toPrecision(3)} ${u}`
  return `${+m.toPrecision(3)} M`
}

function niceStep(span: number, n: number) {
  const raw = span / n
  const p = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= raw) ?? 10) * p
}

function Sensorgram({
  cycles,
  association,
  unit = "nM",
  responseUnit = "RU",
  color = "blue",
  fit: given,
  fitted = true,
  height = 360,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SensorgramProps) {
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

  const order = React.useMemo(() => cycles.map((_, k) => k).sort((a, b) => cycles[a].concentration - cycles[b].concentration), [cycles])
  const fit = React.useMemo(() => given ?? fitLangmuir(cycles, association, unit), [given, cycles, association, unit])
  const scale = MOLAR[unit] ?? 1e-9
  const rank = (k: number) => order.indexOf(k) / Math.max(1, cycles.length - 1)
  const colorOf = (k: number) => `color-mix(in oklab, var(--${color}) ${Math.round(35 + 65 * rank(k))}%, var(--${color}-container))`

  const all = cycles.flatMap((c) => c.points)
  const t0 = Math.min(...all.map((p) => p[0]))
  const t1 = Math.max(...all.map((p) => p[0]))
  const yHi0 = Math.max(...all.map((p) => p[1]))
  // dips below zero smaller than a few percent are noise: keep zero as the floor and let them graze it
  const yLo0 = Math.min(...all.map((p) => p[1]))
  const yLo = yLo0 < -0.06 * yHi0 ? yLo0 : 0
  const yStep = niceStep(yHi0 - yLo, 5)
  const yMin = Math.floor(yLo / yStep) * yStep
  const yMax = Math.ceil(yHi0 / yStep) * yStep
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * iw
  const sy = (y: number) => PAD.t + ih - ((y - yMin) / (yMax - yMin || 1)) * ih

  type Id = [number, number] // cycle, point
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverCycle, setHoverCycle] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState<Id>([order[order.length - 1] ?? 0, 0])
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const lit = hoverCycle ?? active?.[0] ?? null
  const focusOf = (a: Id | null): SensorgramFocus => {
    if (!a) return null
    const c = cycles[a[0]]
    const [t, y] = c.points[a[1]]
    return { concentration: c.concentration, time: t, response: y, fitted: langmuir(t, c.concentration * scale, association, fit) }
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
    if (mx < PAD.l || mx > width - PAD.r + 4) return null
    let best: Id | null = null
    let bd = 24
    cycles.forEach((c, k) => {
      // the point nearest in time, then the vertical distance
      let lo = 0
      let hi = c.points.length - 1
      const t = t0 + ((mx - PAD.l) / iw) * (t1 - t0)
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1
        if (c.points[m][0] < t) lo = m
        else hi = m
      }
      const i = Math.abs(c.points[lo][0] - t) < Math.abs(c.points[hi][0] - t) ? lo : hi
      const d = Math.abs(sy(c.points[i][1]) - my)
      if (d < bd) {
        bd = d
        best = [k, i]
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const [k, i] = cursor
    const n = cycles[k].points.length
    const step = Math.max(1, Math.round(n / 60))
    let next: Id = cursor
    const ri = order.indexOf(k)
    const move = (to: number) => {
      const c = cycles[to]
      const t = cycles[k].points[i][0]
      let j = 0
      c.points.forEach((p, q) => {
        if (Math.abs(p[0] - t) < Math.abs(c.points[j][0] - t)) j = q
      })
      return [to, j] as Id
    }
    if (ev.key === "ArrowRight") next = [k, Math.min(n - 1, i + step)]
    else if (ev.key === "ArrowLeft") next = [k, Math.max(0, i - step)]
    else if (ev.key === "ArrowUp") next = move(order[Math.min(order.length - 1, ri + 1)])
    else if (ev.key === "ArrowDown") next = move(order[Math.max(0, ri - 1)])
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

  const path = (pts: [number, number][]) => pts.map(([t, y], i) => `${i ? "L" : "M"}${sx(t).toFixed(1)} ${sy(y).toFixed(1)}`).join("")
  const curve = (k: number) => {
    const c = cycles[k].concentration * scale
    const pts: [number, number][] = []
    const n = 240
    for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n
      pts.push([t, langmuir(t, c, association, fit)])
    }
    // the corners at injection and wash, exactly
    for (const t of association) if (t > t0 && t < t1) pts.push([t, langmuir(t, c, association, fit)])
    pts.sort((a, b) => a[0] - b[0])
    return path(pts)
  }
  const xStep = niceStep(t1 - t0, 6)
  const xTicks: number[] = []
  for (let t = Math.ceil(t0 / xStep) * xStep; t <= t1 + 1e-9; t += xStep) xTicks.push(t)
  const yTicks: number[] = []
  for (let y = yMin; y <= yMax + 1e-9; y += yStep) yTicks.push(+y.toPrecision(6))
  const KD = fit.kd / fit.ka
  const f = focusOf(selectable && focused ? cursor : selected)
  const aria =
    ariaLabel ?? `Sensorgram of ${cycles.length} concentrations, 1:1 fit ka ${sci(fit.ka)} per molar per second, kd ${sci(fit.kd)} per second, KD ${molar(KD)}`
  const bandL = sx(Math.max(t0, association[0]))
  const bandR = sx(Math.min(t1, association[1]))

  return (
    <div data-slot="sensorgram" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-roledescription": "sensorgram",
              "aria-label": aria,
              "aria-description": f ? `${conc(f.concentration, unit)} at ${f.time} s: ${f.response} ${responseUnit}` : undefined,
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
            <rect x={bandL} y={PAD.t - 6} width={Math.max(0, bandR - bandL)} height={ih + 6} rx={12} fill="var(--surface-container, var(--muted))" />
            <text x={bandL + 12} y={PAD.t - 14} className="fill-muted-foreground text-[0.6875rem] font-[620]">
              Association
            </text>
            {bandR < width - PAD.r - 80 && (
              <text x={bandR + 12} y={PAD.t - 14} className="fill-muted-foreground text-[0.6875rem] font-[620]">
                Dissociation
              </text>
            )}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Response ({responseUnit})
            </text>
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {+t.toPrecision(4)}
              </text>
            ))}
            {yMin < 0 && <line x1={PAD.l} x2={width - PAD.r} y1={sy(0)} y2={sy(0)} stroke="var(--outline-variant)" strokeWidth={1} strokeDasharray="0 4" strokeLinecap="round" />}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(yMin)} y2={sy(yMin)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(yMin) + 6} y2={sy(yMin) + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {+t.toPrecision(4)}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Time (s)
            </text>
            {order.map((k) => {
              const on = lit == null || lit === k
              return (
                <g key={k} opacity={on ? 1 : 0.25}>
                  <path d={path(cycles[k].points)} fill="none" stroke={colorOf(k)} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  {fitted && <path d={curve(k)} fill="none" stroke="var(--foreground)" strokeOpacity={0.75} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" />}
                </g>
              )
            })}
            {active &&
              (() => {
                const fo = focusOf(active)!
                const x = sx(fo.time)
                const y = sy(fo.response)
                const text = `${conc(fo.concentration, unit)}  ${+fo.time.toFixed(1)} s  ${+fo.response.toPrecision(3)} ${responseUnit}`
                const w = text.length * 6.4 + 18
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                const ly = Math.max(PAD.t, Math.min(PAD.t + ih - 11, y - 26))
                return (
                  <g>
                    <circle cx={x} cy={y} r={5} fill={colorOf(active[0])} stroke="var(--background)" strokeWidth={2} />
                    <circle cx={x} cy={y} r={10} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label="Fit and concentrations">
          <span role="listitem" className="inline-flex h-7 items-center gap-2 rounded-full bg-surface-container-high px-3 text-[0.75rem] text-foreground tabular-nums">
            <span className="font-[620]">KD {molar(KD)}</span>
            <span className="text-muted-foreground">
              ka {sci(fit.ka)} M⁻¹s⁻¹, kd {sci(fit.kd)} s⁻¹
            </span>
          </span>
          {order.map((k) => (
            <span
              key={k}
              role="listitem"
              onPointerEnter={() => setHoverCycle(k)}
              onPointerLeave={() => setHoverCycle(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground tabular-nums transition-colors",
                lit === k ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
              {conc(cycles[k].concentration, unit)}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { Sensorgram, type SensorgramProps }
