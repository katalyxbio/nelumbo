"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Motion Plot
 *
 * What moves between two structures of one protein, residue by residue, and
 * how loose each form is, in three panels over one residue axis:
 *
 * - The displacement of each C-alpha between the two forms (after fitting
 *   them on their stable core) as a 3px smooth line over a soft gradient,
 *   with a dotted `threshold` and the residues over it in color.
 * - Named `regions` (domains, a lid, a hinge) as pale bands through the
 *   panels with their names in pills at the top.
 * - The secondary structure as a thin strip (helices pills, strands arrows),
 *   then one line per `series` (B-factors of each structure, say) on their
 *   own axis.
 * - A focus line runs through all three and names the residue with its
 *   displacement and each series' value; the pointer moves it, and
 *   `selectable` makes the plot one keyboard stop where Left and Right walk
 *   the residues and `onActiveChange` gets the residue.
 *
 *   <MotionPlot displacement={d} secondary={ss} series={[{ name: "Open", values: bOpen }, { name: "Closed", values: bClosed }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type MotionRegion = { name: string; /** first and last residue number */ start: number; end: number }
export type MotionFocus = { index: number; number: number; letter?: string; displacement: number; values: { name: string; value: number }[]; moving: boolean } | null

type MotionPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Displacement of each residue, in angstroms. */
  displacement: number[]
  /** Helices and strands as [kind, first index, last index], indices from 0. */
  secondary?: ["H" | "E", number, number][]
  /** Lines under the strip, one value per residue each (B-factors, RMSF). */
  series?: { name: string; values: number[]; color?: Color }[]
  seriesLabel?: string
  regions?: MotionRegion[]
  sequence?: string
  firstNumber?: number
  /** Residues over this displacement are colored. Default 4. */
  threshold?: number
  unit?: string
  colors?: { moving?: Color; helix?: Color; strand?: Color }
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: MotionFocus) => void
}

const PAD = { l: 8, r: 44 }
const SERIES_HUES: Color[] = ["blue", "orange", "green", "purple"]

