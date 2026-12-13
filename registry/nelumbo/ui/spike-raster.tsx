"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Spike Raster
 *
 * When a cell fired, sweep by sweep (or trial by trial), with how fast it
 * fired beside each row, in the chart family's language:
 *
 * - One row per sweep, a short rounded tick at each spike, the stimulus
 *   window shaded behind, rows ordered by the stimulus so the raster fills
 *   in as the current grows.
 * - At the right, each row's firing rate during the stimulus as a pill-ended
 *   bar: the f–I curve turned on its side. The first row that fires is
 *   marked as rheobase.
 * - Beneath, a histogram of every spike over time (the PSTH), so adaptation
 *   reads as a falling rate.
 * - Pointing at a row lights it and names its spike count, rate and first
 *   latency; `selectable` walks the rows and `onActiveChange` gets the one in
 *   focus.
 *
 *   <SpikeRaster rows={[{ name: "Sweep 30", current: 110, spikes: [0.031, 0.072] }]} window={{ start: 0, end: 1 }} />
 *
 * Helpers: `firingRate` (spikes inside a window per second) and `psth`
 * (spike times to binned rates).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type RasterRow = { name: string; /** The stimulus value the rows are ordered by, such as pA. */ current?: number; spikes: number[] }
export type RasterFocus = { name: string; current: number | null; count: number; rate: number; latency: number | null } | null

/** Spikes per second inside [start, end). */
export function firingRate(spikes: number[], start: number, end: number) {
  return spikes.filter((t) => t >= start && t < end).length / Math.max(1e-9, end - start)
}

/** Spike times of several rows to a rate per row per second, in bins of `bin` from `start` to `end`. */
export function psth(rows: number[][], start: number, end: number, bin: number) {
  const n = Math.max(1, Math.ceil((end - start) / bin))
  const counts = new Array(n).fill(0)
  for (const r of rows) for (const t of r) if (t >= start && t < end) counts[Math.min(n - 1, Math.floor((t - start) / bin))]++
  return counts.map((c, i) => ({ start: start + i * bin, rate: c / Math.max(1, rows.length) / bin }))
}

type SpikeRasterProps = Omit<React.ComponentProps<"div">, "children"> & {
  rows: RasterRow[]
  /** The stimulus, in the spikes' time units (s). */
  window?: { start: number; end: number }
  /** Time shown; default a tenth before the window to a tenth after. */
  range?: [number, number]
  /** Stimulus unit for row labels. */
  unit?: string
  /** PSTH bin, s. 0 hides it. */
  bin?: number
  color?: Color
  rowHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: RasterFocus) => void
}

