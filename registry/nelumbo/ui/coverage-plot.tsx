"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Coverage Plot
 *
 * Read depth along a genome and how much of it is covered well enough, in
 * the chart family's language:
 *
 * - Depth along the sequence as a soft area, one point per window, with the
 *   mean depth as a dashed rule and a pill; stretches below `low` are marked
 *   in red under the axis, so a gap or a deletion is seen at once.
 * - Beside it, when a depth histogram is given, the share of bases covered
 *   at least each depth, with a pill at each of `thresholds` (10× and 30× by
 *   default); the value axes on the right, no grid.
 * - Pointing at the track reads off that window; `selectable` walks the
 *   windows with the arrows (Shift for ten) and `onActiveChange` gets the one
 *   in focus.
 *
 *   <CoveragePlot length={4641652} window={4000} depth={means} histogram={bases} />
 *
 * Helpers: `breadth` gives the share of bases at or above a depth from a
 * histogram (`histogram[d]` = bases at depth d).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type CoverageFocus = { index: number; start: number; end: number; depth: number } | null

/** Share (0 to 1) of bases at depth `d` or more. */
export function breadth(histogram: number[], d: number) {
  const total = histogram.reduce((a, b) => a + b, 0) || 1
  let above = 0
  for (let i = Math.max(0, Math.ceil(d)); i < histogram.length; i++) above += histogram[i]
  return above / total
}

type CoveragePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Length of the sequence, in bases. */
  length: number
  /** Bases per window. */
  window: number
  /** Mean depth of each window, in order. */
  depth: number[]
  /** Bases at each depth (the last bin may hold everything deeper). */
  histogram?: number[]
  /** Depths marked on the breadth curve. */
  thresholds?: number[]
  /** Windows below this depth are marked. */
  low?: number
  /** Name of the sequence, for the axis. */
  name?: string
  color?: Color
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: CoverageFocus) => void
}

