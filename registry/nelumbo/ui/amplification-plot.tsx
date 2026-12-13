"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Amplification Plot
 *
 * qPCR fluorescence over cycles, a curve per well, with the threshold and
 * each well's quantification cycle (Cq), on a linear or a log axis:
 *
 * - Curves are 3px lines in their group's hue (a sample, a dilution); the
 *   threshold a dotted line across, and each Cq a dot where its curve
 *   crosses it (interpolated on log fluorescence between cycles).
 * - Chips give each group's mean Cq and spread; when the groups carry a
 *   `quantity`, a further chip gives the standard curve's slope, efficiency
 *   (10^(-1/slope) - 1) and R².
 * - Pointing at a curve names it and its Cq; `selectable` makes the plot one
 *   keyboard stop where the arrows walk the wells and `onActiveChange` gets
 *   the one in focus.
 *
 *   <AmplificationPlot cycles={cycles} wells={[{ name: "A1", group: "1:10", values }]} threshold={0.1} />
 *
 * Helpers: `quantificationCycle`, `efficiency`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

/** The fractional cycle where a curve first crosses the threshold, interpolated on log fluorescence; null if it never does. */
export function quantificationCycle(cycles: number[], values: number[], threshold: number) {
  for (let i = 1; i < values.length; i++) {
    if (values[i] >= threshold && values[i - 1] < threshold) {
      const a = Math.log(Math.max(1e-9, values[i - 1]))
      const b = Math.log(values[i])
      const t = (Math.log(threshold) - a) / (b - a || 1)
      return cycles[i - 1] + t * (cycles[i] - cycles[i - 1])
    }
  }
  return null
}

/** Slope, intercept, R² and amplification efficiency of Cq against log10 quantity. */
export function efficiency(points: [quantity: number, cq: number][]) {
  const xs = points.map((p) => Math.log10(p[0]))
  const ys = points.map((p) => p[1])
  const n = xs.length
  const mx = xs.reduce((s, v) => s + v, 0) / n
  const my = ys.reduce((s, v) => s + v, 0) / n
  const sxy = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0)
  const sxx = xs.reduce((s, v) => s + (v - mx) ** 2, 0)
  const syy = ys.reduce((s, v) => s + (v - my) ** 2, 0)
  const slope = sxy / sxx
  return { slope, intercept: my - slope * mx, r2: (sxy * sxy) / (sxx * syy), efficiency: 10 ** (-1 / slope) - 1 }
}

export type AmplificationWell = { name: string; group?: string; values: number[] }
export type AmplificationFocus = { name: string; group?: string; cq: number | null; cycle: number; value: number } | null

type AmplificationPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  cycles: number[]
  wells: AmplificationWell[]
  /** Default: a tenth of the median plateau. */
  threshold?: number
  /** "linear" or "log" fluorescence. Default "linear". */
  scale?: "linear" | "log"
  /** Group order, colors and known quantities (for the standard curve). */
  groups?: { name: string; color?: Color; quantity?: number }[]
  yLabel?: string
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: AmplificationFocus) => void
}

const HUES: Color[] = ["blue", "cyan", "green", "amber", "orange", "red", "pink", "purple"]
const PAD = { l: 8, r: 52, t: 30, b: 40 }

