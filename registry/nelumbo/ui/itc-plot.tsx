"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo ITC Plot
 *
 * An isothermal titration calorimetry run the way Origin and NITPIC draw it:
 * the raw thermogram above, the integrated heats below against the molar
 * ratio, with a one-set-of-sites fit through them.
 *
 * - The thermogram is the differential power (µcal/s) against time, each
 *   injection's baseline drawn dotted under its peak; the integrated area
 *   of the injection in focus is filled.
 * - `integrateInjections` integrates each injection from its start to the
 *   next one's, over a straight baseline between the mean power of the last
 *   `window` seconds before each (40 by default).
 * - `fitOneSite` fits n, K and ΔH by least squares on the heats per mole of
 *   injectant with MicroCal's displacement model (each injection pushes
 *   liquid out of the cell, so concentrations dilute as the run goes). The
 *   first injection is drawn hollow and left out of the fit, as is usual.
 * - Chips give n, KD, ΔH, −TΔS and ΔG at the run's temperature. Pointing at
 *   either panel picks the nearest injection in both; `selectable` makes the
 *   plot one keyboard stop where ← → walk the injections, and
 *   `onActiveChange` gets the one in focus.
 *
 *   <ItcPlot trace={[[0, 15.23], [4, 15.23], …]} injections={[{ time: 3004, volume: 2 }, …]} cell={5} syringe={25} cellVolume={1.3862} temperature={25} />
 *
 * Helpers: `integrateInjections`, `fitOneSite`, `oneSiteHeats`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ItcInjection = { time: number; volume: number }
/** n sites per cell molecule, K in 1/M, dH in cal/mol. */
export type OneSite = { n: number; K: number; dH: number }
export type ItcRun = { cell: number; syringe: number; cellVolume: number }
export type ItcFocus = { injection: number; ratio: number; heat: number; fitted: number } | null

/** Heat of each injection in µcal: the area between the power and a straight baseline. */
export function integrateInjections(trace: [number, number][], injections: ItcInjection[], window = 40) {
  const end = trace[trace.length - 1][0] + 1e-9
  const mean = (a: number, b: number) => {
    let s = 0
    let n = 0
    for (const [t, y] of trace)
      if (t >= a && t < b) {
        s += y
        n++
      }
    return n ? s / n : NaN
  }
  return injections.map((inj, i) => {
    const a = inj.time
    const b = injections[i + 1]?.time ?? end
    const pre = mean(a - window, a)
    const post = mean(b - window, b)
    const base = (t: number) => pre + ((post - pre) * (t - a)) / (b - a)
    let q = 0
    let prev: [number, number] | null = null
    for (const [t, y] of trace) {
      if (t < a || t >= b) continue
      const d = y - base(t)
      if (prev) q += ((d + prev[1]) / 2) * (t - prev[0])
      prev = [t, d]
    }
    return { heat: q, pre, post, start: a, end: b }
  })
}

/** Cumulative ligand and macromolecule (M) after each injection, with the displaced volume (MicroCal's model). */
function totals(injections: ItcInjection[], run: ItcRun) {
  const V = run.cellVolume * 1e-3
  const M0 = run.cell * 1e-6
  const X0 = run.syringe * 1e-6
  let vi = 0
  return injections.map((inj) => {
    vi += inj.volume * 1e-6
    const r = vi / (2 * V)
    return { Mt: (M0 * (1 - r)) / (1 + r), Xt: ((X0 * vi) / V) * (1 - r), v: inj.volume * 1e-6 }
  })
}

/** The heat each injection should give (kcal per mole of injectant) under a one-set-of-sites model. */
export function oneSiteHeats(p: OneSite, injections: ItcInjection[], run: ItcRun) {
  const V = run.cellVolume * 1e-3
  const T = totals(injections, run)
  const Q = T.map(({ Mt, Xt }) => {
    const b = 1 + Xt / (p.n * Mt) + 1 / (p.n * p.K * Mt)
    const th = (b - Math.sqrt(Math.max(0, b * b - (4 * Xt) / (p.n * Mt)))) / 2
    return p.n * Mt * th * p.dH * V
  })
  return Q.map((q, i) => {
    const dq = i === 0 ? q : q + ((T[i].v / V) * (q + Q[i - 1])) / 2 - Q[i - 1]
    return dq / (T[i].v * run.syringe * 1e-6) / 1000
  })
}

