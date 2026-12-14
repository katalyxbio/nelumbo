"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Base Quality Plot
 *
 * Phred quality along the read, FastQC's "per base sequence quality", in the
 * chart family's language:
 *
 * - Each read's spread at every position as two soft bands (10th to 90th
 *   percentile, then the quartiles), its median as a line and its mean as a
 *   dashed one, so a hundred positions read as one shape rather than a
 *   hundred boxes.
 * - The usual zones behind it, pale: good from Q28, reasonable from Q20,
 *   poor below, each named at the left; the value axis on the right, no grid.
 * - Pointing at the plot lists every read's values at that position; a
 *   read's chip lights it and pales the rest. `selectable` walks the
 *   positions with the arrows and `onActiveChange` gets the one in focus.
 *
 *   <BaseQualityPlot reads={[{ name: "Read 1", positions: qualityStats(counts) }]} />
 *
 * Helpers: `qualityStats` turns per-position counts of each quality score
 * into the mean and percentiles, the way FastQC computes them.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "orange", "purple", "cyan"]

export type QualityPosition = { mean: number; p10: number; q1: number; median: number; q3: number; p90: number }
export type QualityRead = { name: string; positions: QualityPosition[]; color?: Color }
export type QualityFocus = { position: number; values: { name: string; stats: QualityPosition }[] } | null

/**
 * `counts[position][q]` is how many reads have quality q at that position.
 * A percentile is the first score at which the running count reaches that
 * share of the total, as in FastQC.
 */
export function qualityStats(counts: number[][]): QualityPosition[] {
  return counts.map((row) => {
    const total = row.reduce((a, b) => a + b, 0) || 1
    const at = (p: number) => {
      let cum = 0
      for (let q = 0; q < row.length; q++) {
        cum += row[q]
        if (cum >= (total * p) / 100) return q
      }
      return row.length - 1
    }
    const mean = row.reduce((s, k, q) => s + k * q, 0) / total
    return { mean, p10: at(10), q1: at(25), median: at(50), q3: at(75), p90: at(90) }
  })
}

type BaseQualityPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  reads: QualityRead[]
  /** Quality where "reasonable" and "good" begin. */
  zones?: [number, number]
  /** Top of the value axis. */
  max?: number
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: QualityFocus) => void
}

