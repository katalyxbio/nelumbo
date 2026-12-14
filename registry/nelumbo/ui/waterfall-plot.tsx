"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Waterfall Plot
 *
 * Each patient's best change in tumour size from baseline, one bar each,
 * sorted from the most growth to the most shrinkage, in the chart family's
 * language:
 *
 * - Bars in the colour of the patient's response, rounded at their far end,
 *   growth above the line and shrinkage below it.
 * - The RECIST thresholds as dashed lines with a pill each (+20% and −30% by
 *   default), the value axis on the right, no grid. A bar past `cap` is cut
 *   there and marked with an arrow, so one large growth does not flatten the
 *   rest.
 * - A chip per response with its count and share; pointing at a chip lights
 *   its bars. Pointing at a bar names the patient; `selectable` walks the
 *   bars with the arrows and `onActiveChange` gets the one in focus.
 *
 *   <WaterfallPlot patients={[{ id: "P1", change: -0.42, response: "partial" }]} />
 *
 * Helpers: `lesionResponse` reads a series of measurements (baseline first)
 * into its best change, first response, first progression and RECIST-style
 * category; Spider Plot and Swimmer Plot use the same categories.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type TumorResponse = "complete" | "partial" | "stable" | "progressive"
export const RESPONSES: Record<TumorResponse, { label: string; color: Color }> = {
  complete: { label: "Complete", color: "blue" },
  partial: { label: "Partial", color: "green" },
  stable: { label: "Stable", color: "amber" },
  progressive: { label: "Progressed", color: "red" },
}
export const RESPONSE_ORDER: TumorResponse[] = ["complete", "partial", "stable", "progressive"]

export type LesionResponse = {
  baseline: number
  /** Best (lowest) change from baseline after it, as a fraction: −0.42 is 42% smaller. */
  best: number
  /** Last measurement's change from baseline. */
  last: number
  /** Time of the first measurement at least `shrink` below baseline. */
  responseAt?: number
  /** Time of the first measurement at least `grow` above the smallest so far (and 5 units more). */
  progressionAt?: number
  /** Time the lesion first measured 0. */
  goneAt?: number
  /** Time of the last measurement. */
  end: number
  response: TumorResponse
}

/**
 * RECIST 1.1's rules applied to one series of sizes (`[time, size]`, the
 * baseline first): shrinking by `shrink` (30%) from baseline is a response,
 * growing by `grow` (20%) and at least `minGrowth` (5 mm) over the smallest
 * size so far is progression, and a size of 0 is a complete response. The
 * category is the best reached before any progression.
 */
export function lesionResponse(series: [number, number][], { shrink = 0.3, grow = 0.2, minGrowth = 5 } = {}): LesionResponse {
  const [[, b], ...after] = series
  let best = Infinity
  let nadir = b
  let responseAt: number | undefined
  let progressionAt: number | undefined
  let goneAt: number | undefined
  let response: TumorResponse = "stable"
  for (const [t, v] of after) {
    const c = (v - b) / b
    best = Math.min(best, c)
    if (progressionAt == null && v >= nadir * (1 + grow) && v - nadir >= minGrowth) {
      progressionAt = t
      if (responseAt == null) response = "progressive"
    }
    if (progressionAt == null) {
      if (v === 0 && goneAt == null) goneAt = t
      if (c <= -shrink && responseAt == null) responseAt = t
      if (v === 0) response = "complete"
      else if (c <= -shrink && response !== "complete") response = "partial"
    }
    nadir = Math.min(nadir, v)
  }
  const lastV = after.length ? after[after.length - 1][1] : b
  return {
    baseline: b,
    best: Number.isFinite(best) ? best : 0,
    last: (lastV - b) / b,
    responseAt,
    progressionAt,
    goneAt,
    end: after.length ? after[after.length - 1][0] : 0,
    response,
  }
}

export type WaterfallPatient = {
  id: string
  /** Best change from baseline as a fraction (−0.3 = 30% smaller). */
  change: number
  response?: TumorResponse
  /** Extra line in the tooltip. */
  note?: string
}
export type WaterfallFocus = (WaterfallPatient & { rank: number }) | null

type WaterfallPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  patients: WaterfallPatient[]
  /** Dashed lines, as fractions. */
  thresholds?: number[]
  /** Bars beyond this growth are cut and marked. */
  cap?: number
  /** One colour for every bar when no responses are given. */
  color?: Color
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: WaterfallFocus) => void
}