function AmplificationPlot({
  cycles,
  wells,
  threshold,
  scale = "linear",
  groups,
  yLabel = "Fluorescence",
  height = 360,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: AmplificationPlotProps) {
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

  const groupNames = React.useMemo(() => groups?.map((g) => g.name) ?? [...new Set(wells.map((w) => w.group ?? w.name))], [groups, wells])
  const colorOf = (g: string | undefined) => {
    const k = Math.max(0, groupNames.indexOf(g ?? ""))
    return `var(--${groups?.[k]?.color ?? HUES[k % HUES.length]})`
  }
  const th = React.useMemo(() => {
    if (threshold != null) return threshold
    const plateaus = wells.map((w) => Math.max(...w.values)).sort((a, b) => a - b)
    return plateaus[Math.floor(plateaus.length / 2)] / 10
  }, [threshold, wells])
  const cqs = React.useMemo(() => wells.map((w) => quantificationCycle(cycles, w.values, th)), [wells, cycles, th])
  const stats = groupNames.map((g) => {
    const v = cqs.filter((c, i) => c != null && (wells[i].group ?? wells[i].name) === g) as number[]
    const m = v.reduce((s, x) => s + x, 0) / (v.length || 1)
    const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, v.length - 1))
    return { name: g, mean: v.length ? m : null, sd, n: v.length }
  })
  const std = React.useMemo(() => {
    if (!groups?.some((g) => g.quantity)) return null
    const pts: [number, number][] = []
    wells.forEach((w, i) => {
      const q = groups.find((g) => g.name === (w.group ?? w.name))?.quantity
      if (q && cqs[i] != null) pts.push([q, cqs[i]!])
    })
    return pts.length >= 3 ? efficiency(pts) : null
  }, [groups, wells, cqs])

  const c0 = cycles[0]
  const c1 = cycles[cycles.length - 1]
  const all = wells.flatMap((w) => w.values)
  const vMax = Math.max(...all)
  const logLo = Math.log10(Math.max(1e-4, vMax / 1e4))
  const logHi = Math.ceil(Math.log10(vMax))
  const yMax = React.useMemo(() => {
    const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => vMax / s <= 6) ?? 10000
    return Math.ceil(vMax / step) * step
  }, [vMax])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (c: number) => PAD.l + 4 + ((c - c0) / (c1 - c0 || 1)) * (iw - 8)
  const sy = (v: number) =>
    scale === "log" ? PAD.t + ih - ((Math.log10(Math.max(10 ** logLo, v)) - logLo) / (logHi - logLo || 1)) * ih : PAD.t + ih - (Math.max(Math.min(0, v), v) / yMax) * ih

  const [hover, setHover] = React.useState<number | null>(null)
  const [hoverGroup, setHoverGroup] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const litGroup = hoverGroup ?? (active != null ? (wells[active].group ?? wells[active].name) : null)
  const focusOf = (i: number | null): AmplificationFocus => {
    if (i == null || !wells[i]) return null
    const c = cqs[i]
    const j = c != null ? Math.min(cycles.length - 1, Math.max(0, Math.round(c - c0))) : cycles.length - 1
    return { name: wells[i].name, group: wells[i].group, cq: c, cycle: cycles[j], value: wells[i].values[j] }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, th])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const j = Math.max(0, Math.min(cycles.length - 1, Math.round(((mx - PAD.l - 4) / (iw - 8)) * (c1 - c0))))
    let best: number | null = null
    let bd = 12
    wells.forEach((w, i) => {
      const d = Math.abs(sy(w.values[j]) - my)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(wells.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = wells.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const path = (v: number[]) => v.map((y, i) => `${i ? "L" : "M"}${sx(cycles[i]).toFixed(1)} ${sy(y).toFixed(1)}`).join("")
  const yTicks =
    scale === "log" ? Array.from({ length: Math.floor(logHi - Math.ceil(logLo)) + 1 }, (_, i) => 10 ** (Math.ceil(logLo) + i)) : Array.from({ length: 6 }, (_, i) => (yMax / 5) * i)
  const xTicks: number[] = []
  for (let c = Math.ceil(c0 / 5) * 5; c <= c1; c += 5) xTicks.push(c)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `Amplification of ${wells.length} wells, threshold ${+th.toPrecision(3)}`

  return (
    <div data-slot="amplification-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": wells.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${f.name}: Cq ${f.cq != null ? f.cq.toFixed(2) : "none"}` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {+t.toPrecision(3)}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + ih} y2={PAD.t + ih} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((c) => (
              <text key={c} x={sx(c)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {c}
              </text>
            ))}
            <text x={PAD.l + iw} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Cycle
            </text>
            {wells.map((w, i) => {
              const g = w.group ?? w.name
              const on = litGroup == null || litGroup === g
              return (
                <path
                  key={w.name}
                  d={path(w.values)}
                  fill="none"
                  stroke={colorOf(g)}
                  strokeWidth={active === i ? 3.5 : 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={on ? 1 : 0.18}
                />
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(th)} y2={sy(th)} stroke="var(--foreground)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            <text x={PAD.l + 2} y={sy(th) - 8} className="fill-muted-foreground text-[0.6875rem] font-[560] tabular-nums">
              Threshold {+th.toPrecision(3)}
            </text>
            {wells.map((w, i) => {
              const c = cqs[i]
              const g = w.group ?? w.name
              const on = litGroup == null || litGroup === g
              return c != null ? (
                <circle key={w.name} cx={sx(c)} cy={sy(th)} r={active === i ? 5.5 : 3.5} fill={colorOf(g)} stroke="var(--background)" strokeWidth={1.5} opacity={on ? 1 : 0.18} />
              ) : null
            })}
            {active != null &&
              (() => {
                const fo = focusOf(active)!
                const x = fo.cq != null ? sx(fo.cq) : sx(c1)
                const y = sy(th)
                const text = `${fo.name}  Cq ${fo.cq != null ? fo.cq.toFixed(2) : "none"}`
                const w = text.length * 6.6 + 18
                let lx = x + 12
                if (lx + w > width - 4) lx = x - 12 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={9} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={y + 10} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y + 21} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Groups">
          {std && (
            <span
              role="listitem"
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground tabular-nums"
            >
              Efficiency {(std.efficiency * 100).toFixed(1)}%
              <span className="font-[400] text-muted-foreground">
                slope {std.slope.toFixed(2)}, R² {std.r2.toFixed(3)}
              </span>
            </span>
          )}
          {stats.map((s) => (
            <span
              key={s.name}
              role="listitem"
              onPointerEnter={() => setHoverGroup(s.name)}
              onPointerLeave={() => setHoverGroup(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                litGroup === s.name ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(s.name) }} />
              {s.name}
              <span className="tabular-nums text-muted-foreground">{s.mean != null ? `Cq ${s.mean.toFixed(2)}${s.n > 1 ? ` ± ${s.sd.toFixed(2)}` : ""}` : "no Cq"}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { AmplificationPlot, type AmplificationPlotProps }
