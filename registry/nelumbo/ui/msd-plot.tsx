"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo MSD Plot
 *
 * Mean squared displacement against lag time on log axes, the plot that
 * says how particles move, in the chart family's language:
 *
 * - Each particle's MSD as a thin pale line, the ensemble (every
 *   displacement of every particle pooled, as trackpy's `emsd` does) as dots
 *   in full colour with the power-law fit MSD = A τ^α through them.
 * - Pills with the diffusion coefficient (A / 4 in two dimensions) and the
 *   exponent α, and what α says: about 1 is free diffusion, well below 1
 *   confined, above 1 directed.
 * - A dashed guide of slope 1 for reference; the value axis on the right,
 *   no grid.
 * - Pointing at the plot picks the nearest lag and lists the ensemble value
 *   there; `selectable` walks the lags and `onActiveChange` gets the one in
 *   focus.
 *
 *   <MsdPlot ensemble={emsd} particles={imsd} fit={fitPowerLaw(lags, values)} />
 *
 * Helpers: `msd` (one track's MSD at each lag), `ensembleMsd` (pooled over
 * tracks) and `fitPowerLaw` (least squares in log–log, with D and α).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

/** A track: [x, y, frame] points in order, positions in the unit the MSD is wanted in. */
export type TrackPoints = [number, number, number][]
export type MsdCurve = { lag: number[]; msd: number[] }
export type PowerLawFit = { A: number; alpha: number; D: number }
export type MsdFocus = { index: number; lag: number; msd: number } | null

/** One track's MSD at lags 1..maxLag frames, over every pair of frames that far apart (gaps skipped). `scale` converts positions, `fps` frames to seconds. */
export function msd(points: TrackPoints, maxLag: number, scale = 1, fps = 1): MsdCurve {
  const at = new Map<number, [number, number]>()
  for (const [x, y, f] of points) at.set(f, [x * scale, y * scale])
  const lag: number[] = []
  const out: number[] = []
  for (let l = 1; l <= maxLag; l++) {
    let s = 0
    let n = 0
    for (const [f, [x, y]] of at) {
      const q = at.get(f + l)
      if (!q) continue
      s += (q[0] - x) ** 2 + (q[1] - y) ** 2
      n++
    }
    if (n) {
      lag.push(l / fps)
      out.push(s / n)
    }
  }
  return { lag, msd: out }
}

/** Every displacement of every track pooled at each lag (weighted by how many each track has, as trackpy's emsd). */
export function ensembleMsd(tracks: TrackPoints[], maxLag: number, scale = 1, fps = 1): MsdCurve & { counts: number[] } {
  const sum = new Array(maxLag + 1).fill(0)
  const cnt = new Array(maxLag + 1).fill(0)
  for (const t of tracks) {
    const at = new Map<number, [number, number]>()
    for (const [x, y, f] of t) at.set(f, [x * scale, y * scale])
    for (const [f, [x, y]] of at) {
      for (let l = 1; l <= maxLag; l++) {
        const q = at.get(f + l)
        if (!q) continue
        sum[l] += (q[0] - x) ** 2 + (q[1] - y) ** 2
        cnt[l]++
      }
    }
  }
  const lag: number[] = []
  const out: number[] = []
  const counts: number[] = []
  for (let l = 1; l <= maxLag; l++)
    if (cnt[l]) {
      lag.push(l / fps)
      out.push(sum[l] / cnt[l])
      counts.push(cnt[l])
    }
  return { lag, msd: out, counts }
}

/** MSD = A τ^α by least squares on log–log; D = A / (2 × dims). */
export function fitPowerLaw(lag: number[], values: number[], dims = 2): PowerLawFit {
  const xs: number[] = []
  const ys: number[] = []
  lag.forEach((l, i) => {
    if (l > 0 && values[i] > 0) {
      xs.push(Math.log(l))
      ys.push(Math.log(values[i]))
    }
  })
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0
  let sxx = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
  }
  const alpha = sxx ? sxy / sxx : 0
  const A = Math.exp(my - alpha * mx)
  return { A, alpha, D: A / (2 * dims) }
}

type MsdPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  ensemble: MsdCurve
  particles?: MsdCurve[]
  fit?: PowerLawFit
  color?: Color
  height?: number
  /** Unit of length, squared on the axis. */
  unit?: string
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: MsdFocus) => void
}

