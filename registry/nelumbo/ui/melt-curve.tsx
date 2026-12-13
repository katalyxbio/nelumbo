"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Melt Curve
 *
 * The melting of a PCR product, in the two panels a qPCR instrument shows:
 * fluorescence falling with temperature above, and its negative derivative
 * (−dF/dT) below, where each product is a peak and its melting temperature
 * (Tm) the top of it.
 *
 * - Each series in its hue as a 3px smooth line in both panels; the
 *   derivative is taken after a light smoothing (`smoothing` points either
 *   side) and each series' peaks over `minPeak` of its tallest are marked
 *   with a dot and a Tm pill, so a primer dimer shows as a second peak.
 * - The raw panel is scaled per series (0 to 1), since dyes differ in
 *   brightness; the derivative panel too, so peaks compare by shape.
 * - Pointing along the plot moves a focus line that names the temperature
 *   and each series' value; `selectable` makes the plot one keyboard stop
 *   where the arrows walk the temperature and `onActiveChange` gets it.
 *
 *   <MeltCurve series={[{ name: "SYBR Green I", points: [[72.6, 0.52], …] }]} />
 *
 * Helper: `meltPeaks` (the derivative and its peaks).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

/** −dF/dT of a melt, after a moving average of 2k + 1 points, and the peaks over `minPeak` of the tallest. */
export function meltPeaks(points: [number, number][], k = 4, minPeak = 0.5) {
  const n = points.length
  const sm = points.map((_, i) => {
    let s = 0
    let c = 0
    for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) {
      s += points[j][1]
      c++
    }
    return s / c
  })
  const raw = points.map((_, i) => {
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    return -(sm[b] - sm[a]) / (points[b][0] - points[a][0] || 1)
  })
  // the derivative is smoothed again, since differencing amplifies noise
  const d = raw.map((_, i) => {
    let s = 0
    let c = 0
    for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) {
      s += raw[j]
      c++
    }
    return s / c
  })
  const top = Math.max(...d)
  const peaks: { tm: number; height: number }[] = []
  for (let i = 2; i < n - 2; i++) {
    if (d[i] > d[i - 1] && d[i] >= d[i + 1] && d[i] >= minPeak * top) {
      // the top of a parabola through the three points
      const x0 = points[i - 1][0]
      const x1 = points[i][0]
      const x2 = points[i + 1][0]
      const denom = (x0 - x1) * (x0 - x2) * (x1 - x2)
      const A = (x2 * (d[i] - d[i - 1]) + x1 * (d[i - 1] - d[i + 1]) + x0 * (d[i + 1] - d[i])) / denom
      const B = (x2 * x2 * (d[i - 1] - d[i]) + x1 * x1 * (d[i + 1] - d[i - 1]) + x0 * x0 * (d[i] - d[i + 1])) / denom
      peaks.push({ tm: A < 0 ? -B / (2 * A) : x1, height: d[i] })
    }
  }
  // of peaks within 2 °C of each other, only the taller is kept
  const kept: typeof peaks = []
  for (const p of peaks.sort((p, q) => q.height - p.height)) if (!kept.some((q) => Math.abs(q.tm - p.tm) < 2)) kept.push(p)
  return { derivative: d, peaks: kept }
}

export type MeltSeries = { name: string; points: [number, number][]; color?: Color }
export type MeltFocus = { temperature: number; values: { name: string; fluorescence: number; derivative: number }[]; peaks: { name: string; tm: number }[] } | null

type MeltCurveProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: MeltSeries[]
  smoothing?: number
  minPeak?: number
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: MeltFocus) => void
}

const HUES: Color[] = ["green", "blue", "orange", "purple", "red", "cyan"]
const PAD = { l: 8, r: 20, b: 40 }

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