const fmtPos = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(b >= 1e7 ? 1 : 3)} Mb` : b >= 1e3 ? `${(b / 1e3).toFixed(1)} kb` : `${b} bp`)

// axis ticks: whole numbers where they are whole ("1 Mb", "2.5 Mb")
const fmtTick = (b: number) => (b >= 1e6 ? `${+(b / 1e6).toFixed(2)} Mb` : b >= 1e3 ? `${+(b / 1e3).toFixed(1)} kb` : `${b} bp`)

function CoveragePlot({
  length,
  window: win,
  depth,
  histogram,
  thresholds = [10, 30],
  low = 5,
  name,
  color = "blue",
  height = 220,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: CoveragePlotProps) {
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
  const n = depth.length
  const side = histogram && width >= 560 ? Math.min(240, Math.round(width * 0.24)) : 0
  const GAP = side ? 64 : 0
  const PAD = { l: 4, r: 52, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r - side - GAP)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const mean = React.useMemo(() => {
    if (histogram) {
      const t = histogram.reduce((a, b) => a + b, 0) || 1
      return histogram.reduce((s, c, d) => s + c * d, 0) / t
    }
    return depth.reduce((a, b) => a + b, 0) / Math.max(1, n)
  }, [histogram, depth, n])
  const peak = Math.max(1, ...depth)
  const yStep = [5, 10, 20, 25, 50, 100, 200, 500, 1000].find((s) => peak / s <= 5) ?? 2000
  const yTop = Math.ceil(peak / yStep) * yStep
  const x = (b: number) => PAD.l + (b / length) * iw
  const y = (d: number) => PAD.t + ih - (Math.min(d, yTop) / yTop) * ih

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ index: active, start: active * win, end: Math.min(length, (active + 1) * win), depth: depth[active] })
  }, [active, depth, win, length])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < PAD.t - 8 || my > PAD.t + ih + 16) return null
    return Math.max(0, Math.min(n - 1, Math.floor((((mx - PAD.l) / iw) * length) / win)))
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    const step = ev.shiftKey ? 10 : 1
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + step)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - step)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = n - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  // runs of windows below `low`
  const lows: [number, number][] = []
  depth.forEach((d, i) => {
    if (d >= low) return
    const last = lows[lows.length - 1]
    if (last && last[1] === i) last[1] = i + 1
    else lows.push([i, i + 1])
  })
  const area = (() => {
    let d = `M${x(0).toFixed(1)} ${y(0).toFixed(1)}`
    depth.forEach((v, i) => {
      d += `L${x(i * win).toFixed(1)} ${y(v).toFixed(1)}L${x(Math.min(length, (i + 1) * win)).toFixed(1)} ${y(v).toFixed(1)}`
    })
    return `${d}L${x(length).toFixed(1)} ${y(0).toFixed(1)}Z`
  })()
  const top = depth.map((v, i) => `${i ? "L" : "M"}${x(i * win + win / 2).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  const posStep = [1e3, 5e3, 1e4, 5e4, 1e5, 2.5e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7].find((s) => length / s <= 6) ?? 1e8
  const posTicks: number[] = []
  for (let b = 0; b <= length; b += posStep) posTicks.push(b)
  const yTicks: number[] = []
  for (let v = 0; v <= yTop + 1e-9; v += yStep) yTicks.push(v)
  const lowBases = lows.reduce((s, [a, b]) => s + (Math.min(length, b * win) - a * win), 0)
  const label =
    ariaLabel ??
    `Coverage along ${name ?? "the sequence"}: mean depth ${mean.toFixed(0)}×${histogram ? `, ${thresholds.map((t) => `${(breadth(histogram, t) * 100).toFixed(1)}% at ${t}× or more`).join(", ")}` : ""}${lows.length ? `, ${lows.length} stretches below ${low}× (${fmtPos(lowBases)})` : ""}`

  // breadth panel
  const sx0 = PAD.l + iw + GAP
  const dMax = histogram ? Math.max(thresholds[thresholds.length - 1] * 1.5, Math.ceil((mean * 2) / 10) * 10) : 0
  const sx = (d: number) => sx0 + (d / dMax) * side
  const sy = (f: number) => PAD.t + ih - f * ih
  const curve = histogram
    ? Array.from({ length: 101 }, (_, k) => {
        const d = (dMax * k) / 100
        return `${k ? "L" : "M"}${sx(d).toFixed(1)} ${sy(breadth(histogram, d)).toFixed(1)}`
      }).join("")
    : ""

  return (
    <div data-slot="coverage-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": n - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `${fmtPos(active * win)} to ${fmtPos(Math.min(length, (active + 1) * win))}: ${depth[active].toFixed(1)}×` : label,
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
              {`Depth, mean of ${fmtPos(win)} windows`}
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {`${v}×`}
              </text>
            ))}
            <path d={area} fill={`color-mix(in oklab, ${hue} 22%, transparent)`} />
            <path d={top} fill="none" stroke={hue} strokeWidth={1.25} strokeLinejoin="round" />
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(mean)} y2={y(mean)} stroke="var(--foreground)" strokeOpacity={0.55} strokeDasharray="4 4" />
            {(() => {
              const txt = `Mean ${mean.toFixed(0)}×`
              const w = txt.length * 6.6 + 18
              return (
                <g>
                  <rect x={PAD.l + 6} y={y(mean) - 11} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${hue} 18%, var(--background))`} />
                  <text x={PAD.l + 6 + w / 2} y={y(mean)} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {txt}
                  </text>
                </g>
              )
            })()}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {lows.map(([a, b]) => (
              <rect key={a} x={x(a * win) - 1} y={y(0) + 3} width={Math.max(3, x(Math.min(length, b * win)) - x(a * win) + 2)} height={6} rx={3} fill="var(--red)" />
            ))}
            {posTicks.map((b) => (
              <g key={b}>
                <line x1={x(b)} x2={x(b)} y1={y(0) + 10} y2={y(0) + 14} stroke="var(--outline)" />
                <text x={x(b)} y={y(0) + 27} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {b === 0 ? "0" : fmtTick(b)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(0) + 42} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`Position${name ? ` on ${name}` : ""}${lows.length ? `, red below ${low}×` : ""}`}
            </text>
            {histogram && side > 0 && (
              <g>
                <text x={sx0} y={PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
                  Bases at this depth or more
                </text>
                {[0, 0.5, 1].map((f) => (
                  <text key={f} x={sx0 + side + 10} y={sy(f)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {`${f * 100}%`}
                  </text>
                ))}
                <path d={`${curve}L${sx(dMax)} ${sy(0)}L${sx(0)} ${sy(0)}Z`} fill={`color-mix(in oklab, ${hue} 14%, transparent)`} />
                <path d={curve} fill="none" stroke={hue} strokeWidth={2} strokeLinejoin="round" />
                <line x1={sx0} x2={sx0 + side} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" />
                {[0, ...thresholds, dMax]
                  .filter((v, i, a) => a.indexOf(v) === i)
                  // drop a label that would touch the one before it
                  .filter((v, i, a) => i === 0 || sx(v) - sx(a[i - 1]) >= 30 || v !== 0)
                  .filter((v, i, a) => i === a.length - 1 || sx(a[i + 1]) - sx(v) >= 30)
                  .map((d) => (
                  <text key={d} x={sx(d)} y={sy(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {`${d}×`}
                  </text>
                ))}
                {thresholds.map((t, k) => {
                  const f = breadth(histogram, t)
                  const txt = `${(f * 100).toFixed(1)}% at ${t}×`
                  const w = txt.length * 6.4 + 18
                  // stacked in the filled area at the left, below the dots and clear of the curve
                  const py = sy(0.42) + k * 28
                  return (
                    <g key={t}>
                      <line x1={sx(t)} x2={sx(t)} y1={sy(f)} y2={sy(0.42) - 18} stroke={hue} strokeDasharray="2 3" />
                      <circle cx={sx(t)} cy={sy(f)} r={4} fill={hue} stroke="var(--background)" strokeWidth={1.5} />
                      <rect x={sx0 + 8} y={py - 11} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${hue} 18%, var(--background))`} />
                      <text x={sx0 + 8 + w / 2} y={py} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                        {txt}
                      </text>
                    </g>
                  )
                })}
              </g>
            )}
            {active != null &&
              (() => {
                const cx = x(active * win + win / 2)
                const tw = 196
                const th = 48
                const tx = cx + 12 + tw > PAD.l + iw ? cx - 12 - tw : cx + 12
                const ty = PAD.t + 4
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(0)} stroke="var(--outline)" />
                    <circle cx={cx} cy={y(depth[active])} r={4} fill={hue} stroke="var(--background)" strokeWidth={1.5} />
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${depth[active].toFixed(1)}×`}
                    </text>
                    <text x={tx + 12} y={ty + 36} className="text-[0.6875rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.75}>
                      {`${fmtPos(active * win)} to ${fmtPos(Math.min(length, (active + 1) * win))}`}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
    </div>
  )
}

export { CoveragePlot, type CoveragePlotProps }
