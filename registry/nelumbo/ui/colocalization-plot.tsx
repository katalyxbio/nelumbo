"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Colocalization Plot
 *
 * How two fluorescence channels share pixels, the scatter colocalization is
 * judged from, in the chart family's language:
 *
 * - Every pixel as a point of channel A against channel B, binned into
 *   rounded squares whose depth follows the log of the count, so a dense
 *   diagonal reads at a glance and a pair of axes-hugging arms means the
 *   channels avoid each other.
 * - The regression line and the Costes thresholds (the intensities below
 *   which the two channels stop correlating) dashed across the field, the
 *   quadrant both channels are above shaded.
 * - Pearson's r and the thresholded Manders coefficients in pills; the value
 *   axis on the right, no grid.
 * - Pointing at a bin says its intensity ranges and its pixel count;
 *   `selectable` walks the bins and `onActiveChange` gets the one in focus.
 *
 *   <ColocalizationPlot result={colocalization(red, green)} channels={["Actin", "WGA"]} />
 *
 * Helpers: `colocalization` (two channels' pixels to Pearson, Costes
 * thresholds, Manders tM1 and tM2 and the 2D histogram) and `pearson`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ColocalizationResult = {
  /** Pearson's r over every pixel. */
  pearson: number
  /** Pearson's r over pixels above both thresholds. */
  pearsonAbove: number
  /** Costes thresholds, in each channel's units; NaN when the channels do not correlate. */
  thresholds: [number, number]
  /** Thresholded Manders: A's signal where B is above its threshold, and the reverse (Coloc 2's tM1, tM2). */
  m1: number
  m2: number
  /** Regression of B on A: b = slope a + intercept. */
  slope: number
  intercept: number
  /** Counts, rows are B bins (low to high), columns A bins. */
  histogram: number[][]
  /** Upper ends of the histogram's ranges. */
  max: [number, number]
  pixels: number
}
export type ColocalizationFocus = { a: [number, number]; b: [number, number]; count: number } | null

/** Pearson's correlation of two equal-length arrays. */
export function pearson(a: ArrayLike<number>, b: ArrayLike<number>, keep?: (i: number) => boolean) {
  let n = 0
  let sa = 0
  let sb = 0
  for (let i = 0; i < a.length; i++) {
    if (keep && !keep(i)) continue
    n++
    sa += a[i]
    sb += b[i]
  }
  if (n < 3) return 0
  const ma = sa / n
  const mb = sb / n
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < a.length; i++) {
    if (keep && !keep(i)) continue
    const x = a[i] - ma
    const y = b[i] - mb
    num += x * y
    da += x * x
    db += y * y
  }
  return da && db ? num / Math.sqrt(da * db) : 0
}

/**
 * Colocalization of two channels' pixels (same order, same length): Pearson,
 * Costes' automatic thresholds (lowered along the orthogonal regression line
 * until the pixels below both stop correlating), thresholded Manders and a
 * `bins` × `bins` histogram.
 */