function MsdPlot({
  ensemble,
  particles = [],
  fit,
  color = "blue",
  height = 300,
  unit = "µm",
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: MsdPlotProps) {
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

  const hue = `var(--${color})`
  const all = [ensemble, ...particles]
  const lags = all.flatMap((c) => c.lag).filter((v) => v > 0)
  const vals = all.flatMap((c) => c.msd).filter((v) => v > 0)
  const x0 = Math.floor(Math.log10(Math.min(...lags)))
  const x1 = Math.ceil(Math.log10(Math.max(...lags)))
  const y0 = Math.floor(Math.log10(Math.min(...vals)))
  const y1 = Math.ceil(Math.log10(Math.max(...vals)))
  const PAD = { l: 4, r: 52, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const x = (v: number) => PAD.l + ((Math.log10(v) - x0) / (x1 - x0 || 1)) * iw
  const y = (v: number) => PAD.t + ih - ((Math.log10(v) - y0) / (y1 - y0 || 1)) * ih

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ index: active, lag: ensemble.lag[active], msd: ensemble.msd[active] })
  }, [active, ensemble])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    if (mx < PAD.l - 6 || mx > PAD.l + iw + 6) return null
    let best = 0
    ensemble.lag.forEach((l, i) => {
      if (Math.abs(x(l) - mx) < Math.abs(x(ensemble.lag[best]) - mx)) best = i
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(ensemble.lag.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const decades = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => 10 ** (a + i))
  const fmtP = (v: number) => (v >= 1000 || v < 0.01 ? v.toExponential(0).replace("e+", "e") : `${+v.toPrecision(2)}`)
  const kind = fit ? (fit.alpha < 0.8 ? "confined" : fit.alpha > 1.2 ? "directed" : "free diffusion") : ""
  const label =
    ariaLabel ??
    `Mean squared displacement against lag time${fit ? `: D ${fit.D.toFixed(2)} ${unit}² per second, α ${fit.alpha.toFixed(2)}, ${kind}` : ""}`

  // slope-1 guide through the ensemble's first point, a decade below it
  const g0 = ensemble.lag[0]
  const gv = ensemble.msd[0] / 4

  return (
    <div data-slot="msd-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": ensemble.lag.length - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `${ensemble.lag[active].toFixed(2)} s: ${ensemble.msd[active].toPrecision(3)} ${unit}²` : label,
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
            <defs>
              <clipPath id="msd-field">
                <rect x={PAD.l} y={PAD.t} width={iw} height={ih} />
              </clipPath>
            </defs>
            <text x={PAD.l} y={PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
              {`MSD (${unit}²)`}
            </text>
            {decades(y0, y1).map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmtP(v)}
              </text>
            ))}
            <g clipPath="url(#msd-field)">
              {particles.map((c, i) => (
                <path
                  key={i}
                  d={c.lag.map((l, k) => `${k ? "L" : "M"}${x(l).toFixed(1)} ${y(c.msd[k]).toFixed(1)}`).join("")}
                  fill="none"
                  stroke={`color-mix(in oklab, ${hue} 30%, transparent)`}
                  strokeWidth={1}
                />
              ))}
              <path
                d={`M${x(g0 / 3)} ${y(gv / 3)}L${x(g0 * 10 ** (x1 - Math.log10(g0)))} ${y(gv * 10 ** (x1 - Math.log10(g0)))}`}
                stroke="var(--outline)"
                strokeDasharray="4 4"
              />
              {fit && (
                <g>
                  <path
                    d={`M${x(10 ** x0)} ${y(fit.A * 10 ** (x0 * fit.alpha))}L${x(10 ** x1)} ${y(fit.A * 10 ** (x1 * fit.alpha))}`}
                    stroke="var(--background)"
                    strokeWidth={5}
                    strokeOpacity={0.7}
                  />
                  <path d={`M${x(10 ** x0)} ${y(fit.A * 10 ** (x0 * fit.alpha))}L${x(10 ** x1)} ${y(fit.A * 10 ** (x1 * fit.alpha))}`} stroke={hue} strokeWidth={2.5} />
                </g>
              )}
              {ensemble.lag.map((l, i) => (
                <circle key={i} cx={x(l)} cy={y(ensemble.msd[i])} r={active === i ? 6 : 4} fill={hue} stroke="var(--background)" strokeWidth={1.5} />
              ))}
            </g>
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + ih} y2={PAD.t + ih} stroke="var(--outline)" />
            {decades(x0, x1).map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={PAD.t + ih} y2={PAD.t + ih + 5} stroke="var(--outline)" />
                <text x={x(v)} y={PAD.t + ih + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {fmtP(v)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={PAD.t + ih + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Lag time (s)
            </text>
            {fit &&
              (() => {
                const pills = [`D ${fit.D.toFixed(2)} ${unit}²/s`, `α ${fit.alpha.toFixed(2)}`, kind]
                let px = PAD.l + 12
                return pills.map((t, k) => {
                  const w = t.length * 7 + 22
                  const el = (
                    <g key={t}>
                      <rect x={px} y={PAD.t + 4} width={w} height={24} rx={12} fill={k < 2 ? `color-mix(in oklab, ${hue} 18%, var(--background))` : "var(--surface-container-high)"} />
                      <text x={px + w / 2} y={PAD.t + 16} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
                        {t}
                      </text>
                    </g>
                  )
                  px += w + 6
                  return el
                })
              })()}
            {active != null &&
              (() => {
                const cx = x(ensemble.lag[active])
                const cy = y(ensemble.msd[active])
                const text = `${ensemble.lag[active].toFixed(ensemble.lag[active] < 1 ? 2 : 1)} s: ${ensemble.msd[active].toPrecision(3)} ${unit}²`
                const tw = text.length * 6.8 + 24
                const tx = cx + 12 + tw > PAD.l + iw ? cx - 12 - tw : cx + 12
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline)" />
                    <rect x={tx} y={cy - 12} width={tw} height={24} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + tw / 2} y={cy} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 14%, transparent)` }}>
            <span className="size-2.5 rounded-full" style={{ background: hue }} />
            Ensemble
          </span>
          {particles.length > 0 && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 7%, transparent)` }}>
              <span className="h-0.5 w-3 rounded-full" style={{ background: `color-mix(in oklab, ${hue} 45%, transparent)` }} />
              {`${particles.length} particles`}
            </span>
          )}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: "var(--surface-container)" }}>
            <span className="h-0 w-3 border-t border-dashed border-outline" />
            Slope 1, free diffusion
          </span>
        </div>
      )}
    </div>
  )
}

export { MsdPlot, type MsdPlotProps }
