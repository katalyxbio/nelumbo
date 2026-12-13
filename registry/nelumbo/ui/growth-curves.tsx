"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Growth Curves
 *
 * Optical density of cultures over time, a curve per well, with each well's
 * logistic fit read out the way growthcurver reports it: carrying capacity
 * (K), growth rate (r), the time of fastest growth and the doubling time.
 *
 * - Each curve is a 3px smooth line in its hue; the time of fastest growth
 *   is a dot on it. Chips name each well with its doubling time, and
 *   pointing at one lights its curve.
 * - The background (the lowest reading of each well, by default) is taken
 *   off before fitting, as growthcurver does.
 * - Pointing along the plot moves a focus line that names the nearest
 *   curve's time and density; `selectable` makes the plot one keyboard stop
 *   where Up and Down choose the well and Left and Right walk the time,
 *   and `onActiveChange` gets the reading.
 *
 *   <GrowthCurves time={hours} wells={{ A1: odA1, B1: odB1 }} />
 *
 * Helper: `fitLogistic` (K, N0 and r of N(t) = K / (1 + (K - N0) / N0 · e^(-r t))).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type LogisticFit = { k: number; n0: number; r: number; tMid: number; doubling: number; rss: number }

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

/** Least-squares logistic fit (Levenberg–Marquardt on K, log N0 and r). */
export function fitLogistic(t: number[], y: number[]): LogisticFit {
  const f = (p: number[], x: number) => p[0] / (1 + ((p[0] - Math.exp(p[1])) / Math.exp(p[1])) * Math.exp(-p[2] * x))
  const yMax = Math.max(...y)
  let p = [yMax, Math.log(Math.max(1e-6, y.find((v) => v > 0) ?? yMax / 100)), 4 / (t[t.length - 1] - t[0] || 1)]
  const rss = (q: number[]) => t.reduce((s, x, i) => s + (y[i] - f(q, x)) ** 2, 0)
  let cur = rss(p)
  let lambda = 1e-3
  for (let it = 0; it < 400; it++) {
    const J = t.map((x) =>
      p.map((_, k) => {
        const h = 1e-6 * Math.max(1, Math.abs(p[k]))
        const a = [...p]
        const b = [...p]
        a[k] += h
        b[k] -= h
        return (f(a, x) - f(b, x)) / (2 * h)
      }),
    )
    const res = t.map((x, i) => y[i] - f(p, x))
    const A = p.map((_, i) => p.map((_, j) => J.reduce((s, row) => s + row[i] * row[j], 0)))
    const g = p.map((_, i) => J.reduce((s, row, n) => s + row[i] * res[n], 0))
    let improved = false
    for (let tries = 0; tries < 20; tries++) {
      const step = solve(
        A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-12 : v))),
        g,
      )
      if (!step) break
      const next = p.map((v, i) => v + step[i])
      const n = rss(next)
      if (Number.isFinite(n) && n < cur) {
        improved = cur - n > 1e-14 * (1 + cur)
        p = next
        cur = n
        lambda = Math.max(1e-12, lambda / 3)
        break
      }
      lambda *= 4
    }
    if (!improved) break
  }
  const [k, ln0, r] = p
  const n0 = Math.exp(ln0)
  return { k, n0, r, tMid: Math.log((k - n0) / n0) / r, doubling: Math.LN2 / r, rss: cur }
}

export type GrowthFocus = { well: string; time: number; od: number; fit: LogisticFit } | null

type GrowthCurvesProps = Omit<React.ComponentProps<"div">, "children"> & {
  time: number[]
  /** Well name to optical density at each time. */
  wells: Record<string, number[]>
  /** Taken off each well before fitting and drawing: "min" (its lowest reading), a number, or "none". Default "min". */
  background?: "min" | "none" | number
  colors?: Record<string, Color>
  /** Time unit, for the axis and the doubling time. Default "h". */
  unit?: string
  yLabel?: string
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: GrowthFocus) => void
}

const HUES: Color[] = ["blue", "orange", "green", "purple", "red", "cyan", "pink", "amber"]
const PAD = { l: 8, r: 48, t: 30, b: 40 }