/** Least squares of n, log K and ΔH on the normalised heats (kcal/mol), skipping the first `skip` injections. */
export function fitOneSite(heats: number[], injections: ItcInjection[], run: ItcRun, skip = 1): OneSite & { rss: number } {
  const used = heats.map((_, i) => i).filter((i) => i >= skip)
  const r = (th: number[]) => {
    const h = oneSiteHeats({ n: th[0], K: 10 ** th[1], dH: th[2] * 1000 }, injections, run)
    return used.map((i) => heats[i] - h[i])
  }
  const cost = (th: number[]) => r(th).reduce((s, v) => (Number.isFinite(v) ? s + v * v : Infinity), 0)
  let best = [1, 6, heats[used[0]] ?? -10]
  let bc = Infinity
  for (const n of [0.5, 1, 2])
    for (const lk of [4, 5, 6, 7, 8]) {
      const th = lm(r, [n, lk, heats[used[0]] ?? -10])
      const c = cost(th)
      if (c < bc && th[0] > 0) {
        bc = c
        best = th
      }
    }
  return { n: best[0], K: 10 ** best[1], dH: best[2] * 1000, rss: bc }
}

function lm(r: (th: number[]) => number[], start: number[]) {
  let th = [...start]
  let res = r(th)
  let cur = res.reduce((s, v) => s + v * v, 0)
  if (!Number.isFinite(cur)) return th
  let lambda = 1e-3
  for (let it = 0; it < 200; it++) {
    const J = th.map((_, k) => {
      const h = 1e-6 * Math.max(1, Math.abs(th[k]))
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
      if (Number.isFinite(n) && n < cur && next[0] > 0) {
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

type ItcPlotProps = Omit<React.ComponentProps<"div">, "children"> &
  ItcRun & {
    /** [time (s), differential power (µcal/s)] */
    trace: [number, number][]
    injections: ItcInjection[]
    /** °C, for ΔG and −TΔS. Default 25. */
    temperature?: number
    /** Seconds averaged for each baseline point. Default 40. */
    window?: number
    /** Injections left out of the fit, from the first. Default 1. */
    skip?: number
    fit?: OneSite
    color?: Color
    height?: number
    legend?: boolean
    selectable?: boolean
    onActiveChange?: (focus: ItcFocus) => void
  }

const PAD = { l: 8, r: 52, t: 30, b: 40 }
const GAP = 76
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
  const raw = span / n || 1
  const p = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= raw) ?? 10) * p
}
const ticks = (lo: number, hi: number, step: number) => {
  const out: number[] = []
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toPrecision(6))
  return out
}

function ItcPlot({
  trace,
  injections,
  cell,
  syringe,
  cellVolume,
  temperature = 25,
  window: win = 40,
  skip = 1,
  fit: given,
  color = "blue",
  height = 560,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ItcPlotProps) {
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

  const run = React.useMemo(() => ({ cell, syringe, cellVolume }), [cell, syringe, cellVolume])
  const peaks = React.useMemo(() => integrateInjections(trace, injections, win), [trace, injections, win])
  const heats = React.useMemo(() => peaks.map((p, i) => (p.heat * 1e-6) / (injections[i].volume * 1e-6 * syringe * 1e-6) / 1000), [peaks, injections, syringe])
  const fit = React.useMemo(() => given ?? fitOneSite(heats, injections, run, skip), [given, heats, injections, run, skip])
  const fitted = React.useMemo(() => oneSiteHeats(fit, injections, run), [fit, injections, run])
  const ratios = React.useMemo(() => totals(injections, run).map((t) => t.Xt / t.Mt), [injections, run])
  const hue = `var(--${color})`
  const T = temperature + 273.15
  const dG = (-1.98720425864083 * T * Math.log(fit.K)) / 1000
  const dH = fit.dH / 1000
  const mTdS = dG - dH

  // panels
  const top = Math.round((height - PAD.t - PAD.b - GAP) * 0.42)
  const bottom = height - PAD.t - PAD.b - GAP - top
  const y0a = PAD.t
  const y0b = PAD.t + top + GAP
  const iw = Math.max(1, width - PAD.l - PAD.r)

  // thermogram axes, in minutes
  const tStart = trace[0][0]
  const tMin = 0
  const tMax = (trace[trace.length - 1][0] - tStart) / 60
  const ps = trace.map((p) => p[1])
  const pLo = Math.min(...ps)
  const pHi = Math.max(...ps)
  const pPad = (pHi - pLo) * 0.06
  const pStep = niceStep(pHi - pLo + 2 * pPad, 4)
  const pMin = Math.floor((pLo - pPad) / pStep) * pStep
  const pMax = Math.ceil((pHi + pPad) / pStep) * pStep
  const tx = (t: number) => PAD.l + (((t - tStart) / 60 - tMin) / (tMax - tMin || 1)) * iw
  const py = (p: number) => y0a + top - ((p - pMin) / (pMax - pMin || 1)) * top

  // isotherm axes
  const rMax0 = Math.max(...ratios)
  const rStep = niceStep(rMax0, 6)
  const rMax = Math.ceil((rMax0 * 1.04) / rStep) * rStep
  const hs = [...heats.filter(Number.isFinite), ...fitted]
  const hLo = Math.min(0, ...hs)
  const hHi = Math.max(0, ...hs)
  const hStep = niceStep(hHi - hLo, 5)
  // pad only the side the data is on, so zero stays an edge when every heat has one sign
  const hMin = hLo < 0 ? Math.floor((hLo - (hHi - hLo) * 0.04) / hStep) * hStep : 0
  const hMax = hHi > 0 ? Math.ceil((hHi + (hHi - hLo) * 0.04) / hStep) * hStep : 0
  const rx = (r: number) => PAD.l + (r / (rMax || 1)) * iw
  const hy = (h: number) => y0b + bottom - ((h - hMin) / (hMax - hMin || 1)) * bottom

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(skip)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): ItcFocus => (i == null ? null : { injection: i + 1, ratio: ratios[i], heat: heats[i], fitted: fitted[i] })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const at = (ev: React.PointerEvent): number | null => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    if (mx < PAD.l - 6 || mx > width - PAD.r + 6) return null
    if (my < y0b - GAP / 2) {
      // the thermogram: the injection whose span holds the pointer
      for (let i = peaks.length - 1; i >= 0; i--) if (tx(peaks[i].start) <= mx) return i
      return null
    }
    let best: number | null = null
    let bd = Infinity
    ratios.forEach((r, i) => {
      const d = Math.abs(rx(r) - mx)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return bd < 24 ? best : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(injections.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = injections.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  // the trace, thinned to about two points per pixel
  const tracePath = React.useMemo(() => {
    if (!width) return ""
    const every = Math.max(1, Math.floor(trace.length / (iw * 2)))
    let d = ""
    for (let i = 0; i < trace.length; i += every) d += `${i ? "L" : "M"}${tx(trace[i][0]).toFixed(1)} ${py(trace[i][1]).toFixed(1)}`
    return d
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trace, width, height, pMin, pMax])
  const area = (i: number) => {
    const p = peaks[i]
    const base = (t: number) => p.pre + ((p.post - p.pre) * (t - p.start)) / (p.end - p.start)
    const pts = trace.filter(([t]) => t >= p.start && t < p.end)
    if (!pts.length) return ""
    let d = `M${tx(pts[0][0]).toFixed(1)} ${py(base(pts[0][0])).toFixed(1)}`
    for (const [t, y] of pts) d += `L${tx(t).toFixed(1)} ${py(y).toFixed(1)}`
    d += `L${tx(pts[pts.length - 1][0]).toFixed(1)} ${py(base(pts[pts.length - 1][0])).toFixed(1)}Z`
    return d
  }
  const fitCurve = React.useMemo(() => {
    if (!width) return ""
    // a smooth curve: the model's heat for a tiny injection at each molar ratio
    const n = 160
    const V = cellVolume * 1e-3
    let d = ""
    for (let i = 0; i <= n; i++) {
      const r = (rMax * i) / n
      // Xt / Mt = r; the heat per mole of a small added amount is dQ/dXt
      const Mt = cell * 1e-6
      const q = (x: number) => {
        const b = 1 + x / (fit.n * Mt) + 1 / (fit.n * fit.K * Mt)
        const th = (b - Math.sqrt(Math.max(0, b * b - (4 * x) / (fit.n * Mt))) ) / 2
        return fit.n * Mt * th * fit.dH * V
      }
      const x = r * Mt
      const h = Mt * 1e-3
      const dq = (q(x + h) - q(Math.max(0, x - h))) / ((x + h - Math.max(0, x - h)) * V) / 1000
      d += `${i ? "L" : "M"}${rx(r).toFixed(1)} ${hy(dq).toFixed(1)}`
    }
    return d
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit, width, height, rMax, hMin, hMax, cell, cellVolume])

  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria =
    ariaLabel ??
    `ITC titration of ${injections.length} injections. One set of sites: n ${fit.n.toFixed(2)}, KD ${molar(1 / fit.K)}, ΔH ${dH.toFixed(1)} kcal/mol, ΔG ${dG.toFixed(1)} kcal/mol`
  const label = "fill-muted-foreground text-[0.75rem] font-[520]"
  const num = "fill-muted-foreground text-[0.75rem] font-[520] tabular-nums"

  return (
    <div data-slot="itc-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": injections.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `Injection ${f.injection}: molar ratio ${f.ratio.toFixed(2)}, ${f.heat.toFixed(1)} kcal/mol` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a != null) setCursor(a)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* thermogram */}
            <text x={PAD.l} y={12} className={label}>
              Power (µcal/s)
            </text>
            {ticks(pMin, pMax, pStep).map((t) => (
              <text key={t} x={width - PAD.r + 14} y={py(t)} dy="0.35em" className={num}>
                {+t.toPrecision(4)}
              </text>
            ))}
            {ticks(tMin, tMax, niceStep(tMax - tMin, 6)).map((t) => (
              <g key={t}>
                <line x1={tx(tStart + t * 60)} x2={tx(tStart + t * 60)} y1={y0a + top + 6} y2={y0a + top + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={tx(tStart + t * 60)} y={y0a + top + 24} textAnchor="middle" className={num}>
                  {t}
                </text>
              </g>
            ))}
            <line x1={PAD.l} x2={width - PAD.r} y1={y0a + top} y2={y0a + top} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {active != null && <path d={area(active)} fill={`color-mix(in oklab, ${hue} 28%, transparent)`} />}
            {peaks.map((p, i) => (
              <line
                key={i}
                x1={tx(p.start)}
                x2={tx(p.end)}
                y1={py(p.pre)}
                y2={py(p.post)}
                stroke="var(--outline)"
                strokeWidth={1.5}
                strokeDasharray="0 4"
                strokeLinecap="round"
              />
            ))}
            <path d={tracePath} fill="none" stroke={hue} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
            <text x={width - PAD.r} y={y0a + top + 38} textAnchor="end" className={label}>
              Time (min)
            </text>

            {/* isotherm */}
            <text x={PAD.l} y={y0b - 14} className={label}>
              Heat (kcal/mol of injectant)
            </text>
            {ticks(hMin, hMax, hStep).map((t) => (
              <text key={t} x={width - PAD.r + 14} y={hy(t)} dy="0.35em" className={num}>
                {+t.toPrecision(4)}
              </text>
            ))}
            {hMin < 0 && hMax > 0 && <line x1={PAD.l} x2={width - PAD.r} y1={hy(0)} y2={hy(0)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />}
            <line x1={PAD.l} x2={width - PAD.r} y1={y0b + bottom} y2={y0b + bottom} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {ticks(0, rMax, rStep).map((t) => (
              <g key={t}>
                <line x1={rx(t)} x2={rx(t)} y1={y0b + bottom + 6} y2={y0b + bottom + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={rx(t)} y={height - 16} textAnchor="middle" className={num}>
                  {t}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className={label}>
              Molar ratio
            </text>
            {fit.n > 0 && fit.n < rMax && (
              <g>
                <line x1={rx(fit.n)} x2={rx(fit.n)} y1={y0b} y2={y0b + bottom} stroke={hue} strokeWidth={2} strokeDasharray="0 5" strokeLinecap="round" />
                <rect x={rx(fit.n) + 8} y={y0b + bottom - 30} width={62} height={20} rx={10} fill={`color-mix(in oklab, ${hue} 18%, var(--background))`} />
                <text x={rx(fit.n) + 39} y={y0b + bottom - 20} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                  n {fit.n.toFixed(2)}
                </text>
              </g>
            )}
            <path d={fitCurve} fill="none" stroke={hue} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
            {heats.map((h, i) =>
              Number.isFinite(h) ? (
                <circle
                  key={i}
                  cx={rx(ratios[i])}
                  cy={hy(h)}
                  r={active === i ? 6 : 4.5}
                  fill={i < skip ? "var(--background)" : hue}
                  stroke={i < skip ? hue : active === i ? "var(--background)" : "none"}
                  strokeWidth={2}
                />
              ) : null,
            )}
            {active != null &&
              Number.isFinite(heats[active]) &&
              (() => {
                const x = rx(ratios[active])
                const y = hy(heats[active])
                const text = `Injection ${active + 1}  ${ratios[active].toFixed(2)} : 1  ${heats[active].toFixed(1)} kcal/mol${active < skip ? " (not fitted)" : ""}`
                const w = text.length * 5.9 + 20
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
        <div className="flex flex-wrap gap-1.5 text-[0.75rem] tabular-nums" role="list" aria-label="One set of sites">
          {(
            [
              ["n", fit.n.toFixed(2)],
              ["KD", molar(1 / fit.K)],
              ["ΔH", `${dH.toFixed(1)} kcal/mol`],
              ["−TΔS", `${mTdS.toFixed(1)} kcal/mol`],
              ["ΔG", `${dG.toFixed(1)} kcal/mol`],
            ] as const
          ).map(([k, v], i) => (
            <span key={k} role="listitem" className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-foreground", i === 1 ? "bg-surface-container-high" : "bg-surface-container")}>
              <span className={i === 1 ? "font-[620]" : "text-muted-foreground"}>{k}</span>
              <span className={i === 1 ? "font-[620]" : ""}>{v}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { ItcPlot, type ItcPlotProps }
