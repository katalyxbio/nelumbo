"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Sweep Plot
 *
 * Patch-clamp sweeps, the membrane's answer to a family of current (or
 * voltage) steps, in the chart family's language:
 *
 * - Every sweep's trace overlaid on one time axis, its hue ramping from the
 *   most negative step to the most positive, so the family reads as one
 *   fan: hyperpolarising sweeps sag below, depolarising ones climb and
 *   fire.
 * - The command beneath, the step drawn for each sweep in its own hue, and
 *   the step's span shaded behind the traces.
 * - The value axis on the right, no grid.
 * - Pointing at a trace lights it and pales the rest, with the value under
 *   the pointer; a sweep's chip does the same. `selectable` walks the
 *   sweeps with the arrows and `onActiveChange` gets the one in focus.
 *
 *   <SweepPlot sweeps={[{ name: "-70 pA", current: -70, points: [[0, -65.6], [0.01, -70.2]] }]} step={{ start: 0, end: 1 }} />
 *
 * Helpers: `decimate` (a long trace to min-max pairs per bin, which keeps
 * the spikes a plain stride would drop).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type Sweep = { name: string; /** The step's amplitude, pA (or mV in voltage clamp). */ current: number; points: [number, number][] }
export type SweepFocus = { name: string; current: number; time: number | null; value: number | null } | null

/** A trace sampled at `rate` Hz to [time, value] pairs, the minimum and maximum of each `bin` seconds, in order. */
export function decimate(values: ArrayLike<number>, rate: number, bin: number, t0 = 0): [number, number][] {
  const n = Math.max(1, Math.round(bin * rate))
  const out: [number, number][] = []
  for (let j = 0; j < values.length; j += n) {
    let lo = j
    let hi = j
    for (let i = j; i < Math.min(values.length, j + n); i++) {
      if (values[i] < values[lo]) lo = i
      if (values[i] > values[hi]) hi = i
    }
    for (const i of lo < hi ? [lo, hi] : [hi, lo]) out.push([t0 + i / rate, values[i]])
  }
  return out
}

type SweepPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  sweeps: Sweep[]
  /** When the step is on, in the traces' time units. */
  step?: { start: number; end: number }
  /** Units: the response and the command. */
  unit?: string
  commandUnit?: string
  timeUnit?: "s" | "ms"
  /** Hue ramp from the first to the last sweep, ordered by `current`. */
  color?: Color
  /** Height of the response panel, px; the command panel is a fifth of it. */
  height?: number
  /** Show the command panel. */
  command?: boolean
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SweepFocus) => void
}

