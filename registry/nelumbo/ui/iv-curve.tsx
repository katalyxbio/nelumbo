"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo I–V Curve
 *
 * The membrane potential each current step settles at, against the current,
 * the plot input resistance and resting potential are read from, in the
 * chart family's language:
 *
 * - Two series per sweep: the steady state at the end of the step (filled)
 *   and the peak early in it (hollow), so a hyperpolarising sag shows as the
 *   gap between them. Sweeps that fired are left out of the fit and drawn
 *   pale.
 * - A line fitted over the sweeps you choose (`fitRange`), its slope the
 *   input resistance and its value at zero current the resting potential,
 *   both in pills.
 * - Zero current marked, the value axis on the right, no grid.
 * - Pointing at a sweep names it; `selectable` walks the sweeps with the
 *   arrows and `onActiveChange` gets the one in focus.
 *
 *   <IvCurve sweeps={[{ current: -50, steady: -76.1, peak: -77.4 }]} />
 *
 * Helpers: `fitLine` (least squares) and `inputResistance` (MΩ from pA and
 * mV pairs).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type IvSweep = { current: number; steady: number; peak?: number; baseline?: number; spikes?: number }
export type IvFocus = (IvSweep & { fitted: boolean }) | null

/** Least-squares line through [x, y] pairs. */
export function fitLine(pts: [number, number][]) {
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p[0], 0) / n
  const my = pts.reduce((s, p) => s + p[1], 0) / n
  let sxx = 0
  let sxy = 0
  for (const [x, y] of pts) {
    sxx += (x - mx) ** 2
    sxy += (x - mx) * (y - my)
  }
  const slope = sxx ? sxy / sxx : 0
  return { slope, intercept: my - slope * mx }
}

/** Input resistance in MΩ: the slope of mV against pA, times 1000. */
export function inputResistance(pts: [number, number][]) {
  return fitLine(pts).slope * 1000
}

type IvCurveProps = Omit<React.ComponentProps<"div">, "children"> & {
  sweeps: IvSweep[]
  /** Currents (pA) whose steady states are fitted; default the subthreshold sweeps at or below zero. */
  fitRange?: [number, number]
  /** Draw the early peak beside the steady state. */
  showPeak?: boolean
  color?: Color
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: IvFocus) => void
}

