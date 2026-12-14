"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { RESPONSES, RESPONSE_ORDER, type TumorResponse } from "@/registry/nelumbo/ui/waterfall-plot"

/**
 * Nelumbo Swimmer Plot
 *
 * Each patient's time on study as a lane, with what happened along it, in
 * the chart family's language:
 *
 * - A pill per patient, longest at the top, pale in the colour of their
 *   response; the stretch they were responding (from `span.from` to
 *   `span.to`) drawn in full colour over it.
 * - Events as marks on the lane, each kind its own shape (a triangle for a
 *   response, a diamond for progression, a ring for a lesion gone, by
 *   default), and an arrow at the end of a lane that is still going.
 * - The time axis below, the patient's name at the left of the lane.
 *   Pointing at a lane lists its events; a chip per response or per event
 *   kind lights the lanes that have it. `selectable` walks the lanes with
 *   the arrows and `onActiveChange` gets the one in focus.
 *
 *   <SwimmerPlot patients={[{ id: "P1", end: 14.2, response: "partial", span: { from: 2.1, to: 9.8 }, events: [{ time: 2.1, kind: "response" }] }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
type Shape = "triangle" | "diamond" | "ring" | "circle" | "square" | "cross"

export type SwimmerEventKind = { label: string; shape: Shape; color?: Color }
export const SWIMMER_EVENTS: Record<string, SwimmerEventKind> = {
  response: { label: "Response", shape: "triangle" },
  progression: { label: "Progression", shape: "diamond" },
  gone: { label: "Lesion gone", shape: "ring" },
}
export type SwimmerPatient = {
  id: string
  /** Time on study, from 0. */
  end: number
  response?: TumorResponse
  /** Still on study: the lane ends in an arrow. */
  ongoing?: boolean
  /** A stretch drawn in full colour, such as the time responding. */
  span?: { from: number; to: number }
  events?: { time: number; kind: string }[]
}
export type SwimmerFocus = SwimmerPatient | null

type SwimmerPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  patients: SwimmerPatient[]
  eventKinds?: Record<string, SwimmerEventKind>
  timeLabel?: string
  timeUnit?: string
  /** Pixels per lane. */
  lane?: number
  /** Width of the names at the left. */
  labelWidth?: number
  color?: Color
  /** Sort longest first (true) or keep the given order. */
  sort?: boolean
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SwimmerFocus) => void
}

function Mark({ shape, x, y, fill, r = 5.5 }: { shape: Shape; x: number; y: number; fill: string; r?: number }) {
  const halo = { stroke: "var(--background)", strokeWidth: 1.5 }
  if (shape === "triangle") return <path d={`M${x} ${y - r}L${x + r} ${y + r * 0.8}H${x - r}Z`} fill={fill} {...halo} strokeLinejoin="round" />
  if (shape === "diamond") return <path d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} fill={fill} {...halo} strokeLinejoin="round" />
  if (shape === "square") return <rect x={x - r * 0.8} y={y - r * 0.8} width={r * 1.6} height={r * 1.6} rx={1.5} fill={fill} {...halo} />
  if (shape === "cross")
    return (
      <g stroke={fill} strokeWidth={2.25} strokeLinecap="round">
        <path d={`M${x - r * 0.7} ${y - r * 0.7}L${x + r * 0.7} ${y + r * 0.7}M${x + r * 0.7} ${y - r * 0.7}L${x - r * 0.7} ${y + r * 0.7}`} />
      </g>
    )
  if (shape === "ring")
    return (
      <g>
        <circle cx={x} cy={y} r={r * 0.85} fill="var(--background)" />
        <circle cx={x} cy={y} r={r * 0.7} fill="none" stroke={fill} strokeWidth={2.25} />
      </g>
    )
  return <circle cx={x} cy={y} r={r * 0.85} fill={fill} {...halo} />
}