function SweepPlot({
  sweeps: given,
  step,
  unit = "mV",
  commandUnit = "pA",
  timeUnit = "s",
  color = "purple",
  height = 340,
  command = true,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SweepPlotProps) {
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

  const sweeps = React.useMemo(() => [...given].sort((a, b) => a.current - b.current), [given])
  const n = sweeps.length
  // a ramp from pale to full in one hue, so order reads without a legend
  const colOf = (i: number) => `color-mix(in oklab, var(--${color}) ${n > 1 ? Math.round(30 + (70 * i) / (n - 1)) : 100}%, var(--surface-container-highest))`

  const ts = sweeps.flatMap((s) => [s.points[0]?.[0] ?? 0, s.points[s.points.length - 1]?.[0] ?? 0])
  const t0 = Math.min(...ts)
  const t1 = Math.max(...ts)
  const vs = sweeps.flatMap((s) => s.points.map((p) => p[1]))
  const vStep = (() => {
    const span = Math.max(...vs) - Math.min(...vs) || 1
    return [5, 10, 20, 25, 50, 100].find((s) => span / s <= 6) ?? 200
  })()
  const vMin = Math.floor(Math.min(...vs) / vStep) * vStep
  const vMax = Math.ceil(Math.max(...vs) / vStep) * vStep
  const cs = sweeps.map((s) => s.current)
  const cMin = Math.min(0, ...cs)
  const cMax = Math.max(0, ...cs)

  const PAD = { l: 4, r: 52, t: 22, b: 34 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height
  const CH = command ? Math.round(height / 5) : 0
  const CGAP = command ? 22 : 0
  const total = PAD.t + ih + CGAP + CH + PAD.b
  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * iw
  const y = (v: number) => PAD.t + ih - ((v - vMin) / (vMax - vMin || 1)) * ih
  const cy0 = PAD.t + ih + CGAP
  const cy = (c: number) => cy0 + CH - ((c - cMin) / (cMax - cMin || 1)) * CH

  const paths = React.useMemo(
    () => sweeps.map((s) => s.points.map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join("")),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sweeps, width, height, t0, t1, vMin, vMax]
  )

  const [hover, setHover] = React.useState<{ s: number; t: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(n - 1)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.s ?? (focused && selectable ? cursor : selected)
  const valueAt = (s: Sweep, t: number) => {
    let best = s.points[0]
    for (const p of s.points) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p
    return best
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null || !sweeps[active]) return cb.current?.(null)
    const s = sweeps[active]
    const p = hover?.t != null ? valueAt(s, hover.t) : null
    cb.current?.({ name: s.name, current: s.current, time: p?.[0] ?? null, value: p?.[1] ?? null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, hover?.t, sweeps])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw) return null
    const t = t0 + ((mx - PAD.l) / iw) * (t1 - t0)
    if (command && my > cy0 - CGAP / 2) {
      // the command panel: the step nearest in amplitude
      let best = 0
      sweeps.forEach((s, i) => (Math.abs(cy(s.current) - my) < Math.abs(cy(sweeps[best].current) - my) ? (best = i) : 0))
      return { s: best, t: null }
    }
    if (my < PAD.t - 10 || my > PAD.t + ih + 4) return null
    let best = -1
    let dist = 14
    sweeps.forEach((s, i) => {
      const p = valueAt(s, t)
      // compare with the min-max pair's whole span near t, so a spike is easy to catch
      const d = Math.abs(y(p[1]) - my)
      if (d < dist) {
        dist = d
        best = i
      }
    })
    return best >= 0 ? { s: best, t } : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowUp" || ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowDown" || ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const tScale = timeUnit === "ms" ? 1 : 1000
  const tTicks: number[] = []
  {
    const span = (t1 - t0) * tScale
    const st = [10, 20, 50, 100, 200, 250, 500, 1000, 2000].find((s) => span / s <= 8) ?? 5000
    for (let k = Math.ceil((t0 * tScale) / st); k * st <= t1 * tScale + 1e-9; k++) tTicks.push((k * st) / tScale)
  }
  const vTicks: number[] = []
  for (let v = vMin; v <= vMax + 1e-9; v += vStep) vTicks.push(+v.toFixed(3))
  const fmtT = (t: number) => `${Math.round(t * tScale)}`
  const label =
    ariaLabel ??
    `${n} sweeps from ${sweeps[0]?.current} to ${sweeps[n - 1]?.current} ${commandUnit}: ${sweeps
      .map((s) => `${s.name} ${Math.min(...s.points.map((p) => p[1])).toFixed(0)} to ${Math.max(...s.points.map((p) => p[1])).toFixed(0)} ${unit}`)
      .join(", ")}`

  return (
    <div data-slot="sweep-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuetext": active != null && sweeps[active] ? `${sweeps[active].name}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.s ?? null)
                if (h) setCursor(h.s)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {step && (
              <rect
                x={x(step.start)}
                y={PAD.t}
                width={Math.max(0, x(step.end) - x(step.start))}
                height={ih}
                rx={12}
                fill="color-mix(in oklab, var(--surface-container-high) 70%, transparent)"
              />
            )}
            <text x={PAD.l} y={PAD.t - 8} className="fill-muted-foreground text-[0.75rem] font-[500]">
              {`Membrane potential (${unit})`}
            </text>
            {vTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {v}
              </text>
            ))}
            {sweeps.map((s, i) => {
              const lit = active === i
              const dim = active != null && !lit
              return (
                <path
                  key={s.name}
                  d={paths[i]}
                  fill="none"
                  stroke={dim ? "color-mix(in oklab, var(--outline-variant) 60%, transparent)" : colOf(i)}
                  strokeWidth={lit ? 1.6 : 1.1}
                  strokeLinejoin="round"
                />
              )
            })}
            {active != null &&
              sweeps[active] &&
              (() => {
                // redraw the lit trace on top
                const i = active
                return <path d={paths[i]} fill="none" stroke={`var(--${color})`} strokeWidth={1.6} strokeLinejoin="round" />
              })()}
            {command && (
              <g>
                <text x={PAD.l} y={cy0 - 6} className="fill-muted-foreground text-[0.75rem] font-[500]">
                  {`Command (${commandUnit})`}
                </text>
                {[cMin, 0, cMax]
                  .filter((v, k, a) => a.indexOf(v) === k)
                  .map((v) => (
                    <text key={v} x={PAD.l + iw + 10} y={cy(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                      {v}
                    </text>
                  ))}
                {sweeps.map((s, i) => {
                  const lit = active === i
                  const dim = active != null && !lit
                  const a = step ? x(step.start) : PAD.l
                  const b = step ? x(step.end) : PAD.l + iw
                  return (
                    <path
                      key={s.name}
                      d={`M${PAD.l} ${cy(0)}L${a} ${cy(0)}L${a} ${cy(s.current)}L${b} ${cy(s.current)}L${b} ${cy(0)}L${PAD.l + iw} ${cy(0)}`}
                      fill="none"
                      stroke={dim ? "var(--outline-variant)" : lit ? `var(--${color})` : colOf(i)}
                      strokeWidth={lit ? 2 : 1.25}
                      strokeLinejoin="round"
                    />
                  )
                })}
              </g>
            )}
            <line x1={PAD.l} x2={PAD.l + iw} y1={total - PAD.b} y2={total - PAD.b} stroke="var(--outline)" />
            {tTicks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={total - PAD.b} y2={total - PAD.b + 5} stroke="var(--outline)" />
                <text x={x(t)} y={total - PAD.b + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {fmtT(t)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw + 10} y={total - PAD.b + 19} className="fill-muted-foreground text-[0.75rem]">
              ms
            </text>
            {hover?.t != null &&
              active != null &&
              (() => {
                const s = sweeps[active]
                const p = valueAt(s, hover.t)
                const text = `${s.name}, ${fmtT(p[0])} ms: ${p[1].toFixed(1)} ${unit}`
                const w = text.length * 6.6 + 20
                const px = x(p[0])
                const py = y(p[1])
                const tx = px + 12 + w > width ? px - 12 - w : px + 12
                const ty = Math.max(0, Math.min(PAD.t + ih - 22, py - 30))
                return (
                  <g>
                    <circle cx={px} cy={py} r={4.5} fill={`var(--${color})`} stroke="var(--background)" strokeWidth={1.5} />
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
        <div className="flex flex-wrap gap-1.5">
          {sweeps.map((s, i) => (
            <span
              key={s.name}
              onPointerEnter={() => setHover({ s: i, t: null })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground tabular-nums transition-opacity", active != null && active !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${active === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { SweepPlot, type SweepPlotProps }
