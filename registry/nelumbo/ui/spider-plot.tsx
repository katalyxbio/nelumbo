"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { RESPONSES, RESPONSE_ORDER, type TumorResponse } from "@/registry/nelumbo/ui/waterfall-plot"

/**
 * Nelumbo Spider Plot
 *
 * Every patient's change in tumour size from baseline over time, one line
 * each from 0 at the start, in the chart family's language:
 *
 * - Lines in the colour of the patient's response, thin and slightly pale so
 *   a hundred of them still read as a shape; a dot at each line's last
 *   measurement.
 * - The RECIST thresholds as dashed lines with a pill each, the value axis on
 *   the right, no grid; a line past `cap` is drawn along it.
 * - Pointing at the plot picks the nearest line: it is drawn in full and the
 *   rest fade, with the patient's measurements as dots and a tooltip. A chip
 *   per response lights its lines. `selectable` walks the patients with the
 *   arrows and `onActiveChange` gets the one in focus.
 *
 *   <SpiderPlot patients={[{ id: "P1", points: [[0, 0], [2, -0.25], [4, -0.4]], response: "partial" }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SpiderPatient = {
  id: string
  /** [time, change from baseline as a fraction], the baseline [0, 0] first. */
  points: [number, number][]
  response?: TumorResponse
}
export type SpiderFocus = (SpiderPatient & { best: number; last: number }) | null

type SpiderPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  patients: SpiderPatient[]
  thresholds?: number[]
  cap?: number
  /** Axis title for time, e.g. "Months on treatment". */
  timeLabel?: string
  /** Unit after a time in the tooltip, e.g. "mo". */
  timeUnit?: string
  color?: Color
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SpiderFocus) => void
}