const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v * 100))}%`

function WaterfallPlot({
  patients,
  thresholds = [0.2, -0.3],
  cap = 1,
  color = "blue",
  height = 280,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: WaterfallPlotProps) {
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

  const sorted = React.useMemo(() => [...patients].sort((a, b) => b.change - a.change), [patients])
  const n = sorted.length
  const colOf = (p: WaterfallPatient) => `var(--${p.response ? RESPONSES[p.response].color : color})`
  const hi = Math.min(cap, Math.max(0.25, ...sorted.map((p) => p.change)))
  const yHi = Math.ceil(hi / 0.25 - 1e-9) * 0.25
  const yLo = -1
  const capped = sorted.some((p) => p.change > yHi)
  const PAD = { l: 4, r: 52, t: capped ? 38 : 26, b: 30 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const y = (v: number) => PAD.t + ((yHi - v) / (yHi - yLo)) * ih
  const slot = iw / Math.max(1, n)
  const gap = slot > 6 ? Math.min(3, slot * 0.25) : slot > 3 ? 1 : 0
  const bw = Math.max(0.5, slot - gap)

  const [hover, setHover] = React.useState<{ i: number | null; r: TumorResponse | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeR = hover?.r ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : { ...sorted[active], rank: active + 1 })
  }, [active, sorted])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < PAD.t - 8 || my > PAD.t + ih + 8) return null
    return { i: Math.min(n - 1, Math.floor((mx - PAD.l) / slot)), r: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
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

  const counts = RESPONSE_ORDER.map((r) => ({ r, n: sorted.filter((p) => p.response === r).length })).filter((c) => c.n > 0)
  const label =
    ariaLabel ??
    `Waterfall of ${n} patients' best change from baseline${counts.length ? `: ${counts.map((c) => `${c.n} ${RESPONSES[c.r].label.toLowerCase()}`).join(", ")}` : ""}`
  const ticks: number[] = []
  for (let v = yLo; v <= yHi + 1e-9; v += 0.5) ticks.push(+v.toFixed(2))

  return (
    <div data-slot="waterfall-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuetext": active != null ? `${sorted[active].id}: ${pct(sorted[active].change)}` : label,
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
            <text x={PAD.l} y={PAD.t - (capped ? 24 : 12)} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Best change from baseline
            </text>
            {ticks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {pct(v)}
              </text>
            ))}
            {sorted.map((p, i) => {
              const v = Math.max(yLo, Math.min(yHi, p.change))
              const x0 = PAD.l + i * slot + gap / 2
              const y0 = y(0)
              const y1 = y(v)
              const h = Math.abs(y1 - y0)
              const r = Math.min(bw / 2, h, 4)
              const up = v >= 0
              const d =
                h < 0.5
                  ? `M${x0} ${y0 - 0.75}h${bw}v1.5h${-bw}Z`
                  : up
                    ? `M${x0} ${y0}V${y1 + r}Q${x0} ${y1} ${x0 + r} ${y1}H${x0 + bw - r}Q${x0 + bw} ${y1} ${x0 + bw} ${y1 + r}V${y0}Z`
                    : `M${x0} ${y0}V${y1 - r}Q${x0} ${y1} ${x0 + r} ${y1}H${x0 + bw - r}Q${x0 + bw} ${y1} ${x0 + bw} ${y1 - r}V${y0}Z`
              const dim = (activeR != null && p.response !== activeR) || (active != null && active !== i)
              return (
                <g key={p.id} opacity={dim ? (activeR != null ? 0.18 : 0.45) : 1}>
                  <path d={d} fill={colOf(p)} />
                  {p.change > yHi && (
                    <path d={`M${x0 + bw / 2 - 4} ${y(yHi) - 3}l4 -6l4 6Z`} fill={colOf(p)} />
                  )}
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {thresholds.map((t) => {
              const ty = y(t)
              const txt = pct(t)
              const w = txt.length * 7 + 14
              return (
                <g key={t}>
                  <line x1={PAD.l} x2={PAD.l + iw} y1={ty} y2={ty} stroke="var(--outline)" strokeDasharray="3 4" />
                  <rect x={PAD.l + 2} y={ty - 10} width={w} height={20} rx={10} fill="var(--background)" stroke="var(--outline-variant)" />
                  <text x={PAD.l + 2 + w / 2} y={ty} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {txt}
                  </text>
                </g>
              )
            })}
            <text x={PAD.l + iw} y={total - 6} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`${n} patients, from most growth to most shrinkage`}
            </text>
            {active != null &&
              (() => {
                const p = sorted[active]
                const cx = PAD.l + active * slot + slot / 2
                const lines = [p.response ? RESPONSES[p.response].label : null, p.note].filter(Boolean) as string[]
                const tw = Math.max(140, p.id.length * 7 + 80, ...lines.map((l) => l.length * 6.6 + 24))
                const th = 30 + lines.length * 18
                const tx = cx + 12 + tw > PAD.l + iw ? cx - 12 - tw : cx + 12
                const ty = p.change >= 0 ? y(0) + 12 : PAD.t + 8
                return (
                  <g>
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {p.id}
                    </text>
                    <text x={tx + tw - 12} y={ty + 19} textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {pct(p.change)}
                    </text>
                    {lines.map((l, k) => (
                      <g key={k}>
                        {k === 0 && p.response && <circle cx={tx + 16} cy={ty + 36} r={4} fill={colOf(p)} />}
                        <text x={tx + (k === 0 && p.response ? 26 : 12)} y={ty + 36 + k * 18} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)" opacity={k ? 0.75 : 1}>
                          {l}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && counts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {counts.map(({ r, n: k }) => (
            <span
              key={r}
              onPointerEnter={() => setHover({ i: null, r })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeR != null && activeR !== r && "opacity-45")}
              style={{ background: `color-mix(in oklab, var(--${RESPONSES[r].color}) ${activeR === r ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: `var(--${RESPONSES[r].color})` }} />
              {RESPONSES[r].label}
              <span className="text-muted-foreground tabular-nums">{`${k}, ${Math.round((k / n) * 100)}%`}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { WaterfallPlot, type WaterfallPlotProps }