export function colocalization(a: ArrayLike<number>, b: ArrayLike<number>, bins = 64): ColocalizationResult {
  const n = a.length
  let ma = 0
  let mb = 0
  let maxA = 0
  let maxB = 0
  for (let i = 0; i < n; i++) {
    ma += a[i]
    mb += b[i]
    if (a[i] > maxA) maxA = a[i]
    if (b[i] > maxB) maxB = b[i]
  }
  ma /= n
  mb /= n
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma
    const y = b[i] - mb
    sxx += x * x
    syy += y * y
    sxy += x * y
  }
  // orthogonal (Deming, equal variances) regression, as Costes does
  const slope = sxy ? (syy - sxx + Math.sqrt((syy - sxx) ** 2 + 4 * sxy * sxy)) / (2 * sxy) : 0
  const intercept = mb - slope * ma
  const r = pearson(a, b)

  // lower A's threshold step by step; B's follows the line. Channels that do
  // not correlate at all have no Costes thresholds: NaN, and Manders of 0.
  let ta = r > 0 && slope > 0 ? maxA : NaN
  let tb = slope * ta + intercept
  const steps = 200
  for (let k = steps; k >= 0 && Number.isFinite(ta); k--) {
    const t = (maxA * k) / steps
    const u = slope * t + intercept
    const below = pearson(a, b, (i) => a[i] < t && b[i] < u)
    ta = t
    tb = u
    if (below <= 0) break
  }
  if (Number.isFinite(tb)) tb = Math.max(0, tb)
  let num1 = 0
  let den1 = 0
  let num2 = 0
  let den2 = 0
  for (let i = 0; i < n; i++) {
    if (a[i] > ta) {
      den1 += a[i]
      if (b[i] > tb) num1 += a[i]
    }
    if (b[i] > tb) {
      den2 += b[i]
      if (a[i] > ta) num2 += b[i]
    }
  }
  const histogram = Array.from({ length: bins }, () => new Array(bins).fill(0))
  for (let i = 0; i < n; i++) {
    const x = Math.min(bins - 1, Math.floor((a[i] / (maxA || 1)) * bins))
    const y = Math.min(bins - 1, Math.floor((b[i] / (maxB || 1)) * bins))
    histogram[y][x]++
  }
  return {
    pearson: r,
    pearsonAbove: Number.isFinite(ta) ? pearson(a, b, (i) => a[i] > ta && b[i] > tb) : NaN,
    thresholds: [ta, tb],
    m1: den1 ? num1 / den1 : 0,
    m2: den2 ? num2 / den2 : 0,
    slope,
    intercept,
    histogram,
    max: [maxA, maxB],
    pixels: n,
  }
}

type ColocalizationPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  result: ColocalizationResult
  /** Names of channel A (x) and B (y). */
  channels?: [string, string]
  /** Hues of A and B, for the axes and the pills. */
  colors?: [Color, Color]
  /** Hue of the density. */
  color?: Color
  /** Side of the square plot, px; default fits the width up to 440. */
  size?: number
  showThresholds?: boolean
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: ColocalizationFocus) => void
}

