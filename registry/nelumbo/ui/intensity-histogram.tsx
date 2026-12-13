"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Intensity Histogram
 *
 * How an image's pixels spread over intensity, channel by channel, with the
 * display range each one is shown at, in the chart family's language:
 *
 * - A row per channel, its histogram a soft area in its hue (counts on a log
 *   scale by default, since background swamps everything else), paled
 *   outside the display range.
 * - The display range as two pill handles on the row; dragging one, or
 *   focusing it and using the arrows, moves that end of the range. With
 *   `ranges` and `onRangesChange` it drives an Image Viewer's contrast.
 * - Pixels clipped at either end counted beside the row, the shared
 *   intensity axis at the foot, no grid.
 * - Pointing at a row says the bin's range and its pixel count.
 *
 *   <IntensityHistogram channels={[{ name: "Nuclei", data: nuclei, color: "pink" }]} ranges={ranges} onRangesChange={setRanges} />
 *
 * Helpers: `histogram` (counts in equal bins up to a maximum) and
 * `autoRange` (the display range with a share of pixels saturated).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["pink", "green", "blue", "amber"]

export type HistogramChannel = { name: string; data: ArrayLike<number>; color?: Color; max?: number }

/** Counts of `data` in `bins` equal bins from 0 to `max` (the data's maximum by default). */
export function histogram(data: ArrayLike<number>, bins = 256, max?: number) {
  let top = max ?? 0
  if (max == null) for (let i = 0; i < data.length; i++) if (data[i] > top) top = data[i]
  const counts = new Array(bins).fill(0)
  for (let i = 0; i < data.length; i++) counts[Math.max(0, Math.min(bins - 1, Math.floor((data[i] / (top || 1)) * bins)))]++
  return { counts, max: top }
}

/** The display range that leaves `saturated` of the pixels (split between both ends) clipped. */
export function autoRange(data: ArrayLike<number>, saturated = 0.0035): [number, number] {
  const { counts, max } = histogram(data, 4096)
  const n = data.length
  const cut = (n * saturated) / 2
  let lo = 0
  let s = 0
  while (lo < 4095 && s + counts[lo] <= cut) s += counts[lo++]
  let hi = 4095
  s = 0
  while (hi > lo && s + counts[hi] <= cut) s += counts[hi--]
  return [Math.round((lo / 4096) * max), Math.round(((hi + 1) / 4096) * max)]
}

type IntensityHistogramProps = Omit<React.ComponentProps<"div">, "children"> & {
  channels: HistogramChannel[]
  ranges?: [number, number][]
  onRangesChange?: (ranges: [number, number][]) => void
  bins?: number
  /** Counts on a log scale. */
  log?: boolean
  rowHeight?: number
  /** Intensity unit, for the axis. */
  label?: string
}

