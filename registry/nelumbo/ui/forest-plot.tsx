"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Forest Plot
 *
 * Effect sizes with their confidence intervals, one row each, in the
 * chart family's language:
 *
 * - Each estimate a rounded square sized by its weight, its interval a
 *   rounded bar, both in full colour; an interval running past the axis
 *   ends in an arrow.
 * - Pooled estimates as diamonds, softly rounded, on their own rows.
 * - The line of no effect (1 for a ratio, 0 for a difference) dashed, and
 *   which side favours what written under the axis.
 * - Names on the left, grouped under headings; the estimate and interval
 *   as text on the right, with the weight when given.
 * - Pointing at a row lights it; `selectable` walks the rows with the
 *   arrows and `onActiveChange` gets the one in focus.
 *
 *   <ForestPlot scale="ratio" rows={[{ label: "TCF7L2", estimate: 1.37, lo: 1.31, hi: 1.43 }]} />
 *
 * Helpers: `poolFixed` and `poolRandom` (inverse-variance and
 * DerSimonian–Laird pooled estimates, with I²).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ForestRow = {
  label: string
  estimate?: number
  lo?: number
  hi?: number
  /** Relative weight, in percent or any unit; sizes the square. */
  weight?: number
  /** A heading row (no estimate), or a pooled estimate drawn as a diamond. */
  kind?: "heading" | "summary"
  /** Small text after the label: a sample size, a subgroup. */
  note?: string
  color?: Color
}
export type ForestFocus = ForestRow | null

/** Pool estimates with their 95% intervals. Ratios are pooled on the log scale. */
function prep(rows: { estimate: number; lo: number; hi: number }[], ratio: boolean) {
  return rows.map((r) => {
    const e = ratio ? Math.log(r.estimate) : r.estimate
    const se = ((ratio ? Math.log(r.hi) - Math.log(r.lo) : r.hi - r.lo) / (2 * 1.959964)) || 1e-9
    return { e, v: se * se }
  })
}
function out(e: number, se: number, ratio: boolean) {
  const lo = e - 1.959964 * se
  const hi = e + 1.959964 * se
  return ratio ? { estimate: Math.exp(e), lo: Math.exp(lo), hi: Math.exp(hi) } : { estimate: e, lo, hi }
}

/** Inverse-variance fixed-effect pooling, with Cochran's Q and I². Weights in percent, in the rows' order. */
export function poolFixed(rows: { estimate: number; lo: number; hi: number }[], ratio = true) {
  const p = prep(rows, ratio)
  const w = p.map((x) => 1 / x.v)
  const W = w.reduce((a, b) => a + b, 0)
  const e = p.reduce((s, x, i) => s + w[i] * x.e, 0) / W
  const Q = p.reduce((s, x, i) => s + w[i] * (x.e - e) ** 2, 0)
  const df = rows.length - 1
  return { ...out(e, Math.sqrt(1 / W), ratio), weights: w.map((x) => (x / W) * 100), Q, i2: Q > df && Q > 0 ? (Q - df) / Q : 0 }
}

/** DerSimonian–Laird random-effects pooling, with τ² and I². Weights in percent, in the rows' order. */
export function poolRandom(rows: { estimate: number; lo: number; hi: number }[], ratio = true) {
  const p = prep(rows, ratio)
  const f = poolFixed(rows, ratio)
  const w = p.map((x) => 1 / x.v)
  const W = w.reduce((a, b) => a + b, 0)
  const W2 = w.reduce((a, b) => a + b * b, 0)
  const df = rows.length - 1
  const tau2 = Math.max(0, (f.Q - df) / (W - W2 / W))
  const ws = p.map((x) => 1 / (x.v + tau2))
  const Ws = ws.reduce((a, b) => a + b, 0)
  const e = p.reduce((s, x, i) => s + ws[i] * x.e, 0) / Ws
  return { ...out(e, Math.sqrt(1 / Ws), ratio), weights: ws.map((x) => (x / Ws) * 100), tau2, Q: f.Q, i2: f.i2 }
}

type ForestPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  rows: ForestRow[]
  /** "ratio" (odds, hazard, risk: a log axis, no effect at 1) or "difference" (a linear axis, no effect at 0). Default "ratio". */
  scale?: "ratio" | "difference"
  /** The axis's span; default from the intervals. */
  domain?: [number, number]
  /** What the estimates are, over the numbers column. Default "OR (95% CI)" or "Difference (95% CI)". */
  measure?: string
  /** What lies left and right of no effect, under the axis. */
  favours?: [string, string]
  color?: Color
  /** Decimals in the numbers column. Default 2. */
  decimals?: number
  selectable?: boolean
  onActiveChange?: (focus: ForestFocus) => void
}