function SwimmerPlot({
  patients,
  eventKinds = SWIMMER_EVENTS,
  timeLabel = "Months on study",
  timeUnit = "mo",
  lane = 22,
  labelWidth = 64,
  color = "blue",
  sort = true,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SwimmerPlotProps) {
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

  const rows = React.useMemo(() => (sort ? [...patients].sort((a, b) => b.end - a.end) : patients), [patients, sort])
  const n = rows.length
  const colOf = (p: SwimmerPatient) => `var(--${p.response ? RESPONSES[p.response].color : color})`
  const kindCol = (k: string) => (eventKinds[k]?.color ? `var(--${eventKinds[k].color})` : "var(--foreground)")
  const tMax = Math.max(1, ...rows.map((p) => p.end))
  const tStep = [1, 2, 3, 6, 12, 24, 48].find((s) => tMax / s <= 10) ?? 96
  const t1 = Math.ceil(tMax / tStep) * tStep
  const PAD = { l: labelWidth, r: 20, t: 8, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = n * lane
  const total = PAD.t + ih + PAD.b
  const x = (t: number) => PAD.l + (t / t1) * iw
  const yc = (i: number) => PAD.t + i * lane + lane / 2
  const bh = Math.min(14, lane - 6)

  type Hi = { kind: "r"; r: TumorResponse } | { kind: "e"; e: string }
  const [hover, setHover] = React.useState<{ i: number | null; h: Hi | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const lit = hover?.h ?? null
  const has = (p: SwimmerPatient) => (lit == null ? true : lit.kind === "r" ? p.response === lit.r : (p.events ?? []).some((e) => e.kind === lit.e))
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : rows[active])
  }, [active, rows])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < 0 || mx > PAD.l + iw + 10 || my < PAD.t || my > PAD.t + ih) return null
    return { i: Math.min(n - 1, Math.floor((my - PAD.t) / lane)), h: null }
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

  const fmtT = (t: number) => (t >= 10 ? t.toFixed(0) : t.toFixed(1))
  const usedKinds = Object.keys(eventKinds).filter((k) => rows.some((p) => (p.events ?? []).some((e) => e.kind === k)))
  const counts = RESPONSE_ORDER.map((r) => ({ r, n: rows.filter((p) => p.response === r).length })).filter((c) => c.n > 0)
  const label = ariaLabel ?? `Swimmer plot of ${n} patients, the longest ${fmtT(tMax)} ${timeUnit} on study`
  const tTicks: number[] = []
  for (let t = 0; t <= t1 + 1e-9; t += tStep) tTicks.push(t)

  return (
    <div data-slot="swimmer-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuetext": active != null ? `${rows[active].id}: ${fmtT(rows[active].end)} ${timeUnit}` : label,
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
            {active != null && <rect x={0} y={PAD.t + active * lane} width={PAD.l + iw + PAD.r} height={lane} rx={lane / 2} fill="var(--surface-container-high)" />}
            {rows.map((p, i) => {
              const cy = yc(i)
              const dim = !has(p) || (active != null && active !== i)
              const c = colOf(p)
              const xe = x(p.end)
              return (
                <g key={p.id} opacity={dim ? (lit != null ? 0.2 : 0.55) : 1}>
                  <text x={PAD.l - 10} y={cy} dy="0.35em" textAnchor="end" className={cn("text-[0.6875rem] tabular-nums", active === i ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                    {p.id}
                  </text>
                  <rect x={x(0)} y={cy - bh / 2} width={Math.max(bh, xe - x(0))} height={bh} rx={bh / 2} fill={`color-mix(in oklab, ${c} 30%, var(--background))`} />
                  {p.span && (
                    <rect x={x(p.span.from)} y={cy - bh / 2} width={Math.max(bh, x(Math.min(p.span.to, p.end)) - x(p.span.from))} height={bh} rx={bh / 2} fill={c} />
                  )}
                  {p.ongoing && <path d={`M${xe + 3} ${cy - 5}l6 5l-6 5`} fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
                  {(p.events ?? []).map((e, k) =>
                    eventKinds[e.kind] ? (
                      <g key={k} opacity={lit?.kind === "e" && lit.e !== e.kind ? 0.3 : 1}>
                        <Mark shape={eventKinds[e.kind].shape} x={x(e.time)} y={cy} fill={kindCol(e.kind)} />
                      </g>
                    ) : null,
                  )}
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + ih + 4} y2={PAD.t + ih + 4} stroke="var(--outline)" />
            {tTicks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={PAD.t + ih + 4} y2={PAD.t + ih + 9} stroke="var(--outline)" />
                <text x={x(t)} y={PAD.t + ih + 23} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={PAD.t + ih + 42} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {timeLabel}
            </text>
            {active != null &&
              (() => {
                const p = rows[active]
                const evs = [...(p.events ?? [])].filter((e) => eventKinds[e.kind]).sort((a, b) => a.time - b.time)
                const lines = [...evs.map((e) => ({ k: e.kind, text: eventKinds[e.kind].label, v: `${fmtT(e.time)} ${timeUnit}` })), ...(p.span ? [{ k: "", text: "Responding", v: `${fmtT(Math.min(p.span.to, p.end) - p.span.from)} ${timeUnit}` }] : [])]
                const tw = 200
                const th = 30 + lines.length * 18
                const xe = x(p.end) + (p.ongoing ? 16 : 10)
                // beside the lane's end when it fits, else under the lane at the right
                const tx2 = Math.max(PAD.l, Math.min(xe, PAD.l + iw + PAD.r - tw))
                const ty = tx2 >= xe ? Math.min(PAD.t + ih - th, Math.max(PAD.t, yc(active) - 15)) : Math.min(PAD.t + ih - th, yc(active) + lane / 2 + 4)
                return (
                  <g>
                    <rect x={tx2} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx2 + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {p.id}
                    </text>
                    <text x={tx2 + tw - 12} y={ty + 19} textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${fmtT(p.end)} ${timeUnit}${p.ongoing ? ", ongoing" : ""}`}
                    </text>
                    {lines.map((l, k) => (
                      <g key={k}>
                        <text x={tx2 + 12} y={ty + 38 + k * 18} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)" opacity={0.8}>
                          {l.text}
                        </text>
                        <text x={tx2 + tw - 12} y={ty + 38 + k * 18} dy="0.35em" textAnchor="end" className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)">
                          {l.v}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (counts.length > 0 || usedKinds.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {counts.map(({ r, n: k }) => (
            <span
              key={r}
              onPointerEnter={() => setHover({ i: null, h: { kind: "r", r } })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", lit && !(lit.kind === "r" && lit.r === r) && "opacity-45")}
              style={{ background: `color-mix(in oklab, var(--${RESPONSES[r].color}) 14%, transparent)` }}
            >
              <span className="h-2 w-4 rounded-full" style={{ background: `var(--${RESPONSES[r].color})` }} />
              {RESPONSES[r].label}
              <span className="text-muted-foreground tabular-nums">{k}</span>
            </span>
          ))}
          {usedKinds.map((k) => (
            <span
              key={k}
              onPointerEnter={() => setHover({ i: null, h: { kind: "e", e: k } })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground transition-opacity", lit && !(lit.kind === "e" && lit.e === k) && "opacity-45")}
            >
              <svg width={14} height={14} aria-hidden>
                <Mark shape={eventKinds[k].shape} x={7} y={7.5} r={5} fill={eventKinds[k].color ? `var(--${eventKinds[k].color})` : "var(--foreground)"} />
              </svg>
              {eventKinds[k].label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { SwimmerPlot, type SwimmerPlotProps }