function MeltCurve({
  series,
  smoothing = 4,
  minPeak = 0.5,
  height = 420,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: MeltCurveProps) {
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

  const data = React.useMemo(
    () =>
      series.map((s) => {
        const { derivative, peaks } = meltPeaks(s.points, smoothing, minPeak)
        const fs = s.points.map((p) => p[1])
        const lo = Math.min(...fs)
        const hi = Math.max(...fs)
        const dMax = Math.max(...derivative)
        return {
          ...s,
          raw: s.points.map(([t, v]) => [t, (v - lo) / (hi - lo || 1)] as [number, number]),
          der: s.points.map(([t], i) => [t, Math.max(0, derivative[i]) / (dMax || 1)] as [number, number]),
          derivative,
          peaks,
        }
      }),
    [series, smoothing, minPeak],
  )
  const colorOf = (k: number) => `var(--${series[k].color ?? HUES[k % HUES.length]})`
  const ts = series.flatMap((s) => s.points.map((p) => p[0]))
  const t0 = Math.min(...ts)
  const t1 = Math.max(...ts)
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const top = { y: 28, h: Math.round((height - 28 - PAD.b - 34) * 0.38) }
  const bot = { y: top.y + top.h + 34, h: height - (top.y + top.h + 34) - PAD.b }
  const sx = (t: number) => PAD.l + 4 + ((t - t0) / (t1 - t0 || 1)) * (iw - 8)
  const syTop = (v: number) => top.y + top.h - v * top.h
  const syBot = (v: number) => bot.y + bot.h - v * (bot.h - 22)

  const [hover, setHover] = React.useState<number | null>(null)
  const [hoverS, setHoverS] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState((t0 + t1) / 2)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (t: number | null): MeltFocus => {
    if (t == null) return null
    return {
      temperature: t,
      values: data.map((d) => {
        let j = 0
        d.points.forEach((p, i) => {
          if (Math.abs(p[0] - t) < Math.abs(d.points[j][0] - t)) j = i
        })
        return { name: d.name, fluorescence: d.points[j][1], derivative: d.derivative[j] }
      }),
      peaks: data.flatMap((d) => d.peaks.map((p) => ({ name: d.name, tm: p.tm }))),
    }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    if (mx < PAD.l || mx > PAD.l + iw) return null
    return Math.round((t0 + ((mx - PAD.l - 4) / (iw - 8)) * (t1 - t0)) * 10) / 10
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    const step = ev.shiftKey ? 1 : 0.2
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") next = Math.min(t1, cursor + step)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") next = Math.max(t0, cursor - step)
    else if (ev.key === "Home") next = t0
    else if (ev.key === "End") next = t1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    next = Math.round(next * 10) / 10
    setCursor(next)
    setSelected(next)
  }

  const xTicks: number[] = []
  for (let t = Math.ceil(t0 / 5) * 5; t <= t1; t += 5) xTicks.push(t)
  const aria = ariaLabel ?? `Melt curves of ${series.length} series: ${data.map((d) => `${d.name} Tm ${d.peaks[0]?.tm.toFixed(1) ?? "none"}`).join(", ")}`
  const fo = focusOf(active)

  return (
    <div data-slot="melt-curve" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemin": t0,
              "aria-valuemax": t1,
              "aria-valuenow": cursor,
              "aria-valuetext": fo ? `${fo.temperature.toFixed(1)} °C` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const t = at(ev)
                setSelected(t)
                if (t != null) setCursor(t)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Fluorescence, scaled
            </text>
            <text x={PAD.l} y={bot.y - 10} className="fill-muted-foreground text-[0.75rem] font-[520]">
              −dF/dT, scaled
            </text>
            <line x1={PAD.l} x2={PAD.l + iw} y1={syTop(0)} y2={syTop(0)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />
            <line x1={PAD.l} x2={PAD.l + iw} y1={syBot(0)} y2={syBot(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((t) => (
              <text key={t} x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l + iw} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Temperature (°C)
            </text>
            {data.map((d, k) => {
              const on = hoverS == null || hoverS === k
              return (
                <g key={d.name} opacity={on ? 1 : 0.2}>
                  <path
                    d={smooth(d.raw.map(([t, v]) => [sx(t), syTop(v)] as [number, number]))}
                    fill="none"
                    stroke={colorOf(k)}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={smooth(d.der.map(([t, v]) => [sx(t), syBot(v)] as [number, number]))}
                    fill="none"
                    stroke={colorOf(k)}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )
            })}
            {(() => {
              // Tm pills, stacked so none overlap
              const placed: { x: number; y: number; w: number }[] = []
              return data.flatMap((d, k) =>
                d.peaks.map((p, pi) => {
                  const on = hoverS == null || hoverS === k
                  const dMax = Math.max(...d.derivative) || 1
                  const x = sx(p.tm)
                  const y = syBot(p.height / dMax)
                  const label = `${p.tm.toFixed(1)} °C`
                  const w = label.length * 6.4 + 16
                  let ly = y - 18
                  for (let n = 0; n < 8 && placed.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 2 && Math.abs(q.y - ly) < 22); n++) ly -= 22
                  ly = Math.max(top.y + top.h + 14, ly)
                  placed.push({ x, y: ly, w })
                  return (
                    <g key={`${k}-${pi}`} opacity={on ? 1 : 0.2}>
                      <circle cx={x} cy={y} r={4.5} fill={colorOf(k)} stroke="var(--background)" strokeWidth={2} />
                      <rect x={x - w / 2} y={ly - 10} width={w} height={20} rx={10} fill={`color-mix(in oklab, ${colorOf(k)} 18%, var(--background))`} />
                      <text x={x} y={ly} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                        {label}
                      </text>
                    </g>
                  )
                }),
              )
            })()}
            {active != null &&
              fo &&
              (() => {
                const x = sx(active)
                const text = `${active.toFixed(1)} °C`
                const w = text.length * 6.6 + 18
                const lx = Math.max(2, Math.min(width - w - 2, x - w / 2))
                return (
                  <g>
                    <line x1={x} x2={x} y1={top.y - 2} y2={syBot(0)} stroke="var(--foreground)" strokeWidth={1.5} strokeLinecap="round" />
                    {data.map((d, k) => {
                      let j = 0
                      d.points.forEach((p, i) => {
                        if (Math.abs(p[0] - active) < Math.abs(d.points[j][0] - active)) j = i
                      })
                      return (
                        <g key={d.name}>
                          <circle cx={x} cy={syTop(d.raw[j][1])} r={3.5} fill={colorOf(k)} stroke="var(--background)" strokeWidth={1.5} />
                          <circle cx={x} cy={syBot(d.der[j][1])} r={4} fill={colorOf(k)} stroke="var(--background)" strokeWidth={1.5} />
                        </g>
                      )
                    })}
                    <rect x={lx} y={top.y + top.h + 6} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={top.y + top.h + 17} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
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
          {data.map((d, k) => (
            <span
              key={d.name}
              role="listitem"
              onPointerEnter={() => setHoverS(k)}
              onPointerLeave={() => setHoverS(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                hoverS === k ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
              {d.name}
              <span className="tabular-nums text-muted-foreground">{d.peaks.length ? `Tm ${d.peaks.map((p) => p.tm.toFixed(1)).join(", ")} °C` : "no peak"}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { MeltCurve, type MeltCurveProps }