const ROW = 30

function ForestPlot({
  rows,
  scale = "ratio",
  domain,
  measure,
  favours,
  color = "blue",
  decimals = 2,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ForestPlotProps) {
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

  const ratio = scale === "ratio"
  const nul = ratio ? 1 : 0
  const est = rows.filter((r) => r.kind !== "heading" && r.estimate != null)
  const [d0, d1] = React.useMemo(() => {
    if (domain) return domain
    const vals = est.flatMap((r) => [r.lo ?? r.estimate!, r.hi ?? r.estimate!]).filter((v) => !ratio || v > 0)
    let lo = Math.min(nul, ...vals)
    let hi = Math.max(nul, ...vals)
    if (ratio) {
      // round out to a tidy ratio
      const steps = [0.05, 0.1, 0.2, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 10, 20, 50, 100]
      lo = [...steps].reverse().find((s) => s <= lo) ?? lo
      hi = steps.find((s) => s >= hi) ?? hi
    } else {
      const pad = (hi - lo) * 0.06
      lo -= pad
      hi += pad
    }
    return [lo, hi]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, domain, ratio])
  const T = (v: number) => (ratio ? Math.log(v) : v)

  const fmt = (v: number) => v.toFixed(decimals)
  const numText = (r: ForestRow) => (r.estimate == null ? "" : `${fmt(r.estimate)} (${r.lo != null ? fmt(r.lo) : "–"} to ${r.hi != null ? fmt(r.hi) : "–"})`)
  const longestLabel = Math.max(...rows.map((r) => r.label.length + (r.note ? r.note.length + 2 : 0)))
  const labelW = Math.min(Math.max(110, width * 0.36), longestLabel * 6.9 + 16)
  const numW = Math.max(...rows.map((r) => numText(r).length)) * 6.6 + 16
  const hasWeight = rows.some((r) => r.weight != null)
  const wW = hasWeight ? 52 : 0
  const px0 = labelW + 8
  const px1 = Math.max(px0 + 80, width - numW - wW - 12)
  const x = (v: number) => px0 + ((T(Math.max(ratio ? 1e-9 : -Infinity, v)) - T(d0)) / (T(d1) - T(d0))) * (px1 - px0)
  const top = 26
  const axisY = top + rows.length * ROW + 6
  const total = axisY + (favours ? 52 : 30)
  const maxWeight = Math.max(1e-9, ...rows.map((r) => (r.kind === "summary" ? 0 : (r.weight ?? 0))))

  const ticks = React.useMemo(() => {
    if (ratio) {
      const cand = [0.05, 0.1, 0.2, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 10, 20, 50, 100].filter((v) => v >= d0 - 1e-9 && v <= d1 + 1e-9)
      // keep ticks at least 34px apart, always keeping 1
      const kept: number[] = []
      for (const v of cand) if (v === 1 || kept.every((k) => Math.abs(x(k) - x(v)) > 34)) kept.push(v)
      return kept.filter((v) => v === 1 || Math.abs(x(v) - x(1)) > 34).sort((a, b) => a - b)
    }
    const raw = (d1 - d0) / 5
    const p = 10 ** Math.floor(Math.log10(raw))
    const m = raw / p
    const s = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p
    return Array.from({ length: Math.floor(d1 / s) - Math.ceil(d0 / s) + 1 }, (_, i) => Math.round((Math.ceil(d0 / s) + i) * s * 1e9) / 1e9)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d0, d1, ratio, width])

  // ---- focus
  const focusable = rows.map((r, i) => (r.kind === "heading" ? -1 : i)).filter((i) => i >= 0)
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (focusable[cursor] ?? null) : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null ? (rows[active] ?? null) : null)
  }, [active, rows])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const i = Math.floor((ev.clientY - b.top - top) / ROW)
    return i >= 0 && i < rows.length && rows[i].kind !== "heading" ? i : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowDown") j = Math.min(focusable.length - 1, j + 1)
    else if (ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(focusable[j])
  }

  const head = measure ?? (ratio ? "OR (95% CI)" : "Difference (95% CI)")
  const fr = selected != null ? rows[selected] : focused ? rows[focusable[cursor]] : null
  const label =
    ariaLabel ??
    `Forest plot of ${est.length} estimates, ${head}: ${est
      .slice(0, 10)
      .map((r) => `${r.label} ${numText(r)}`)
      .join("; ")}${est.length > 10 ? "; …" : ""}`

  return (
    <div data-slot="forest-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": focusable.length - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": fr ? `${fr.label}: ${numText(fr)}${fr.weight != null ? `, weight ${fr.weight.toFixed(1)}%` : ""}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                const j = i == null ? -1 : focusable.indexOf(i)
                if (j >= 0) setCursor(j)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* column heads */}
            <text x={0} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {rows.some((r) => r.kind === "heading") ? "" : "Study"}
            </text>
            <text x={px1 + 12} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {head}
            </text>
            {hasWeight && (
              <text x={width} y={12} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
                Weight
              </text>
            )}

            {active != null && <rect x={-6} y={top + active * ROW + 1} width={width + 12} height={ROW - 2} rx={(ROW - 2) / 2} fill="var(--surface-container)" />}
            <line x1={x(nul)} x2={x(nul)} y1={top - 4} y2={axisY} stroke="var(--outline)" strokeWidth={1.25} strokeDasharray="3 4" strokeLinecap="round" />

            {rows.map((r, i) => {
              const cy = top + i * ROW + ROW / 2
              const col = `var(--${r.color ?? color})`
              const dim = active != null && active !== i
              const heading = r.kind === "heading"
              return (
                <g key={i}>
                  <text x={heading ? 0 : 10} y={cy} dy="0.35em" className={cn("text-[0.8125rem]", heading ? "fill-foreground font-[640]" : r.kind === "summary" ? "fill-foreground font-[600]" : "fill-foreground font-[440]")}>
                    {r.label}
                    {r.note && (
                      <tspan className="fill-muted-foreground font-[440]" dx={6}>
                        {r.note}
                      </tspan>
                    )}
                  </text>
                  {!heading && r.estimate != null && (
                    <>
                      <text x={px1 + 12} y={cy} dy="0.35em" className={cn("text-[0.8125rem] tabular-nums", r.kind === "summary" ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                        {numText(r)}
                      </text>
                      {r.weight != null && (
                        <text x={width} y={cy} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.8125rem] tabular-nums">
                          {r.weight.toFixed(1)}%
                        </text>
                      )}
                      {(() => {
                        const lo = r.lo ?? r.estimate
                        const hi = r.hi ?? r.estimate
                        const xl = Math.max(px0, x(lo))
                        const xh = Math.min(px1, x(hi))
                        const xe = x(r.estimate)
                        const op = dim ? 0.45 : 1
                        if (r.kind === "summary") {
                          const h = 8
                          return (
                            <path
                              d={`M${xl},${cy}L${xe},${cy - h}L${xh},${cy}L${xe},${cy + h}Z`}
                              fill={col}
                              stroke={col}
                              strokeWidth={3}
                              strokeLinejoin="round"
                              opacity={op}
                            />
                          )
                        }
                        const s = 6 + (hasWeight ? Math.sqrt((r.weight ?? 0) / maxWeight) * 9 : 3)
                        return (
                          <g opacity={op}>
                            <rect x={xl} y={cy - 1.5} width={Math.max(0, xh - xl)} height={3} rx={1.5} fill={col} />
                            {x(lo) < px0 && <path d={`M${px0 + 5},${cy - 4.5}L${px0},${cy}L${px0 + 5},${cy + 4.5}`} fill="none" stroke={col} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />}
                            {x(hi) > px1 && <path d={`M${px1 - 5},${cy - 4.5}L${px1},${cy}L${px1 - 5},${cy + 4.5}`} fill="none" stroke={col} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />}
                            {xe >= px0 && xe <= px1 && <rect x={xe - s / 2} y={cy - s / 2} width={s} height={s} rx={s * 0.28} fill={col} />}
                          </g>
                        )
                      })()}
                    </>
                  )}
                </g>
              )
            })}

            {/* the axis */}
            {ticks.map((t) => (
              <text key={t} x={x(t)} y={axisY + 16} textAnchor="middle" className={cn("text-[0.75rem] font-[520] tabular-nums", t === nul ? "fill-foreground" : "fill-muted-foreground")}>
                {Number(t.toFixed(3))}
              </text>
            ))}
            {favours && (
              <>
                <text x={x(nul) - 10} y={axisY + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
                  ← {favours[0]}
                </text>
                <text x={x(nul) + 10} y={axisY + 38} className="fill-muted-foreground text-[0.75rem]">
                  {favours[1]} →
                </text>
              </>
            )}
          </svg>
        )}
      </div>
    </div>
  )
}

export { ForestPlot, type ForestPlotProps }
