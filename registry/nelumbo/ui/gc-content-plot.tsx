"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo GC Content Plot
 *
 * How many reads have each GC content, against the normal curve a clean
 * library of one genome would give, FastQC's "per sequence GC content", in
 * the chart family's language:
 *
 * - Each read set's distribution as a soft area with a line on top, and its
 *   fitted normal as a dashed line in the same hue.
 * - A pill per read set with how far it strays from that curve (the share of
 *   reads outside it), amber past `warn` and red past `fail`, in words.
 * - The genome's own GC, when given, as a dashed rule with a pill; the value
 *   axis on the right, no grid.
 * - Pointing at the plot reads off every set at that GC; a chip lights its
 *   set. `selectable` walks the percentages with the arrows and
 *   `onActiveChange` gets the one in focus.
 *
 *   <GcContentPlot series={[{ name: "Read 1", counts }]} reference={50.8} />
 *
 * Helpers: `gcModel` fits the normal curve as FastQC does (its centre the
 * mode, averaged over the neighbours within 10% of it; its spread from all
 * reads around that centre) and gives the deviation.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "orange", "purple", "cyan"]

export type GcModel = { mode: number; sd: number; theoretical: number[]; deviation: number }
export type GcSeries = { name: string; counts: number[]; color?: Color }
export type GcFocus = { gc: number; values: { name: string; count: number; expected: number }[] } | null

/** The fitted normal and the deviation (0 to 1) of `counts`, indexed by GC percent. */
export function gcModel(counts: number[]): GcModel {
  const n = counts.length
  const total = counts.reduce((a, b) => a + b, 0) || 1
  let top = 0
  for (let i = 1; i < n; i++) if (counts[i] > counts[top]) top = i
  const near = (i: number) => counts[i] > counts[top] - counts[top] / 10
  let sum = top
  let k = 0
  let offTop = true
  let offBottom = true
  for (let i = top + 1; i < n; i++) {
    if (!near(i)) {
      offTop = false
      break
    }
    sum += i
    k++
  }
  for (let i = top - 1; i >= 0; i--) {
    if (!near(i)) {
      offBottom = false
      break
    }
    sum += i
    k++
  }
  const mode = offTop || offBottom ? top : sum / (k + 1)
  const sd = Math.sqrt(counts.reduce((s, c, i) => s + c * (i - mode) ** 2, 0) / Math.max(1, total - 1)) || 1
  const theoretical = counts.map((_, i) => (Math.exp(-((i - mode) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI))) * total)
  const deviation = counts.reduce((s, c, i) => s + Math.abs(c - theoretical[i]), 0) / total
  return { mode, sd, theoretical, deviation }
}

type GcContentPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: GcSeries[]
  /** The genome's GC percent, drawn as a rule. */
  reference?: number
  /** Show the fitted normal of each set. */
  theory?: boolean
  /** Deviation (0 to 1) past which a set is flagged. */
  warn?: number
  fail?: number
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: GcFocus) => void
}