function ColocalizationPlot({
  result,
  channels = ["Channel A", "Channel B"],
  colors = ["green", "pink"],
  color = "purple",
  size,
  showThresholds = true,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ColocalizationPlotProps) {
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

  const H = result.histogram
  const nb = H.length
  const PAD = { l: 4, r: 56, t: 24, b: 44 }
  const side = Math.max(120, Math.min(size ?? 440, width - PAD.l - PAD.r))
  const total = PAD.t + side + PAD.b
  const cell = side / nb
  const [maxA, maxB] = result.max
  const x = (v: number) => PAD.l + (v / (maxA || 1)) * side
  const y = (v: number) => PAD.t + side - (v / (maxB || 1)) * side
  const peak = Math.max(1, ...H.flat())
  const depth = (c: number) => (c ? 12 + 88 * (Math.log1p(c) / Math.log1p(peak)) : 0)
  const hue = `var(--${color})`

  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([Math.floor(nb / 2), Math.floor(nb / 2)])
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const range = (k: number, max: number): [number, number] => [(k * max) / nb, ((k + 1) * max) / nb]
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (!active) return cb.current?.(null)
    const [r, c] = active
    cb.current?.({ a: range(c, maxA), b: range(r, maxB), count: H[r][c] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], result])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const c = Math.floor((ev.clientX - b.left - PAD.l) / cell)
    const r = nb - 1 - Math.floor((ev.clientY - b.top - PAD.t) / cell)
    return r >= 0 && c >= 0 && r < nb && c < nb ? [r, c] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [r, c] = cursor
    if (ev.key === "ArrowRight") c = Math.min(nb - 1, c + 1)
    else if (ev.key === "ArrowLeft") c = Math.max(0, c - 1)
    else if (ev.key === "ArrowUp") r = Math.min(nb - 1, r + 1)
    else if (ev.key === "ArrowDown") r = Math.max(0, r - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([r, c])
    setSelected([r, c])
  }

  const nice = (max: number) => {
    const st = [1, 2, 2.5, 5].map((m) => m * 10 ** Math.floor(Math.log10(max / 4))).find((s) => max / s <= 5) ?? 10 ** Math.ceil(Math.log10(max / 4))
    const out: number[] = []
    for (let v = 0; v <= max + 1e-9; v += st) out.push(+v.toPrecision(6))
    return out
  }
  // ranges in the tooltip keep their digits, so neighbouring bins differ
  const exact = (v: number) => (v >= 100 ? Math.round(v).toLocaleString("en-US") : `${+v.toPrecision(3)}`)
  const fmt = (v: number) => (v >= 10000 ? `${+(v / 1000).toFixed(0)}k` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toPrecision(3)}`)
  const [ta, tb] = result.thresholds
  const thr = showThresholds && Number.isFinite(ta) && Number.isFinite(tb)
  const label =
    ariaLabel ??
    `Colocalization of ${channels[0]} and ${channels[1]} over ${result.pixels.toLocaleString("en-US")} pixels: Pearson ${result.pearson.toFixed(2)}, ${Number.isFinite(ta) ? `Costes thresholds ${fmt(ta)} and ${fmt(tb)}, tM1 ${result.m1.toFixed(2)}, tM2 ${result.m2.toFixed(2)}` : "no Costes thresholds"}`
  const pill = (px: number, py: number, text: string, tone: string) => {
    const w = text.length * 6.7 + 18
    return (
      <g>
        <rect x={px} y={py - 11} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${tone} 18%, var(--background))`} />
        <text x={px + w / 2} y={py} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
          {text}
        </text>
      </g>
    )
  }

  return (
    <div data-slot="colocalization-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": nb * nb - 1,
              "aria-valuenow": cursor[0] * nb + cursor[1],
              "aria-valuetext": active
                ? `${channels[0]} ${exact(range(active[1], maxA)[0])} to ${exact(range(active[1], maxA)[1])}, ${channels[1]} ${exact(range(active[0], maxB)[0])} to ${exact(range(active[0], maxB)[1])}: ${H[active[0]][active[1]]} pixels`
                : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h)
                if (h) setCursor(h)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              <clipPath id={`coloc-${channels.join("-").replace(/\W/g, "")}`}>
                <rect x={PAD.l} y={PAD.t} width={side} height={side} rx={14} />
              </clipPath>
            </defs>
            <rect x={PAD.l} y={PAD.t} width={side} height={side} rx={14} fill="var(--surface-container)" />
            <g clipPath={`url(#coloc-${channels.join("-").replace(/\W/g, "")})`}>
              {thr && <rect x={x(ta)} y={PAD.t} width={PAD.l + side - x(ta)} height={y(tb) - PAD.t} fill={`color-mix(in oklab, ${hue} 7%, transparent)`} />}
              {H.map((row, r) =>
                row.map((c, k) =>
                  c ? (
                    <rect
                      key={`${r}-${k}`}
                      x={PAD.l + k * cell + 0.5}
                      y={PAD.t + (nb - 1 - r) * cell + 0.5}
                      width={cell - 1}
                      height={cell - 1}
                      rx={Math.min(2.5, cell / 3)}
                      fill={`color-mix(in oklab, ${hue} ${depth(c).toFixed(0)}%, var(--surface-container))`}
                      opacity={active && (active[0] !== r || active[1] !== k) ? 0.75 : 1}
                    />
                  ) : null
                )
              )}
              <line x1={x(0)} y1={y(result.intercept)} x2={x(maxA)} y2={y(result.intercept + result.slope * maxA)} stroke="var(--foreground)" strokeOpacity={0.55} strokeWidth={1.25} />
              {thr && (
                <>
                  <line x1={x(ta)} x2={x(ta)} y1={PAD.t} y2={PAD.t + side} stroke="var(--foreground)" strokeOpacity={0.5} strokeDasharray="3 4" />
                  <line x1={PAD.l} x2={PAD.l + side} y1={y(tb)} y2={y(tb)} stroke="var(--foreground)" strokeOpacity={0.5} strokeDasharray="3 4" />
                </>
              )}
            </g>
            {active && (
              <rect
                x={PAD.l + active[1] * cell - 1}
                y={PAD.t + (nb - 1 - active[0]) * cell - 1}
                width={cell + 2}
                height={cell + 2}
                rx={Math.min(3.5, cell / 3 + 1)}
                fill="none"
                stroke="var(--foreground)"
                strokeWidth={1.5}
              />
            )}
            {nice(maxB).map((v) => (
              <text key={`y${v}`} x={PAD.l + side + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmt(v)}
              </text>
            ))}
            {nice(maxA).map((v) => (
              <text key={`x${v}`} x={x(v)} y={PAD.t + side + 18} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmt(v)}
              </text>
            ))}
            <text x={PAD.l} y={PAD.t - 10} className="text-[0.75rem] font-[600]" fill={`var(--${colors[1]})`}>
              {channels[1]}
            </text>
            <text x={PAD.l + side} y={PAD.t + side + 36} textAnchor="end" className="text-[0.75rem] font-[600]" fill={`var(--${colors[0]})`}>
              {channels[0]}
            </text>
            {thr && (() => {
              const text = `Costes ${fmt(ta)}, ${fmt(tb)}`
              const w = text.length * 6.4 + 16
              const px = Math.min(PAD.l + side - w - 8, x(ta) + 8)
              return (
                <g>
                  <rect x={px} y={PAD.t + 10} width={w} height={20} rx={10} fill="var(--surface-container-highest)" />
                  <text x={px + w / 2} y={PAD.t + 20} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {text}
                  </text>
                </g>
              )
            })()}
            {/* stats beside the square when there is room, else under the Costes pill */}
            {(() => {
              const sx = PAD.l + side + 56
              const room = width - sx >= 150
              const bx = room ? sx : PAD.l + 10
              const by = room ? PAD.t + 12 : PAD.t + side - 82
              return (
                <g>
                  {pill(bx, by, `Pearson r ${result.pearson.toFixed(2)}`, hue)}
                  {thr && pill(bx, by + 28, `tM1 ${result.m1.toFixed(2)}`, `var(--${colors[0]})`)}
                  {thr && pill(bx, by + 56, `tM2 ${result.m2.toFixed(2)}`, `var(--${colors[1]})`)}
                </g>
              )
            })()}
            {hover &&
              (() => {
                const [r, c] = hover
                const ar = range(c, maxA)
                const br = range(r, maxB)
                const text = `${channels[0]} ${exact(ar[0])}–${exact(ar[1])}, ${channels[1]} ${exact(br[0])}–${exact(br[1])}: ${H[r][c].toLocaleString("en-US")} px`
                const w = text.length * 6.5 + 20
                const cx = PAD.l + (c + 1) * cell + 10
                const tx = cx + w > width ? PAD.l + c * cell - 10 - w : cx
                const ty = Math.max(0, PAD.t + (nb - 1 - r) * cell - 6)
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
      {legend && (
        <div className="flex flex-wrap gap-1.5 text-[0.75rem]">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
            <span className="h-2.5 w-6 rounded-full" style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${hue} 12%, var(--surface-container)), ${hue})` }} />
            Pixels per bin, log
          </span>
          {Number.isFinite(result.pearsonAbove) ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground tabular-nums">
              Above both thresholds
              <span className="text-muted-foreground">r {result.pearsonAbove.toFixed(2)}</span>
            </span>
          ) : (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
              No Costes thresholds
              <span className="text-muted-foreground">the channels do not correlate</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { ColocalizationPlot, type ColocalizationPlotProps }