function SpikeRaster({
  rows: given,
  window: win,
  range,
  unit = "pA",
  bin = 0.025,
  color = "green",
  rowHeight = 18,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SpikeRasterProps) {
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

  // highest stimulus at the top
  const rows = React.useMemo(() => [...given].sort((a, b) => (b.current ?? 0) - (a.current ?? 0)), [given])
  const n = rows.length
  const all = rows.flatMap((r) => r.spikes)
  const w0 = win?.start ?? Math.min(0, ...all)
  const w1 = win?.end ?? Math.max(1, ...all)
  const pad = (w1 - w0) * 0.1
  const t0 = range?.[0] ?? w0 - pad
  const t1 = range?.[1] ?? w1 + pad
  const hue = `var(--${color})`
  const rates = rows.map((r) => firingRate(r.spikes, w0, w1))
  const rMax = Math.max(1, ...rates)
  const rheo = (() => {
    // the lowest stimulus that fired
    let k = -1
    rows.forEach((r, i) => (r.spikes.some((t) => t >= w0 && t < w1) ? (k = i) : 0))
    return k
  })()
  const hist = bin > 0 ? psth(rows.map((r) => r.spikes), t0, t1, bin) : []
  const hMax = Math.max(1, ...hist.map((h) => h.rate))

  const LABEL = 64
  const BARS = 120
  const PAD = { l: LABEL, r: 12, t: 22, b: 34 }
  const iw = Math.max(60, width - PAD.l - PAD.r - BARS - 24)
  const ih = n * rowHeight
  const HH = bin > 0 ? 70 : 0
  const HGAP = bin > 0 ? 26 : 0
  const total = PAD.t + ih + HGAP + HH + PAD.b
  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * iw
  const rowY = (i: number) => PAD.t + i * rowHeight
  const bx0 = PAD.l + iw + 24
  const bw = (r: number) => (r / rMax) * (BARS - 34)
  const hy0 = PAD.t + ih + HGAP
  const hy = (r: number) => hy0 + HH - (r / hMax) * HH

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(Math.max(0, rheo))
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const latency = (r: RasterRow) => {
    const s = r.spikes.filter((t) => t >= w0).sort((a, b) => a - b)[0]
    return s == null ? null : s - w0
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null || !rows[active]) return cb.current?.(null)
    const r = rows[active]
    cb.current?.({ name: r.name, current: r.current ?? null, count: r.spikes.filter((t) => t >= w0 && t < w1).length, rate: rates[active], latency: latency(r) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, rows])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const my = ev.clientY - b.top
    const i = Math.floor((my - PAD.t) / rowHeight)
    return i >= 0 && i < n ? i : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const tTicks: number[] = []
  {
    const span = (t1 - t0) * 1000
    const st = [10, 20, 50, 100, 200, 250, 500, 1000].find((s) => span / s <= 7) ?? 2000
    for (let k = Math.ceil((t0 * 1000) / st); k * st <= t1 * 1000 + 1e-9; k++) tTicks.push((k * st) / 1000)
  }
  const fmtRate = (r: number) => (r >= 10 ? r.toFixed(0) : r.toFixed(1))
  const label =
    ariaLabel ??
    `Spike raster of ${n} rows${rheo >= 0 ? `; first firing at ${rows[rheo].current ?? rows[rheo].name} ${unit}` : ""}; rates ${rows
      .slice()
      .reverse()
      .map((r) => `${r.current ?? r.name} ${unit}: ${fmtRate(firingRate(r.spikes, w0, w1))} Hz`)
      .join(", ")}`

  return (
    <div data-slot="spike-raster" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, n - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": active != null && rows[active] ? `${rows[active].current ?? rows[active].name} ${unit}: ${rows[active].spikes.length} spikes, ${fmtRate(rates[active])} Hz` : label,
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
            {win && (
              <rect x={x(w0)} y={PAD.t - 6} width={x(w1) - x(w0)} height={ih + 12} rx={12} fill="color-mix(in oklab, var(--surface-container-high) 70%, transparent)" />
            )}
            <text x={PAD.l} y={PAD.t - 10} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Spikes
            </text>
            <text x={bx0} y={PAD.t - 10} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Rate (Hz)
            </text>
            {rows.map((r, i) => {
              const lit = active === i
              const dim = active != null && !lit
              const cy = rowY(i) + rowHeight / 2
              const th = Math.max(6, rowHeight - 6)
              return (
                <g key={r.name + i} opacity={dim ? 0.4 : 1}>
                  {lit && <rect x={4} y={rowY(i) + 1} width={width - 8} height={rowHeight - 2} rx={(rowHeight - 2) / 2} fill="var(--surface-container)" />}
                  <text x={PAD.l - 12} y={cy} dy="0.35em" textAnchor="end" className={cn("text-[0.6875rem] tabular-nums", lit ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                    {r.current != null ? `${r.current} ${unit}` : r.name}
                  </text>
                  {r.spikes
                    .filter((t) => t >= t0 && t <= t1)
                    .map((t, k) => (
                      <rect key={k} x={x(t) - 1} y={cy - th / 2} width={2} height={th} rx={1} fill={hue} />
                    ))}
                  {rates[i] > 0 && <rect x={bx0} y={cy - 4} width={Math.max(8, bw(rates[i]))} height={8} rx={4} fill={i === rheo ? `color-mix(in oklab, ${hue} 55%, var(--background))` : hue} />}
                  <text x={bx0 + Math.max(8, bw(rates[i])) + 6} y={cy} dy="0.35em" className={cn("text-[0.6875rem] tabular-nums", lit ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                    {rates[i] > 0 ? fmtRate(rates[i]) : ""}
                  </text>
                </g>
              )
            })}
            {rheo >= 0 &&
              (() => {
                const cy = rowY(rheo) + rowHeight / 2
                const text = "rheobase"
                const w = text.length * 6.4 + 16
                const px = x(w0) + 8
                // inside the window, left of its first spike if there is room
                return (
                  <g>
                    <rect x={px} y={cy - 10} width={w} height={20} rx={10} fill={`color-mix(in oklab, ${hue} 18%, var(--background))`} />
                    <text x={px + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                      {text}
                    </text>
                  </g>
                )
              })()}
            {bin > 0 && (
              <g>
                <text x={PAD.l} y={hy0 - 8} className="fill-muted-foreground text-[0.75rem] font-[500]">
                  {`PSTH, ${Math.round(bin * 1000)} ms bins (Hz)`}
                </text>
                {hist.map((h, k) =>
                  h.rate > 0 ? (
                    <rect
                      key={k}
                      x={x(h.start) + 0.75}
                      y={hy(h.rate)}
                      width={Math.max(1, x(h.start + bin) - x(h.start) - 1.5)}
                      height={hy0 + HH - hy(h.rate)}
                      rx={Math.min(3, (x(h.start + bin) - x(h.start)) / 3)}
                      fill={`color-mix(in oklab, ${hue} 70%, var(--background))`}
                    />
                  ) : null
                )}
                <text x={PAD.l + iw + 6} y={hy(hMax)} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                  {hMax.toFixed(0)}
                </text>
              </g>
            )}
            <line x1={PAD.l} x2={PAD.l + iw} y1={total - PAD.b} y2={total - PAD.b} stroke="var(--outline)" />
            {tTicks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={total - PAD.b} y2={total - PAD.b + 5} stroke="var(--outline)" />
                <text x={x(t)} y={total - PAD.b + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {Math.round(t * 1000)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw + 6} y={total - PAD.b + 19} className="fill-muted-foreground text-[0.75rem]">
              ms
            </text>
            {active != null &&
              rows[active] &&
              hover != null &&
              (() => {
                const r = rows[active]
                const count = r.spikes.filter((t) => t >= w0 && t < w1).length
                const lat = latency(r)
                const text = `${r.current != null ? `${r.current} ${unit}` : r.name}: ${count} spikes, ${fmtRate(rates[active])} Hz${lat != null ? `, first at ${(lat * 1000).toFixed(0)} ms` : ""}`
                const w = text.length * 6.5 + 20
                const tx = Math.min(width - w - 4, x(w1) - w)
                const ty = rowY(active) + (active < 2 ? rowHeight + 4 : -26)
                return (
                  <g>
                    <rect x={tx} y={ty} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={tx + w / 2} y={ty + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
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

export { SpikeRaster, type SpikeRasterProps }