function IvCurve({ sweeps: given, fitRange, showPeak = true, color = "blue", height = 340, legend = true, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: IvCurveProps) {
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

  const sweeps = React.useMemo(() => [...given].sort((a, b) => a.current - b.current || (a.spikes ?? 0) - (b.spikes ?? 0)), [given])
  const quiet = (s: IvSweep) => !s.spikes
  const inFit = (s: IvSweep) => quiet(s) && (fitRange ? s.current >= fitRange[0] && s.current <= fitRange[1] : s.current <= 0)
  const fitted = sweeps.filter(inFit)
  const fit = fitted.length >= 2 ? fitLine(fitted.map((s) => [s.current, s.steady])) : null
  const rin = fit ? fit.slope * 1000 : null
  const vrest = fit ? fit.intercept : null
  const hue = `var(--${color})`

  const cs = sweeps.map((s) => s.current)
  const vs = sweeps.flatMap((s) => (quiet(s) ? [s.steady, ...(showPeak && s.peak != null ? [s.peak] : [])] : [s.steady]))
  const cStep = [10, 20, 25, 50, 100, 200].find((s) => (Math.max(...cs) - Math.min(...cs)) / s <= 8) ?? 500
  const cMin = Math.floor(Math.min(0, ...cs) / cStep) * cStep
  const cMax = Math.ceil(Math.max(0, ...cs) / cStep) * cStep
  const vStep = [2, 5, 10, 20].find((s) => (Math.max(...vs) - Math.min(...vs)) / s <= 6) ?? 50
  const vMin = Math.floor(Math.min(...vs) / vStep) * vStep
  const vMax = Math.ceil(Math.max(...vs) / vStep) * vStep

  const PAD = { l: 4, r: 52, t: 24, b: 40 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const x = (c: number) => PAD.l + ((c - cMin) / (cMax - cMin || 1)) * iw
  const y = (v: number) => PAD.t + ih - ((Math.max(vMin, Math.min(vMax, v)) - vMin) / (vMax - vMin || 1)) * ih

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null || !sweeps[active]) return cb.current?.(null)
    cb.current?.({ ...sweeps[active], fitted: inFit(sweeps[active]) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, sweeps])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    let best: number | null = null
    let d = 18
    sweeps.forEach((s, i) => {
      const dd = Math.min(Math.hypot(x(s.current) - mx, y(s.steady) - my), showPeak && s.peak != null && quiet(s) ? Math.hypot(x(s.current) - mx, y(s.peak) - my) : Infinity)
      if (dd < d) {
        d = dd
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") j = Math.min(sweeps.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const cTicks: number[] = []
  for (let c = cMin; c <= cMax + 1e-9; c += cStep) cTicks.push(c)
  const vTicks: number[] = []
  for (let v = vMin; v <= vMax + 1e-9; v += vStep) vTicks.push(v)
  const label =
    ariaLabel ??
    `I–V curve of ${sweeps.length} sweeps${rin != null ? `: input resistance ${rin.toFixed(0)} MΩ, resting potential ${vrest!.toFixed(1)} mV from ${fitted.length} sweeps` : ""}`

  const pill = (px: number, py: number, text: string, anchor: "start" | "end" = "start") => {
    const w = text.length * 6.7 + 18
    const x0 = anchor === "start" ? px : px - w
    return (
      <g>
        <rect x={x0} y={py - 11} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${hue} 18%, var(--background))`} />
        <text x={x0 + w / 2} y={py} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
          {text}
        </text>
      </g>
    )
  }

  return (
    <div data-slot="iv-curve" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, sweeps.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                active != null && sweeps[active]
                  ? `${sweeps[active].current} pA: steady ${sweeps[active].steady.toFixed(1)} mV${sweeps[active].peak != null ? `, peak ${sweeps[active].peak!.toFixed(1)} mV` : ""}${sweeps[active].spikes ? `, ${sweeps[active].spikes} spikes` : ""}`
                  : label,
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
            <text x={PAD.l} y={PAD.t - 10} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Membrane potential (mV)
            </text>
            {vTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {v}
              </text>
            ))}
            <line x1={x(0)} x2={x(0)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline-variant)" strokeDasharray="2 4" />
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + ih} y2={PAD.t + ih} stroke="var(--outline)" />
            {cTicks.map((c) => (
              <g key={c}>
                <line x1={x(c)} x2={x(c)} y1={PAD.t + ih} y2={PAD.t + ih + 5} stroke="var(--outline)" />
                <text x={x(c)} y={PAD.t + ih + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {c}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={PAD.t + ih + 36} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Current (pA)
            </text>
            {fit && (
              <line
                x1={x(cMin)}
                y1={y(fit.intercept + fit.slope * cMin)}
                x2={x(cMax)}
                y2={y(fit.intercept + fit.slope * cMax)}
                stroke={hue}
                strokeOpacity={0.45}
                strokeWidth={1.5}
                strokeDasharray="5 5"
              />
            )}
            {/* sag: a soft bar between peak and steady state */}
            {showPeak &&
              sweeps.map((s, i) =>
                quiet(s) && s.peak != null ? (
                  <line key={`g${i}`} x1={x(s.current)} x2={x(s.current)} y1={y(s.peak)} y2={y(s.steady)} stroke={`color-mix(in oklab, ${hue} 30%, transparent)`} strokeWidth={6} strokeLinecap="round" />
                ) : null
              )}
            {sweeps.map((s, i) => {
              const lit = active === i
              const dim = active != null && !lit
              const fitP = inFit(s)
              const fill = quiet(s) ? (fitP ? hue : `color-mix(in oklab, ${hue} 55%, var(--background))`) : "var(--outline-variant)"
              return (
                <g key={i} opacity={dim ? 0.4 : 1}>
                  {showPeak && quiet(s) && s.peak != null && <circle cx={x(s.current)} cy={y(s.peak)} r={lit ? 5.5 : 4.5} fill="var(--background)" stroke={fill} strokeWidth={1.75} />}
                  <circle cx={x(s.current)} cy={y(s.steady)} r={lit ? 6 : 5} fill={fill} stroke="var(--background)" strokeWidth={1.25} />
                </g>
              )
            })}
            {rin != null && pill(PAD.l + 8, PAD.t + 12, `Rin ${rin.toFixed(0)} MΩ`)}
            {vrest != null && (() => {
              const py = y(vrest)
              return (
                <g>
                  <circle cx={x(0)} cy={py} r={3.5} fill="var(--foreground)" />
                  {pill(x(0) - 10, py + 22, `Vrest ${vrest.toFixed(1)} mV`, "end")}
                </g>
              )
            })()}
            {active != null &&
              sweeps[active] &&
              (() => {
                const s = sweeps[active]
                const lines = [`${s.current} pA${s.spikes ? `, ${s.spikes} spikes` : ""}`, `steady ${s.steady.toFixed(1)} mV`, ...(s.peak != null && quiet(s) ? [`peak ${s.peak.toFixed(1)} mV`] : [])]
                const w = Math.max(...lines.map((l) => l.length)) * 6.7 + 24
                const h = 14 + lines.length * 17
                const px = x(s.current)
                const tx = px + 14 + w > width ? px - 14 - w : px + 14
                const ty = Math.max(0, Math.min(PAD.t + ih - h, y(s.steady) - h / 2))
                return (
                  <g>
                    <rect x={tx} y={ty} width={w} height={h} rx={12} fill="var(--inverse-surface)" />
                    {lines.map((l, k) => (
                      <text key={k} x={tx + 12} y={ty + 19 + k * 17} className={cn("text-[0.75rem] tabular-nums", k === 0 && "font-[600]")} fill="var(--inverse-foreground)">
                        {l}
                      </text>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5 text-[0.75rem]">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
            <span className="size-2.5 rounded-full" style={{ background: hue }} />
            Steady state
            <span className="text-muted-foreground">fitted</span>
          </span>
          {showPeak && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
              <span className="size-2.5 rounded-full border-[1.75px]" style={{ borderColor: hue }} />
              Peak
            </span>
          )}
          {sweeps.some((s) => !quiet(s)) && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
              <span className="size-2.5 rounded-full bg-outline-variant" />
              Fired
              <span className="text-muted-foreground">left out</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { IvCurve, type IvCurveProps }
