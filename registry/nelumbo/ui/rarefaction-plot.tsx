"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Rarefaction Plot
 *
 * How many taxa a sequencing run would have seen at each depth, a curve per
 * sample: the usual check that a community was sampled deeply enough, and
 * of where to rarefy.
 *
 * - A smooth line per sample on a depth axis (`xScale="log"` for a log one), colored by its group
 *   (body site, soil, ocean…), the value axis on the right; a curve that
 *   has flattened was sampled deeply, one still climbing was not.
 * - A dot at each curve's end, and `depth` marks the depth the samples are
 *   rarefied to with a dotted line and a pill.
 * - Pointing at a curve lights it and dims the rest, naming it with its
 *   value at the rarefaction depth and at its own; `selectable` walks the
 *   curves with the arrows and `onActiveChange` gets them.
 * - Chips name the groups, counting their samples; pointing at one lights
 *   its curves.
 *
 *   <RarefactionPlot curves={curves} depth={50000} />
 *
 * Helper: `expectedTaxa` (the exact expected number of taxa in a random
 * subsample of a count vector, without replacement).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type RarefactionCurve = { id: string; group?: string; points: [number, number][] }
export type RarefactionFocus = { id: string; group?: string; at?: number; final: number; depth: number } | null

const HUES: Color[] = ["amber", "pink", "purple", "orange", "cyan", "blue", "green", "red"]

function lgamma(x: number): number {
  // Lanczos
  const g = 7
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  x -= 1
  let a = c[0]
  const t = x + g + 0.5
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}
const lchoose = (n: number, k: number) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1)

/** The expected number of taxa seen in a random subsample of `n` reads from a vector of counts. */
export function expectedTaxa(counts: number[], n: number) {
  const N = counts.reduce((s, c) => s + c, 0)
  if (n >= N) return counts.filter((c) => c > 0).length
  let s = 0
  for (const c of counts) {
    if (c <= 0) continue
    s += N - c >= n ? 1 - Math.exp(lchoose(N - c, n) - lchoose(N, n)) : 1
  }
  return s
}