function BaseQualityPlot({
  reads,
  zones = [20, 28],
  max = 41,
  height = 260,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: BaseQualityPlotProps) {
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

  const colOf = (i: number) => `var(--${reads[i].color ?? HUES[i % HUES.length]})`
  const n = Math.max(...reads.map((r) => r.positions.length))
  const PAD = { l: 4, r: 40, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const x = (i: number) => PAD.l + ((i + 0.5) / n) * iw
  const y = (q: number) => PAD.t + ih - (Math.max(0, Math.min(max, q)) / max) * ih

  const [hover, setHover] = React.useState<{ i: number | null; r: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeR = hover?.r ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ position: active + 1, values: reads.filter((r) => r.positions[active]).map((r) => ({ name: r.name, stats: r.positions[active] })) })
  }, [active, reads])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < PAD.t - 8 || my > PAD.t + ih + 8) return null
    return { i: Math.max(0, Math.min(n - 1, Math.floor(((mx - PAD.l) / iw) * n))), r: null }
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

  const band = (pos: QualityPosition[], lo: keyof QualityPosition, hi: keyof QualityPosition) => {
    const up = pos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[hi]).toFixed(1)}`).join("")
    const down = pos
      .map((p, i) => [x(i), y(p[lo])] as const)
      .reverse()
      .map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`)
      .join("")
    return `${up}${down}Z`
  }
  const line = (pos: QualityPosition[], k: keyof QualityPosition) => pos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("")
  // the first position where a read's median falls below the good zone
  const firstPoor = reads.map((r) => r.positions.findIndex((p) => p.median < zones[1]))
  const label =
    ariaLabel ??
    `Base quality along ${n} positions: ${reads.map((r, i) => (firstPoor[i] >= 0 ? `${r.name} median below Q${zones[1]} from position ${firstPoor[i] + 1}` : `${r.name} good throughout`)).join("; ")}`
  const pStep = [10, 25, 50, 100, 250].find((s) => n / s <= 8) ?? 500
  const pTicks = [1]
  for (let p = pStep; p <= n; p += pStep) pTicks.push(p)
  const zoneRows: [number, number, Color, string][] = [
    [zones[1], max, "green", "Good"],
    [zones[0], zones[1], "amber", "Reasonable"],
    [0, zones[0], "red", "Poor"],
  ]

  return (
    <div data-slot="base-quality-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemin": 1,
              "aria-valuemax": n,
              "aria-valuenow": cursor + 1,
              "aria-valuetext":
                active != null ? `Position ${active + 1}: ${reads.map((r) => `${r.name} median Q${r.positions[active]?.median ?? "–"}`).join(", ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.i ?? null)
                if (h?.i != null) setCursor(h.i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Phred quality
            </text>
            {zoneRows.map(([lo, hi, c, name]) => (
              <g key={name}>
                <rect x={PAD.l} y={y(hi)} width={iw} height={y(lo) - y(hi)} fill={`color-mix(in oklab, var(--${c}) 7%, transparent)`} />
                <text x={PAD.l + 10} y={y(hi) + 15} className="text-[0.6875rem] font-[600]" fill={`color-mix(in oklab, var(--${c}) 80%, var(--foreground))`} opacity={0.8}>
                  {name}
                </text>
              </g>
            ))}
            {[0, zones[0], zones[1], max].map((q) => (
              <text key={q} x={PAD.l + iw + 10} y={y(q)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {q}
              </text>
            ))}
            {reads.map((r, ri) => {
              const dim = activeR != null && activeR !== ri
              return (
                <g key={r.name} opacity={dim ? 0.15 : 1}>
                  <path d={band(r.positions, "p10", "p90")} fill={`color-mix(in oklab, ${colOf(ri)} 16%, transparent)`} />
                  <path d={band(r.positions, "q1", "q3")} fill={`color-mix(in oklab, ${colOf(ri)} 30%, transparent)`} />
                  <path d={line(r.positions, "mean")} fill="none" stroke={colOf(ri)} strokeWidth={1.25} strokeDasharray="4 3" />
                  <path d={line(r.positions, "median")} fill="none" stroke={colOf(ri)} strokeWidth={2} strokeLinejoin="round" />
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {pTicks.map((p) => (
              <g key={p}>
                <line x1={x(p - 1)} x2={x(p - 1)} y1={y(0)} y2={y(0) + 5} stroke="var(--outline)" />
                <text x={x(p - 1)} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {p}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(0) + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Position in read (bp)
            </text>
            {active != null &&
              (() => {
                const cx = x(active)
                const shown = reads.map((r, i) => ({ r, i })).filter(({ r }) => r.positions[active])
                const tw = 232
                const th = 30 + shown.length * 36
                const tx = cx + 14 + tw > PAD.l + iw ? cx - 14 - tw : cx + 14
                const ty = PAD.t + ih - th - 8
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(0)} stroke="var(--outline)" />
                    {shown.map(({ r, i }) => (
                      <circle key={r.name} cx={cx} cy={y(r.positions[active].median)} r={4} fill={colOf(i)} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {`Position ${active + 1}`}
                    </text>
                    {shown.map(({ r, i }, k) => {
                      const s = r.positions[active]
                      return (
                        <g key={r.name}>
                          <circle cx={tx + 17} cy={ty + 38 + k * 36} r={4} fill={colOf(i)} />
                          <text x={tx + 28} y={ty + 38 + k * 36} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                            {r.name}
                          </text>
                          <text x={tx + tw - 12} y={ty + 38 + k * 36} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                            {`median ${s.median}, mean ${s.mean.toFixed(1)}`}
                          </text>
                          <text x={tx + 28} y={ty + 55 + k * 36} dy="0.35em" className="text-[0.6875rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.7}>
                            {`quartiles ${s.q1} to ${s.q3}, 10 to 90% ${s.p10} to ${s.p90}`}
                          </text>
                        </g>
                      )
                    })}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {reads.map((r, i) => (
            <span
              key={r.name}
              onPointerEnter={() => setHover({ i: null, r: i })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeR != null && activeR !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeR === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {r.name}
              <span className="text-muted-foreground tabular-nums">{firstPoor[i] >= 0 ? `median below Q${zones[1]} from ${firstPoor[i] + 1} bp` : `Q${zones[1]}+ throughout`}</span>
            </span>
          ))}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
            Line median, dashes mean, bands quartiles and 10 to 90%
          </span>
        </div>
      )}
    </div>
  )
}

export { BaseQualityPlot, type BaseQualityPlotProps }