const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v * 100))}%`

function SpiderPlot({
  patients,
  thresholds = [0.2, -0.3],
  cap = 1,
  timeLabel = "Months on treatment",
  timeUnit = "mo",
  color = "blue",
  height = 300,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SpiderPlotProps) {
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

  const n = patients.length
  const colOf = (p: SpiderPatient) => `var(--${p.response ? RESPONSES[p.response].color : color})`
  const tMax = Math.max(1, ...patients.flatMap((p) => p.points.map((q) => q[0])))
  const hi = Math.min(cap, Math.max(0.25, ...patients.flatMap((p) => p.points.map((q) => q[1]))))
  const yHi = Math.ceil(hi / 0.25 - 1e-9) * 0.25
  const yLo = -1
  const PAD = { l: 4, r: 52, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const tStep = [1, 2, 3, 6, 12, 24, 48].find((s) => tMax / s <= 9) ?? 96
  const t1 = Math.ceil(tMax / tStep) * tStep
  const x = (t: number) => PAD.l + (t / t1) * iw
  const y = (v: number) => PAD.t + ((yHi - Math.max(yLo, Math.min(yHi, v))) / (yHi - yLo)) * ih

  const [hover, setHover] = React.useState<{ i: number | null; r: TumorResponse | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeR = hover?.r ?? null
  const stats = React.useMemo(
    () => patients.map((p) => ({ best: Math.min(...p.points.slice(1).map((q) => q[1]), 0), last: p.points[p.points.length - 1][1] })),
    [patients],
  )
  // keyboard order: from the most shrinkage to the most growth
  const order = React.useMemo(() => patients.map((_, i) => i).sort((a, b) => stats[a].best - stats[b].best), [patients, stats])
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : { ...patients[active], ...stats[active] })
  }, [active, patients, stats])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l - 6 || mx > PAD.l + iw + 6 || my < PAD.t - 8 || my > PAD.t + ih + 8) return null
    let best = -1
    let bd = 14 * 14
    patients.forEach((p, i) => {
      for (let k = 0; k < p.points.length; k++) {
        const ax = x(p.points[k][0])
        const ay = y(p.points[k][1])
        const [bx, by] = k + 1 < p.points.length ? [x(p.points[k + 1][0]), y(p.points[k + 1][1])] : [ax, ay]
        const dx = bx - ax
        const dy = by - ay
        const l2 = dx * dx + dy * dy
        const s = l2 ? Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / l2)) : 0
        const d = (ax + s * dx - mx) ** 2 + (ay + s * dy - my) ** 2
        if (d < bd) {
          bd = d
          best = i
        }
      }
    })
    return best < 0 ? null : { i: best, r: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = order.indexOf(cursor)
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(order[j])
    setSelected(order[j])
  }

  const counts = RESPONSE_ORDER.map((r) => ({ r, n: patients.filter((p) => p.response === r).length })).filter((c) => c.n > 0)
  const label =
    ariaLabel ??
    `Spider plot of ${n} patients' change in tumour size over time${counts.length ? `: ${counts.map((c) => `${c.n} ${RESPONSES[c.r].label.toLowerCase()}`).join(", ")}` : ""}`
  const ticks: number[] = []
  for (let v = yLo; v <= yHi + 1e-9; v += 0.5) ticks.push(+v.toFixed(2))
  const tTicks: number[] = []
  for (let t = 0; t <= t1 + 1e-9; t += tStep) tTicks.push(t)
  const path = (p: SpiderPatient) => p.points.map(([t, v], k) => `${k ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  const fmtT = (t: number) => (t >= 10 ? t.toFixed(0) : t.toFixed(1))

  return (
    <div data-slot="spider-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuenow": order.indexOf(cursor) + 1,
              "aria-valuetext": active != null ? `${patients[active].id}: best ${pct(stats[active].best)}` : label,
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
              Change from baseline
            </text>
            {ticks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {pct(v)}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {patients.map((p, i) => {
              const dim = (activeR != null && p.response !== activeR) || (active != null && active !== i)
              if (active === i) return null
              const last = p.points[p.points.length - 1]
              return (
                <g key={p.id} opacity={dim ? 0.12 : 0.8}>
                  <path d={path(p)} fill="none" stroke={colOf(p)} strokeWidth={1.25} strokeLinejoin="round" strokeLinecap="round" />
                  <circle cx={x(last[0])} cy={y(last[1])} r={2} fill={colOf(p)} />
                </g>
              )
            })}
            {thresholds.map((t) => {
              const ty = y(t)
              const txt = pct(t)
              const w = txt.length * 7 + 14
              return (
                <g key={t}>
                  <line x1={PAD.l} x2={PAD.l + iw} y1={ty} y2={ty} stroke="var(--outline)" strokeDasharray="3 4" />
                  <rect x={PAD.l + iw - w - 2} y={ty - 10} width={w} height={20} rx={10} fill="var(--background)" stroke="var(--outline-variant)" />
                  <text x={PAD.l + iw - w / 2 - 2} y={ty} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {txt}
                  </text>
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + ih} y2={PAD.t + ih} stroke="var(--outline)" />
            {tTicks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={PAD.t + ih} y2={PAD.t + ih + 5} stroke="var(--outline)" />
                <text x={x(t)} y={PAD.t + ih + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={PAD.t + ih + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {timeLabel}
            </text>
            {active != null &&
              (() => {
                const p = patients[active]
                const s = stats[active]
                const last = p.points[p.points.length - 1]
                const lx = x(last[0])
                const ly = y(last[1])
                const tw = 180
                const th = 66
                const tx = lx + 14 + tw > PAD.l + iw ? lx - 14 - tw : lx + 14
                // above the line's end, or below it when there is no room, so it never covers the line
                const ty = ly - th - 12 >= PAD.t - 16 ? ly - th - 12 : ly + 12
                return (
                  <g>
                    <path d={path(p)} fill="none" stroke="var(--background)" strokeWidth={6} strokeOpacity={0.8} strokeLinejoin="round" />
                    <path d={path(p)} fill="none" stroke={colOf(p)} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                    {p.points.map(([t, v], k) => (
                      <circle key={k} cx={x(t)} cy={y(v)} r={3.5} fill={colOf(p)} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {p.id}
                    </text>
                    {p.response && (
                      <text x={tx + tw - 12} y={ty + 19} textAnchor="end" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                        {RESPONSES[p.response].label}
                      </text>
                    )}
                    <text x={tx + 12} y={ty + 38} dy="0.35em" className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.8}>
                      {`Best ${pct(s.best)}, last ${pct(s.last)}`}
                    </text>
                    <text x={tx + 12} y={ty + 54} dy="0.35em" className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.8}>
                      {`${p.points.length - 1} scans over ${fmtT(last[0])} ${timeUnit}`}
                    </text>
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
              <span className="h-0.5 w-3 rounded-full" style={{ background: `var(--${RESPONSES[r].color})` }} />
              {RESPONSES[r].label}
              <span className="text-muted-foreground tabular-nums">{k}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { SpiderPlot, type SpiderPlotProps }