const fmtN = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1)}k` : Math.round(v).toLocaleString("en-US"))

function GcContentPlot({
  series,
  reference,
  theory = true,
  warn = 0.15,
  fail = 0.3,
  height = 260,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: GcContentPlotProps) {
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

  const models = React.useMemo(() => series.map((s) => gcModel(s.counts)), [series])
  const colOf = (i: number) => `var(--${series[i].color ?? HUES[i % HUES.length]})`
  const PAD = { l: 4, r: 56, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const peak = Math.max(1, ...series.map((s) => Math.max(...s.counts)), ...(theory ? models.map((m) => Math.max(...m.theoretical)) : []))
  const mag = 10 ** Math.floor(Math.log10(peak))
  const yStep = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => peak / s <= 5) ?? mag * 10
  const yTop = Math.ceil(peak / yStep) * yStep
  const x = (g: number) => PAD.l + (g / 100) * iw
  const y = (v: number) => PAD.t + ih - (v / yTop) * ih

  const [hover, setHover] = React.useState<{ i: number | null; s: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(50)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeS = hover?.s ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ gc: active, values: series.map((s, i) => ({ name: s.name, count: s.counts[active] ?? 0, expected: models[i].theoretical[active] ?? 0 })) })
  }, [active, series, models])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l - 4 || mx > PAD.l + iw + 4 || my < PAD.t - 8 || my > PAD.t + ih + 8) return null
    return { i: Math.max(0, Math.min(100, Math.round(((mx - PAD.l) / iw) * 100))), s: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(100, j + (ev.shiftKey ? 10 : 1))
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - (ev.shiftKey ? 10 : 1))
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const verdict = (d: number) => (d > fail ? { c: "red", w: "fail" } : d > warn ? { c: "amber", w: "warn" } : { c: "green", w: "pass" })
  const label =
    ariaLabel ??
    `GC content of ${series.length} read sets: ${series.map((s, i) => `${s.name} centred at ${models[i].mode.toFixed(0)}%, ${Math.round(models[i].deviation * 100)}% off the normal curve`).join("; ")}`
  const path = (vals: number[]) => vals.map((v, g) => `${g ? "L" : "M"}${x(g).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  const yTicks: number[] = []
  for (let v = 0; v <= yTop + 1e-9; v += yStep) yTicks.push(v)

  return (
    <div data-slot="gc-content-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": 100,
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `${active}% GC: ${series.map((s) => `${s.name} ${fmtN(s.counts[active] ?? 0)} reads`).join(", ")}` : label,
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
              Reads
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmtN(v)}
              </text>
            ))}
            {series.map((s, si) => {
              const dim = activeS != null && activeS !== si
              const d = path(s.counts)
              return (
                <g key={s.name} opacity={dim ? 0.15 : 1}>
                  <path d={`${d}L${x(100)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={`color-mix(in oklab, ${colOf(si)} ${series.length > 1 ? 12 : 20}%, transparent)`} />
                  <path d={d} fill="none" stroke={colOf(si)} strokeWidth={2} strokeLinejoin="round" />
                  {theory && <path d={path(models[si].theoretical)} fill="none" stroke={colOf(si)} strokeWidth={1.5} strokeDasharray="4 4" opacity={0.85} />}
                </g>
              )
            })}
            {reference != null && (
              <g>
                <line x1={x(reference)} x2={x(reference)} y1={PAD.t + 14} y2={y(0)} stroke="var(--foreground)" strokeOpacity={0.5} strokeDasharray="2 3" />
                <rect x={x(reference) - 52} y={PAD.t - 6} width={104} height={20} rx={10} fill="var(--background)" stroke="var(--outline-variant)" />
                <text x={x(reference)} y={PAD.t + 4} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[600] tabular-nums">
                  {`Genome ${reference}%`}
                </text>
              </g>
            )}
            {theory &&
              series.map((s, si) => {
                const v = verdict(models[si].deviation)
                const txt = `${s.name}: ${Math.round(models[si].deviation * 100)}% off, ${v.w}`
                const w = txt.length * 6.4 + 22
                return (
                  <g key={s.name} opacity={activeS != null && activeS !== si ? 0.3 : 1}>
                    <rect x={PAD.l + iw - w} y={PAD.t + 6 + si * 26} width={w} height={22} rx={11} fill={`color-mix(in oklab, var(--${v.c}) 18%, var(--background))`} />
                    <circle cx={PAD.l + iw - w + 12} cy={PAD.t + 17 + si * 26} r={4} fill={colOf(si)} />
                    <text x={PAD.l + iw - w + 21} y={PAD.t + 17 + si * 26} dy="0.35em" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                      {txt}
                    </text>
                  </g>
                )
              })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {[0, 20, 40, 60, 80, 100].map((g) => (
              <g key={g}>
                <line x1={x(g)} x2={x(g)} y1={y(0)} y2={y(0) + 5} stroke="var(--outline)" />
                <text x={x(g)} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {g}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(0) + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              GC content of the read (%)
            </text>
            {active != null &&
              (() => {
                const cx = x(active)
                const tw = 220
                const th = 30 + series.length * 20
                const tx = cx + 14 + tw > PAD.l + iw ? cx - 14 - tw : cx + 14
                const ty = PAD.t + ih / 2 - th / 2
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(0)} stroke="var(--outline)" />
                    {series.map((s, i) => (
                      <circle key={s.name} cx={cx} cy={y(s.counts[active] ?? 0)} r={4} fill={colOf(i)} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${active}% GC`}
                    </text>
                    {theory && (
                      <text x={tx + tw - 12} y={ty + 19} textAnchor="end" className="text-[0.6875rem]" fill="var(--inverse-foreground)" opacity={0.7}>
                        reads, expected
                      </text>
                    )}
                    {series.map((s, k) => (
                      <g key={s.name}>
                        <circle cx={tx + 17} cy={ty + 38 + k * 20} r={4} fill={colOf(k)} />
                        <text x={tx + 28} y={ty + 38 + k * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {s.name}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + k * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {theory ? `${fmtN(s.counts[active] ?? 0)}, ${fmtN(models[k].theoretical[active] ?? 0)}` : fmtN(s.counts[active] ?? 0)}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {series.map((s, i) => (
            <span
              key={s.name}
              onPointerEnter={() => setHover({ i: null, s: i })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeS != null && activeS !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeS === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {s.name}
              <span className="text-muted-foreground tabular-nums">{`centred at ${models[i].mode.toFixed(1)}%, sd ${models[i].sd.toFixed(1)}`}</span>
            </span>
          ))}
          {theory && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
              <span className="w-3.5 border-t-2 border-dashed border-muted-foreground" />
              Normal curve, fitted
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { GcContentPlot, type GcContentPlotProps }
