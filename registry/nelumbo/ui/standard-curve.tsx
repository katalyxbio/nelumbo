"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { fitLogLogistic, logLogistic, type LogLogistic } from "@/registry/nelumbo/ui/dose-response-plot"

/**
 * Nelumbo Standard Curve
 *
 * An assay's calibration (ELISA, qPCR, Bradford) and the samples read off
 * it: signal against the standards' known concentrations on a log axis, a
 * four-parameter log-logistic fitted through them, and each unknown carried
 * from its signal across to the curve and down to its concentration.
 *
 * - The standards are dots, the curve a 3px line, and the range between the
 *   lowest and highest standard (`range`) a pale band: an unknown read
 *   outside it is drawn hollow and marked as out of range.
 * - Each unknown is a ring on the curve with dotted guides to both axes;
 *   when an unknown has a `known` concentration, the chips give its
 *   recovery (read over known).
 * - Pointing at a standard or an unknown names it; `selectable` makes the
 *   plot one keyboard stop where the arrows walk the unknowns and
 *   `onActiveChange` gets the one in focus.
 *
 *   <StandardCurve standards={[[0.05, 0.05], [0.2, 0.16], …]} unknowns={[{ name: "S1", signal: 0.44 }]} />
 *
 * Helper: `readConcentration` (the inverse of the fitted curve).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

/** The concentration that gives a signal on a fitted curve, or null when the signal is outside its asymptotes. */
export function readConcentration(signal: number, p: LogLogistic) {
  const r = (p.d - p.c) / (signal - p.c) - 1
  if (!(r > 0) || !Number.isFinite(r)) return null
  return p.e * Math.exp(Math.log(r) / p.b)
}

export type StandardUnknown = { name: string; signal: number; /** the true concentration, when it is known (a spike, a control) */ known?: number }
export type StandardFocus = { kind: "standard" | "unknown"; name: string; signal: number; concentration: number | null; inRange: boolean; known?: number } | null

type StandardCurveProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** [concentration, signal] for each standard well. */
  standards: [number, number][]
  unknowns?: StandardUnknown[]
  /** The concentrations that may be read: default the lowest and highest standard. */
  range?: [number, number]
  fit?: LogLogistic
  color?: Color
  unknownColor?: Color
  xLabel?: string
  yLabel?: string
  unit?: string
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: StandardFocus) => void
}

const PAD = { l: 8, r: 48, t: 30, b: 40 }
const fmt = (v: number) => (v >= 100 ? `${Math.round(v)}` : v >= 1 ? `${+v.toPrecision(3)}` : `${+v.toPrecision(2)}`)