function IntensityHistogram({
  channels,
  ranges: rangesProp,
  onRangesChange,
  bins = 128,
  log = true,
  rowHeight = 76,
  label: axisLabel = "Intensity",
  className,
  "aria-label": ariaLabel,
  ...props
}: IntensityHistogramProps) {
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

  const top = Math.max(...channels.map((c) => c.max ?? histogram(c.data, 1).max))
  const hists = React.useMemo(() => channels.map((c) => histogram(c.data, bins, top).counts), [channels, bins, top])
  const autos = React.useMemo(() => channels.map((c) => autoRange(c.data)), [channels])
  const [own, setOwn] = React.useState<[number, number][] | null>(null)
  const ranges = rangesProp ?? own ?? autos
  const setRanges = (r: [number, number][]) => {
    if (!rangesProp) setOwn(r)
    onRangesChange?.(r)
  }

  const PAD = { l: 4, r: 108, t: 8, b: 44 }
  const GAP = 14
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const total = PAD.t + channels.length * (rowHeight + GAP) - GAP + PAD.b
  const x = (v: number) => PAD.l + (v / (top || 1)) * iw
  const rowY = (k: number) => PAD.t + k * (rowHeight + GAP)
  const tf = (c: number) => (log ? Math.log10(1 + c) : c)
  const colOf = (k: number) => `var(--${channels[k].color ?? HUES[k % HUES.length]})`

  const [hover, setHover] = React.useState<{ k: number; b: number } | null>(null)
  const dragging = React.useRef<{ k: number; end: 0 | 1 } | null>(null)
  const valueAt = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect()
    return Math.round(Math.max(0, Math.min(top, ((clientX - r.left - PAD.l) / iw) * top)))
  }
  const move = (k: number, end: 0 | 1, v: number) => {
    const [lo, hi] = ranges[k] ?? autos[k]
    const step = Math.max(1, top / 1000)
    const next: [number, number] = end === 0 ? [Math.min(v, hi - step), hi] : [lo, Math.max(v, lo + step)]
    setRanges(channels.map((_, j) => (j === k ? next : (ranges[j] ?? autos[j]))))
  }

  const step = [1, 2, 2.5, 5].map((m) => m * 10 ** Math.floor(Math.log10(top / 5 || 1))).find((s) => top / s <= 6) ?? top / 5
  const ticks: number[] = []
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v)
  const fmt = (v: number) => (v >= 10000 ? `${+(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString("en-US"))
  const label =
    ariaLabel ?? `Intensity histogram of ${channels.length} channels: ${channels.map((c, k) => `${c.name} shown from ${fmt((ranges[k] ?? autos[k])[0])} to ${fmt((ranges[k] ?? autos[k])[1])}`).join(", ")}`

  return (
    <div data-slot="intensity-histogram" className={cn("w-full", className)} {...props}>
      <div
        ref={wrap}
        role="group"
        aria-label={label}
        className="relative w-full select-none"
        style={{ height: total }}
        onPointerMove={(ev) => {
          if (dragging.current) {
            move(dragging.current.k, dragging.current.end, valueAt(ev.clientX))
            return
          }
          const r = wrap.current!.getBoundingClientRect()
          const my = ev.clientY - r.top
          const mx = ev.clientX - r.left
          const k = channels.findIndex((_, j) => my >= rowY(j) && my <= rowY(j) + rowHeight)
          if (k < 0 || mx < PAD.l || mx > PAD.l + iw) return setHover(null)
          setHover({ k, b: Math.min(bins - 1, Math.floor(((mx - PAD.l) / iw) * bins)) })
        }}
        onPointerUp={() => (dragging.current = null)}
        onPointerLeave={() => setHover(null)}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              {channels.map((c, k) => {
                const [lo, hi] = ranges[k] ?? autos[k]
                return (
                  <clipPath key={c.name} id={`ih-in-${k}`}>
                    <rect x={x(lo)} y={rowY(k) - 2} width={Math.max(0, x(hi) - x(lo))} height={rowHeight + 4} />
                  </clipPath>
                )
              })}
            </defs>
            {channels.map((c, k) => {
              const y0 = rowY(k) + rowHeight
              const peak = Math.max(...hists[k].map(tf)) || 1
              const bw = iw / bins
              const d =
                `M${PAD.l} ${y0}` +
                hists[k].map((n, b) => `L${(PAD.l + b * bw).toFixed(1)} ${(y0 - (tf(n) / peak) * (rowHeight - 6)).toFixed(1)}L${(PAD.l + (b + 1) * bw).toFixed(1)} ${(y0 - (tf(n) / peak) * (rowHeight - 6)).toFixed(1)}`).join("") +
                `L${PAD.l + iw} ${y0}Z`
              const [lo, hi] = ranges[k] ?? autos[k]
              let below = 0
              let above = 0
              for (let i = 0; i < c.data.length; i++) {
                if (c.data[i] <= lo) below++
                else if (c.data[i] >= hi) above++
              }
              const share = (n: number) => `${((n / c.data.length) * 100).toFixed(n / c.data.length < 0.01 ? 2 : 1)}%`
              return (
                <g key={c.name}>
                  <rect x={PAD.l} y={rowY(k)} width={iw} height={rowHeight} rx={12} fill="var(--surface-container)" />
                  <rect x={x(lo)} y={rowY(k)} width={Math.max(0, x(hi) - x(lo))} height={rowHeight} fill={`color-mix(in oklab, ${colOf(k)} 8%, transparent)`} />
                  <path d={d} fill={`color-mix(in oklab, ${colOf(k)} 30%, transparent)`} />
                  <path d={d} fill={colOf(k)} clipPath={`url(#ih-in-${k})`} opacity={0.85} />
                  <line x1={PAD.l} x2={PAD.l + iw} y1={y0} y2={y0} stroke="var(--outline)" />
                  <circle cx={PAD.l + iw + 19} cy={rowY(k) + 12} r={4} fill={colOf(k)} />
                  <text x={PAD.l + iw + 28} y={rowY(k) + 12} dy="0.35em" className="fill-foreground text-[0.75rem] font-[600]">
                    {c.name}
                  </text>
                  <text x={PAD.l + iw + 14} y={rowY(k) + 31} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {`${fmt(lo)} to ${fmt(hi)}`}
                  </text>
                  <text x={PAD.l + iw + 14} y={rowY(k) + 48} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {`${share(below)} below`}
                  </text>
                  <text x={PAD.l + iw + 14} y={rowY(k) + 65} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {`${share(above)} above`}
                  </text>
                </g>
              )
            })}
            {ticks.map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={total - PAD.b} y2={total - PAD.b + 5} stroke="var(--outline)" />
                <text x={x(v)} y={total - PAD.b + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {fmt(v)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={total - 6} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {log ? `${axisLabel} (pixels, log)` : `${axisLabel} (pixels)`}
            </text>
            {hover &&
              (() => {
                const { k, b } = hover
                const from = (b / bins) * top
                const to = ((b + 1) / bins) * top
                const n = hists[k][b]
                const text = `${fmt(from)} to ${fmt(to)}: ${n.toLocaleString("en-US")} px`
                const tw = text.length * 6.6 + 24
                const cx = PAD.l + (b + 0.5) * (iw / bins)
                const tx = Math.min(PAD.l + iw - tw, Math.max(PAD.l, cx - tw / 2))
                const ty = rowY(k) - 30
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={rowY(k)} y2={rowY(k) + rowHeight} stroke="var(--outline)" />
                    <rect x={tx} y={Math.max(0, ty)} width={tw} height={24} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + tw / 2} y={Math.max(0, ty) + 12} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
        {width > 0 &&
          channels.map((c, k) =>
            ([0, 1] as const).map((end) => {
              const v = (ranges[k] ?? autos[k])[end]
              const name = `${c.name} display ${end ? "maximum" : "minimum"}`
              const big = Math.max(1, Math.round(top / 100))
              return (
                <div
                  key={`${c.name}-${end}`}
                  role="slider"
                  tabIndex={0}
                  aria-label={name}
                  aria-valuemin={0}
                  aria-valuemax={top}
                  aria-valuenow={v}
                  aria-valuetext={fmt(v)}
                  className="absolute -translate-x-1/2 cursor-ew-resize touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  style={{ left: x(v), top: rowY(k) + rowHeight / 2 - 16, width: 12, height: 32, background: colOf(k), boxShadow: "0 0 0 2px var(--background)" }}
                  onPointerDown={(ev) => {
                    ev.preventDefault()
                    ;(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId)
                    ;(ev.currentTarget as HTMLElement).focus()
                    dragging.current = { k, end }
                  }}
                  onPointerMove={(ev) => {
                    if (dragging.current?.k === k && dragging.current.end === end) move(k, end, valueAt(ev.clientX))
                  }}
                  onPointerUp={() => (dragging.current = null)}
                  onKeyDown={(ev) => {
                    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[ev.key]
                    if (d == null) return
                    ev.preventDefault()
                    move(k, end, Math.max(0, Math.min(top, v + d * big)))
                  }}
                >
                  <span className="absolute inset-x-[4px] inset-y-[9px] rounded-full bg-background/70" />
                </div>
              )
            })
          )}
      </div>
    </div>
  )
}

export { IntensityHistogram, type IntensityHistogramProps }