// a smooth path through points (Catmull-Rom to cubic Beziers)
function smooth(pts: [number, number][]) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("")
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`
  }
  return d
}

function MotionPlot({
  displacement,
  secondary = [],
  series = [],
  seriesLabel = "B-factor",
  regions = [],
  sequence,
  firstNumber = 1,
  threshold = 4,
  unit = "Å",
  colors,
  height = 440,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: MotionPlotProps) {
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
  const id = React.useId().replace(/:/g, "")

  const n = displacement.length
  const moving = `var(--${colors?.moving ?? "orange"})`
  const helix = `var(--${colors?.helix ?? "red"})`
  const strand = `var(--${colors?.strand ?? "blue"})`
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const top = { y: 34, h: Math.round(height * 0.4) }
  const strip = { y: top.y + top.h + 18, h: 20 }
  const bot = { y: strip.y + strip.h + 18, h: height - (strip.y + strip.h + 18) - 30 }
  const sx = (i: number) => PAD.l + 6 + (i / Math.max(1, n - 1)) * (iw - 12)

  const dMax = React.useMemo(() => {
    const m = Math.max(...displacement, threshold)
    const step = m <= 6 ? 1 : m <= 15 ? 2 : m <= 30 ? 5 : 10
    return Math.ceil(m / step) * step
  }, [displacement, threshold])
  const dStep = dMax <= 6 ? 1 : dMax <= 15 ? 2 : dMax <= 30 ? 5 : 10
  const sy = (v: number) => top.y + top.h - (Math.max(0, v) / dMax) * top.h
  const [sMin, sMax] = React.useMemo<[number, number]>(() => {
    const all = series.flatMap((s) => s.values).filter(Number.isFinite)
    if (!all.length) return [0, 1]
    const hi = Math.max(...all)
    const step = hi <= 30 ? 10 : hi <= 100 ? 20 : 50
    return [0, Math.ceil(hi / step) * step]
  }, [series])
  const sStep = sMax <= 30 ? 10 : sMax <= 100 ? 20 : 50
  const by = (v: number) => bot.y + bot.h - ((v - sMin) / (sMax - sMin || 1)) * bot.h

  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): MotionFocus =>
    i == null || i < 0 || i >= n
      ? null
      : {
          index: i,
          number: firstNumber + i,
          letter: sequence?.[i],
          displacement: displacement[i],
          values: series.map((s) => ({ name: s.name, value: s.values[i] })),
          moving: displacement[i] >= threshold,
        }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    if (mx < PAD.l || mx > PAD.l + iw || my < top.y - 10 || my > bot.y + bot.h + 6) return null
    return Math.max(0, Math.min(n - 1, Math.round(((mx - PAD.l - 6) / (iw - 12)) * (n - 1))))
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    const big = ev.shiftKey ? 10 : 1
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(n - 1, cursor + big)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - big)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = n - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const line = React.useMemo(() => smooth(displacement.map((v, i) => [sx(i), sy(v)] as [number, number])), [displacement, width, height, dMax]) // eslint-disable-line react-hooks/exhaustive-deps
  const f = focusOf(selected ?? (focused ? cursor : null))
  const over = displacement.filter((v) => v >= threshold).length
  const aria = ariaLabel ?? `Displacement of ${n} residues between two structures, ${over} over ${threshold} ${unit}`
  const dTicks: number[] = []
  for (let v = 0; v <= dMax; v += dStep) dTicks.push(v)
  const sTicks: number[] = []
  for (let v = sMin; v <= sMax; v += sStep) sTicks.push(v)
  const xStep = n <= 60 ? 10 : n <= 150 ? 25 : n <= 400 ? 50 : 100
  const xTicks: number[] = []
  for (let v = Math.ceil(firstNumber / xStep) * xStep; v < firstNumber + n; v += xStep) xTicks.push(v)

  return (
    <div data-slot="motion-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": n,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `Residue ${f.number}: displacement ${f.displacement.toFixed(1)} ${unit}` : aria,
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
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={moving} stopOpacity={0.28} />
                <stop offset="1" stopColor={moving} stopOpacity={0} />
              </linearGradient>
              <clipPath id={`${id}-clip`}>
                <rect x={PAD.l} y={top.y - 4} width={iw} height={top.h + 8} />
              </clipPath>
            </defs>
            {/* regions: pale bands through both panels, named at the top */}
            {regions.map((r) => {
              const a = sx(r.start - firstNumber) - 3
              const b = sx(r.end - firstNumber) + 3
              const w = r.name.length * 6.4 + 16
              return (
                <g key={r.name}>
                  <rect x={a} y={top.y - 4} width={b - a} height={bot.y + bot.h - top.y + 4} rx={10} fill="var(--surface-container)" opacity={0.7} />
                  <rect x={(a + b) / 2 - w / 2} y={top.y - 28} width={w} height={20} rx={10} fill="var(--surface-container-high)" />
                  <text x={(a + b) / 2} y={top.y - 18} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620]">
                    {r.name}
                  </text>
                </g>
              )
            })}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Displacement ({unit})
            </text>
            {dTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(threshold)} y2={sy(threshold)} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            <g clipPath={`url(#${id}-clip)`}>
              <path d={`${line}L${sx(n - 1)} ${sy(0)}L${sx(0)} ${sy(0)}Z`} fill={`url(#${id}-fill)`} />
              <path d={line} fill="none" stroke="var(--foreground)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
            </g>
            {/* residues over the threshold */}
            {displacement.map((v, i) => (v >= threshold ? <circle key={i} cx={sx(i)} cy={sy(v)} r={2.6} fill={moving} /> : null))}
            {/* secondary structure strip */}
            <line x1={sx(0)} x2={sx(n - 1)} y1={strip.y + strip.h / 2} y2={strip.y + strip.h / 2} stroke="var(--outline)" strokeWidth={2} strokeLinecap="round" />
            {secondary.map(([k, a, b], idx) => {
              const x0 = sx(a) - 2
              const x1 = sx(b) + 2
              const cy = strip.y + strip.h / 2
              if (k === "H") return <rect key={idx} x={x0} y={cy - 7} width={Math.max(6, x1 - x0)} height={14} rx={7} fill={helix} />
              return (
                <g key={idx} fill={strand}>
                  <rect x={x0} y={cy - 5} width={Math.max(4, x1 - x0 - 6)} height={10} rx={5} />
                  <path d={`M${x1 - 9} ${cy - 9}L${x1 + 1} ${cy}L${x1 - 9} ${cy + 9}Z`} stroke={strand} strokeWidth={3} strokeLinejoin="round" />
                </g>
              )
            })}
            {/* series */}
            {series.length > 0 && (
              <g>
                <text x={PAD.l} y={bot.y - 6} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  {seriesLabel}
                </text>
                {sTicks.map((t) => (
                  <text key={t} x={PAD.l + iw + 14} y={by(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                    {t}
                  </text>
                ))}
                <line x1={PAD.l} x2={PAD.l + iw} y1={by(0)} y2={by(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
                {series.map((s, k) => (
                  <path
                    key={s.name}
                    d={smooth(s.values.map((v, i) => [sx(i), by(v)] as [number, number]))}
                    fill="none"
                    stroke={`var(--${s.color ?? SERIES_HUES[k % SERIES_HUES.length]})`}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            )}
            {xTicks.map((t) => (
              <text key={t} x={sx(t - firstNumber)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            {active != null &&
              (() => {
                const fo = focusOf(active)!
                const x = sx(active)
                const parts = [`${fo.letter ?? ""}${fo.number}`, `Δ ${fo.displacement.toFixed(1)} ${unit}`, ...fo.values.map((v) => `${v.name} ${Math.round(v.value)}`)]
                const text = parts.join("  ")
                const w = text.length * 6.5 + 20
                const lx = Math.max(2, Math.min(width - w - 2, x - w / 2))
                return (
                  <g>
                    <line x1={x} x2={x} y1={top.y - 4} y2={bot.y + bot.h} stroke="var(--foreground)" strokeWidth={1.5} strokeLinecap="round" />
                    <circle cx={x} cy={sy(fo.displacement)} r={5} fill={fo.moving ? moving : "var(--foreground)"} stroke="var(--background)" strokeWidth={2} />
                    {series.map((s, k) => (
                      <circle
                        key={s.name}
                        cx={x}
                        cy={by(s.values[active])}
                        r={4}
                        fill={`var(--${s.color ?? SERIES_HUES[k % SERIES_HUES.length]})`}
                        stroke="var(--background)"
                        strokeWidth={2}
                      />
                    ))}
                    <rect x={lx} y={strip.y - 3} width={w} height={24} rx={12} fill="var(--inverse-surface)" />
                    <text
                      x={lx + w / 2}
                      y={strip.y + 9}
                      dy="0.35em"
                      textAnchor="middle"
                      className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums"
                      xmlSpace="preserve"
                    >
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5" role="list" aria-label="Key">
        <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground">
          <span className="size-2.5 rounded-full" style={{ background: moving }} />
          {over} residues over {threshold} {unit}
        </span>
        {series.map((s, k) => (
          <span key={s.name} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="h-1 w-4 rounded-full" style={{ background: `var(--${s.color ?? SERIES_HUES[k % SERIES_HUES.length]})` }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  )
}

export { MotionPlot, type MotionPlotProps }