function StandardCurve({
  standards,
  unknowns = [],
  range,
  fit,
  color = "blue",
  unknownColor = "orange",
  xLabel = "Concentration",
  yLabel = "Signal",
  unit = "",
  height = 360,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: StandardCurveProps) {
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

  const p = React.useMemo(() => fit ?? fitLogLogistic(standards), [fit, standards])
  const conc = standards.map((s) => s[0]).filter((x) => x > 0)
  const [lo, hi] = range ?? [Math.min(...conc), Math.max(...conc)]
  const reads = React.useMemo(
    () =>
      unknowns.map((u) => {
        const c = readConcentration(u.signal, p)
        return { ...u, concentration: c, inRange: c != null && c >= lo * 0.999 && c <= hi * 1.001 }
      }),
    [unknowns, p, lo, hi],
  )
  const xs = [...conc, ...reads.map((r) => r.concentration ?? 0).filter((x) => x > 0)]
  const lx0 = Math.floor(Math.log10(Math.min(...xs)) * 2) / 2
  const lx1 = Math.ceil(Math.log10(Math.max(...xs)) * 2) / 2
  const ys = React.useMemo(() => [...standards.map((s) => s[1]), ...unknowns.map((u) => u.signal)], [standards, unknowns])
  const yMax = React.useMemo(() => {
    const m = Math.max(...ys)
    const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find((s) => m / s <= 6) ?? 10000
    return Math.ceil(m / step) * step
  }, [ys])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (x: number) => PAD.l + 6 + ((Math.log10(x) - lx0) / (lx1 - lx0 || 1)) * (iw - 12)
  const sy = (y: number) => PAD.t + ih - (Math.max(0, y) / yMax) * ih
  const ink = `var(--${color})`
  const uink = `var(--${unknownColor})`

  type Id = ["s" | "u", number]
  const [hover, setHover] = React.useState<Id | null>(null)
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active: Id | null = hover ?? (focused && selectable && reads.length ? ["u", cursor] : selected)
  const focusOf = (a: Id | null): StandardFocus => {
    if (!a) return null
    if (a[0] === "s") {
      const [c, s] = standards[a[1]]
      return { kind: "standard", name: `Standard ${fmt(c)}${unit ? ` ${unit}` : ""}`, signal: s, concentration: c, inRange: true }
    }
    const r = reads[a[1]]
    return r ? { kind: "unknown", name: r.name, signal: r.signal, concentration: r.concentration, inRange: r.inRange, known: r.known } : null
  }
  const key = active ? active.join(".") : ""
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const posU = (i: number) => {
    const r = reads[i]
    return [r.concentration != null && r.concentration > 0 ? sx(Math.min(10 ** lx1, Math.max(10 ** lx0, r.concentration))) : PAD.l + 6, sy(r.signal)] as [number, number]
  }
  const at = (ev: React.PointerEvent): Id | null => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: Id | null = null
    let bd = 14 * 14
    reads.forEach((_, i) => {
      const [x, y] = posU(i)
      const d = (x - mx) ** 2 + (y - my) ** 2
      if (d < bd) {
        bd = d
        best = ["u", i]
      }
    })
    standards.forEach(([c, s], i) => {
      const d = (sx(c) - mx) ** 2 + (sy(s) - my) ** 2
      if (d < bd) {
        bd = d
        best = ["s", i]
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!reads.length) return
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(reads.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = reads.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(["u", next])
  }

  let curve = ""
  for (let i = 0; i <= 120; i++) {
    const lx = lx0 + ((lx1 - lx0) * i) / 120
    curve += `${i ? "L" : "M"}${sx(10 ** lx).toFixed(1)} ${sy(Math.min(yMax, logLogistic(10 ** lx, p))).toFixed(1)}`
  }
  const xTicks: number[] = []
  for (let e = Math.ceil(lx0); e <= Math.floor(lx1); e++) xTicks.push(10 ** e)
  const yTicks = Array.from({ length: 6 }, (_, i) => (yMax / 5) * i)
  const f = focusOf(selected ?? (focused && reads.length ? ["u", cursor] : null))
  const inRange = reads.filter((r) => r.inRange).length
  const aria = ariaLabel ?? `Standard curve of ${standards.length} standards, ${reads.length} samples read, ${inRange} in range`
  const withKnown = reads.filter((r) => r.known != null && r.concentration != null && r.inRange)
  const recovery = withKnown.length ? withKnown.map((r) => r.concentration! / r.known!) : []
  const meanRec = recovery.length ? recovery.reduce((s, v) => s + v, 0) / recovery.length : null

  return (
    <div data-slot="standard-curve" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": Math.max(1, reads.length),
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f
                ? `${f.name}: signal ${f.signal}, ${f.concentration != null ? `${fmt(f.concentration)} ${unit}` : "off the curve"}${f.inRange ? "" : ", out of range"}`
                : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a && a[0] === "u") setCursor(a[1])
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* the range that may be read */}
            <rect x={sx(lo) - 4} y={PAD.t - 6} width={sx(hi) - sx(lo) + 8} height={ih + 6} rx={12} fill="var(--surface-container)" opacity={0.8} />
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {+t.toPrecision(3)}
              </text>
            ))}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(0) + 6} y2={sy(0) + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {fmt(t)}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xLabel}
            </text>
            {/* guides of the unknown in focus, then the curve */}
            {active?.[0] === "u" &&
              reads[active[1]] &&
              (() => {
                const [x, y] = posU(active[1])
                return (
                  <g stroke={uink} strokeWidth={2} strokeDasharray="0 5" strokeLinecap="round">
                    <line x1={width - PAD.r} x2={x} y1={y} y2={y} />
                    <line x1={x} x2={x} y1={y} y2={sy(0)} />
                  </g>
                )
              })()}
            <path d={curve} fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            {standards.map(([c, s], i) => (
              <circle
                key={i}
                cx={sx(c)}
                cy={sy(s)}
                r={active?.[0] === "s" && active[1] === i ? 6 : 4}
                fill={ink}
                stroke="var(--background)"
                strokeWidth={active?.[0] === "s" && active[1] === i ? 2 : 0}
              />
            ))}
            {reads.map((r, i) => {
              const [x, y] = posU(i)
              const on = active?.[0] === "u" && active[1] === i
              return <circle key={r.name} cx={x} cy={y} r={on ? 6.5 : 5} fill={r.inRange ? uink : "var(--background)"} stroke={uink} strokeWidth={2.5} />
            })}
            {active &&
              (() => {
                const fo = focusOf(active)
                if (!fo) return null
                const [x, y] = active[0] === "u" ? posU(active[1]) : [sx(standards[active[1]][0]), sy(standards[active[1]][1])]
                const read = fo.concentration != null ? `${fmt(fo.concentration)}${unit ? ` ${unit}` : ""}` : "off the curve"
                const text = `${fo.name}  ${+fo.signal.toPrecision(3)} → ${read}${fo.inRange ? "" : "  out of range"}${fo.known != null && fo.concentration != null ? `  ${Math.round((fo.concentration / fo.known) * 100)}%` : ""}`
                const w = text.length * 6.4 + 18
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={10} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={y - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Summary">
          <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="size-2.5 rounded-full" style={{ background: ink }} />
            {standards.length} standards
            <span className="tabular-nums text-muted-foreground">
              ED50 {fmt(p.e)}
              {unit ? ` ${unit}` : ""}, slope {Math.abs(p.b).toFixed(2)}
            </span>
          </span>
          {reads.length > 0 && (
            <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: uink }} />
              {reads.length} samples
              <span className="tabular-nums text-muted-foreground">{inRange} in range</span>
            </span>
          )}
          {meanRec != null && (
            <span
              role="listitem"
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground tabular-nums"
            >
              Recovery {Math.round(meanRec * 100)}%
              <span className="font-[400] text-muted-foreground">
                {Math.round(Math.min(...recovery) * 100)} to {Math.round(Math.max(...recovery) * 100)}%
              </span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { StandardCurve, type StandardCurveProps }