function smooth(pts: [number, number][]) {
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`
  }
  return d
}

function GrowthCurves({
  time,
  wells,
  background = "min",
  colors,
  unit = "h",
  yLabel = "Optical density",
  height = 340,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: GrowthCurvesProps) {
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

  const names = Object.keys(wells)
  const data = React.useMemo(
    () =>
      names.map((w) => {
        const raw = wells[w]
        const bg = background === "none" ? 0 : background === "min" ? Math.min(...raw) : background
        const y = raw.map((v) => Math.max(0, v - bg))
        return { name: w, y, fit: fitLogistic(time, y) }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wells, time, background],
  )
  const colorOf = (k: number) => `var(--${colors?.[names[k]] ?? HUES[k % HUES.length]})`
  const t0 = time[0]
  const t1 = time[time.length - 1]
  const yMax = React.useMemo(() => {
    const m = Math.max(...data.flatMap((d) => d.y))
    const step = [0.05, 0.1, 0.2, 0.5, 1, 2].find((s) => m / s <= 6) ?? 5
    return Math.ceil(m / step) * step
  }, [data])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (t: number) => PAD.l + 4 + ((t - t0) / (t1 - t0 || 1)) * (iw - 8)
  const sy = (v: number) => PAD.t + ih - (v / yMax) * ih

  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [hoverWell, setHoverWell] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, Math.floor(time.length / 2)])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const lit = hoverWell ?? active?.[0] ?? null
  const focusOf = (a: [number, number] | null): GrowthFocus => (a && data[a[0]] ? { well: data[a[0]].name, time: time[a[1]], od: data[a[0]].y[a[1]], fit: data[a[0]].fit } : null)
  const key = active ? active.join(".") : ""
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    if (mx < PAD.l || mx > PAD.l + iw) return null
    let j = 0
    let bd = Infinity
    time.forEach((t, i) => {
      const d = Math.abs(sx(t) - mx)
      if (d < bd) {
        bd = d
        j = i
      }
    })
    let k = 0
    let kd = Infinity
    data.forEach((d, i) => {
      const dd = Math.abs(sy(d.y[j]) - my)
      if (dd < kd) {
        kd = dd
        k = i
      }
    })
    return kd < 30 ? [k, j] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [k, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(time.length - 1, j + (ev.shiftKey ? 10 : 1))
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - (ev.shiftKey ? 10 : 1))
    else if (ev.key === "ArrowDown") k = Math.min(data.length - 1, k + 1)
    else if (ev.key === "ArrowUp") k = Math.max(0, k - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([k, j])
    setSelected([k, j])
  }

  const fmtT = (h: number) => (unit === "h" && h < 1 ? `${Math.round(h * 60)} min` : `${+h.toFixed(h < 10 ? 2 : 1)} ${unit}`)
  const xStep = [1, 2, 4, 6, 12, 24, 48].find((s) => (t1 - t0) / s <= 8) ?? 96
  const xTicks: number[] = []
  for (let v = Math.ceil(t0 / xStep) * xStep; v <= t1; v += xStep) xTicks.push(v)
  const yTicks = Array.from({ length: 6 }, (_, i) => (yMax / 5) * i)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `Growth of ${names.length} wells over ${fmtT(t1 - t0)}`

  return (
    <div data-slot="growth-curves" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": time.length,
              "aria-valuenow": cursor[1] + 1,
              "aria-valuetext": f ? `${f.well} at ${fmtT(f.time)}: ${f.od.toFixed(3)}, doubling ${fmtT(f.fit.doubling)}` : aria,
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
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {+t.toPrecision(3)}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((t) => (
              <text key={t} x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l + iw} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Time ({unit})
            </text>
            {data.map((d, k) => {
              const on = lit == null || lit === k
              const tm = d.fit.tMid
              const ym = d.fit.k / 2
              return (
                <g key={d.name} opacity={on ? 1 : 0.2}>
                  <path
                    d={smooth(d.y.map((v, i) => [sx(time[i]), sy(v)] as [number, number]))}
                    fill="none"
                    stroke={colorOf(k)}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {tm > t0 && tm < t1 && <circle cx={sx(tm)} cy={sy(ym)} r={4.5} fill={colorOf(k)} stroke="var(--background)" strokeWidth={2} />}
                </g>
              )
            })}
            {active &&
              data[active[0]] &&
              (() => {
                const fo = focusOf(active)!
                const x = sx(fo.time)
                const y = sy(fo.od)
                const text = `${fo.well}  ${fmtT(fo.time)}  OD ${fo.od.toFixed(3)}  doubling ${fmtT(fo.fit.doubling)}`
                const w = text.length * 6.4 + 18
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <line x1={x} x2={x} y1={PAD.t - 4} y2={sy(0)} stroke="var(--foreground)" strokeWidth={1.5} strokeLinecap="round" opacity={0.6} />
                    <circle cx={x} cy={y} r={6} fill={colorOf(active[0])} stroke="var(--background)" strokeWidth={2} />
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
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Wells">
          {data.map((d, k) => (
            <span
              key={d.name}
              role="listitem"
              onPointerEnter={() => setHoverWell(k)}
              onPointerLeave={() => setHoverWell(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                lit === k ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
              {d.name}
              <span className="tabular-nums text-muted-foreground">
                K {d.fit.k.toFixed(2)}, doubling {fmtT(d.fit.doubling)}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { GrowthCurves, type GrowthCurvesProps }