function smooth(p: [number, number][]) {
  if (p.length < 2) return ""
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i]
    const p1 = p[i]
    const p2 = p[i + 1]
    const p3 = p[i + 2] ?? p2
    // keep the curve monotone between its points
    const lo = Math.min(p1[1], p2[1])
    const hi = Math.max(p1[1], p2[1])
    const c1y = Math.max(lo, Math.min(hi, p1[1] + (p2[1] - p0[1]) / 6))
    const c2y = Math.max(lo, Math.min(hi, p2[1] - (p3[1] - p1[1]) / 6))
    d += `C${p1[0] + (p2[0] - p0[0]) / 6},${c1y} ${p2[0] - (p3[0] - p1[0]) / 6},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

type RarefactionPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  curves: RarefactionCurve[]
  /** The depth samples are rarefied to: a dotted line. */
  depth?: number
  /** "linear" (default) or "log" across. */
  xScale?: "linear" | "log"
  /** Group colors, by name. Default: the groups in order from a fixed set of hues. */
  colors?: Record<string, Color>
  xLabel?: string
  yLabel?: string
  legend?: boolean
  /** Height in px. Default 340. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: RarefactionFocus) => void
}

const PAD = { l: 8, r: 48, t: 30, b: 40 }

function RarefactionPlot({
  curves,
  depth,
  xScale = "linear",
  colors,
  xLabel = "Reads sampled",
  yLabel = "Taxa observed",
  legend = true,
  height = 340,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: RarefactionPlotProps) {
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

  const groups = React.useMemo(() => [...new Set(curves.map((c) => c.group ?? ""))], [curves])
  const colorOf = (g?: string) => `var(--${colors?.[g ?? ""] ?? HUES[groups.indexOf(g ?? "") % HUES.length]})`

  const [x0, x1, ymax] = React.useMemo(() => {
    const xs = curves.flatMap((c) => c.points.map((p) => p[0])).filter((v) => v > 0)
    const lo = Math.min(...xs)
    const hi = Math.max(...xs)
    const ys = Math.max(...curves.flatMap((c) => c.points.map((p) => p[1])))
    const step = ys <= 100 ? 20 : ys <= 500 ? 100 : ys <= 1000 ? 200 : ys <= 3000 ? 500 : ys <= 8000 ? 1000 : 2000
    const mag = 10 ** Math.floor(Math.log10(hi))
    return xScale === "log"
      ? [10 ** Math.floor(Math.log10(lo)), 10 ** Math.ceil(Math.log10(hi)), Math.ceil(ys / step) * step]
      : [0, Math.ceil(hi / (mag / 2)) * (mag / 2), Math.ceil(ys / step) * step]
  }, [curves, xScale])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const log = xScale === "log"
  const sx = (v: number) => PAD.l + (log ? (Math.log10(Math.max(v, x0)) - Math.log10(x0)) / (Math.log10(x1) - Math.log10(x0)) : (v - x0) / (x1 - x0)) * iw
  const sy = (v: number) => PAD.t + ih - (v / ymax) * (ih - 6)

  const valueAt = (c: RarefactionCurve, x: number) => {
    const p = c.points
    if (x < p[0][0] || x > p[p.length - 1][0]) return undefined
    for (let i = 0; i < p.length - 1; i++)
      if (x >= p[i][0] && x <= p[i + 1][0]) {
        const t = log ? (Math.log(x) - Math.log(p[i][0])) / (Math.log(p[i + 1][0]) - Math.log(p[i][0])) : (x - p[i][0]) / (p[i + 1][0] - p[i][0])
        return p[i][1] + (p[i + 1][1] - p[i][1]) * t
      }
    return undefined
  }

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [hoverGroup, setHoverGroup] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): RarefactionFocus => {
    if (i == null || !curves[i]) return null
    const c = curves[i]
    const last = c.points[c.points.length - 1]
    return { id: c.id, group: c.group, at: depth != null ? valueAt(c, depth) : undefined, final: last[1], depth: last[0] }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, curves])

  // nearest curve to the pointer, by vertical distance at its x
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const u = (mx - PAD.l) / iw
    const x = log ? 10 ** (Math.log10(x0) + u * (Math.log10(x1) - Math.log10(x0))) : x0 + u * (x1 - x0)
    let best: number | null = null
    let bd = 16
    curves.forEach((c, i) => {
      const v = valueAt(c, x)
      if (v == null) return
      const d = Math.abs(sy(v) - my)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const order = React.useMemo(
    () => curves.map((_, i) => i).sort((a, b) => curves[a].points[curves[a].points.length - 1][1] - curves[b].points[curves[b].points.length - 1][1]),
    [curves],
  )
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const k = Math.max(0, order.indexOf(cursor))
    let next = cursor
    if (ev.key === "ArrowUp" || ev.key === "ArrowRight") next = order[Math.min(order.length - 1, k + 1)]
    else if (ev.key === "ArrowDown" || ev.key === "ArrowLeft") next = order[Math.max(0, k - 1)]
    else if (ev.key === "Home") next = order[0]
    else if (ev.key === "End") next = order[order.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const lit = (i: number) => (active != null ? i === active : hoverGroup != null ? (curves[i].group ?? "") === hoverGroup : true)
  const decades: number[] = []
  if (log) for (let d = Math.ceil(Math.log10(x0)); d <= Math.log10(x1); d++) decades.push(10 ** d)
  else {
    const xs = [1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5].find((q) => (x1 - x0) / q <= 6) ?? 1e6
    for (let v = x0; v <= x1 + 1e-9; v += xs) decades.push(v)
  }
  const yStep = ymax <= 100 ? 20 : ymax <= 500 ? 100 : ymax <= 1000 ? 200 : ymax <= 3000 ? 500 : ymax <= 8000 ? 1000 : 2000
  const yTicks: number[] = []
  for (let v = 0; v <= ymax; v += yStep) yTicks.push(v)
  const fmtX = (v: number) => (v >= 1e6 ? `${Math.round(v / 1e5) / 10}M` : v >= 1e3 ? `${Math.round(v / 100) / 10}k` : `${v}`)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<RarefactionFocus>) =>
    `${fo.id}${fo.at != null ? `  ${Math.round(fo.at).toLocaleString("en-US")} at ${fmtX(depth!)}` : ""}  ${Math.round(fo.final).toLocaleString("en-US")} at ${fmtX(fo.depth)}`
  const label = ariaLabel ?? `Rarefaction curves of ${curves.length} samples in ${groups.length} groups`

  return (
    <div data-slot="rarefaction-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": order.length,
              "aria-valuenow": Math.max(1, order.indexOf(cursor) + 1),
              "aria-valuetext": f ? say(f) : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t.toLocaleString("en-US")}
              </text>
            ))}
            {decades.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(0) + 5} y2={sy(0) + 9} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={sy(0) + 23} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {fmtX(t)}
                </text>
              </g>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            <text x={PAD.l + iw} y={height - 2} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xLabel}
            </text>
            {depth != null && (
              <g>
                <line x1={sx(depth)} x2={sx(depth)} y1={PAD.t - 4} y2={sy(0)} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
                <rect
                  x={sx(depth) - (fmtX(depth).length * 6.6 + 22) / 2}
                  y={PAD.t - 22}
                  width={fmtX(depth).length * 6.6 + 22}
                  height={20}
                  rx={10}
                  fill="var(--surface-container-high)"
                />
                <text x={sx(depth)} y={PAD.t - 12} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                  {fmtX(depth)}
                </text>
              </g>
            )}
            {/* unlit curves first, pale; lit ones on top */}
            {[false, true].map((on) =>
              curves.map((c, i) =>
                lit(i) !== on ? null : (
                  <g key={c.id} opacity={on ? 1 : 0.28}>
                    <path
                      d={smooth(c.points.map(([a, b]) => [sx(a), sy(b)] as [number, number]))}
                      fill="none"
                      stroke={colorOf(c.group)}
                      strokeWidth={active === i ? 3.5 : 2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx={sx(c.points[c.points.length - 1][0])} cy={sy(c.points[c.points.length - 1][1])} r={active === i ? 5 : 3.5} fill={colorOf(c.group)} />
                  </g>
                ),
              ),
            )}
            {active != null &&
              curves[active] &&
              (() => {
                const c = curves[active]
                const end = c.points[c.points.length - 1]
                const text = say(focusOf(active)!)
                const w = text.length * 6.5 + 18
                const cx = sx(end[0])
                const cy = sy(end[1])
                let lx = cx - w - 12
                if (lx < 0) lx = cx + 12
                return (
                  <g>
                    <circle cx={cx} cy={cy} r={9} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    {depth != null && valueAt(c, depth) != null && (
                      <circle cx={sx(depth)} cy={sy(valueAt(c, depth)!)} r={5.5} fill={colorOf(c.group)} stroke="var(--background)" strokeWidth={2} />
                    )}
                    <rect x={lx} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Groups" onPointerLeave={() => setHoverGroup(null)}>
          {groups.map((g) => (
            <span
              key={g}
              role="listitem"
              onPointerEnter={() => setHoverGroup(g)}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground"
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(g) }} />
              {g || "Samples"}
              <span className="tabular-nums text-muted-foreground">{curves.filter((c) => (c.group ?? "") === g).length}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { RarefactionPlot, type RarefactionPlotProps }
