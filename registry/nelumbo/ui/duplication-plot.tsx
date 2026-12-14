"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Duplication Plot
 *
 * How often the reads' sequences recur, FastQC's "sequence duplication
 * levels", in the chart family's language:
 *
 * - A group of pill bars per duplication level (seen once, twice, … more
 *   than ten thousand times), one bar per read set, each the share of all
 *   reads at that level; the value axis on the right, no grid.
 * - A pill per read set with what would be left after removing duplicates,
 *   amber under `warn` and red under `fail`, in words.
 * - High levels that hold reads at all are labelled with their share, since
 *   a sliver there (an adapter dimer, a PCR jackpot) is usually the point.
 * - Pointing at a level lists every set; a chip lights its set.
 *   `selectable` walks the levels with the arrows and `onActiveChange` gets
 *   the one in focus.
 *
 *   <DuplicationPlot levels={["1", "2", …, ">10k"]} series={[{ name: "Read 1", percent, remaining: 0.86 }]} />
 *
 * Helpers: `duplicationLevels` bins a map of copy counts into FastQC's
 * levels and gives each one's share of reads and the share left after
 * deduplication.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "orange", "purple", "cyan"]

export const DUPLICATION_LEVELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ">10", ">50", ">100", ">500", ">1k", ">5k", ">10k"]
const LOWER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 50, 100, 500, 1000, 5000, 10000]

export type DuplicationSeries = {
  name: string
  /** Share of all reads at each level, in percent, in the order of `levels`. */
  percent: number[]
  /** Share of reads left after deduplication, 0 to 1. */
  remaining?: number
  color?: Color
}
export type DuplicationFocus = { level: string; values: { name: string; percent: number }[] } | null

/**
 * `copies` maps each distinct sequence to how many times it was seen. Gives
 * each level's share of reads (percent) and the share left if every
 * sequence were kept once.
 */
export function duplicationLevels(copies: Iterable<number>) {
  const reads = new Array(LOWER.length).fill(0)
  let total = 0
  let distinct = 0
  for (const c of copies) {
    // levels 1 to 9 are exact; from 10 on a level holds everything up to the next (">10" is 10 to 49)
    let k = LOWER.length - 1
    while (k > 0 && c < LOWER[k]) k--
    reads[k] += c
    total += c
    distinct++
  }
  return { percent: reads.map((r) => (total ? (r / total) * 100 : 0)), remaining: total ? distinct / total : 1 }
}

type DuplicationPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: DuplicationSeries[]
  levels?: string[]
  warn?: number
  fail?: number
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: DuplicationFocus) => void
}

const fmtP = (v: number) => (v === 0 ? "0%" : v < 0.1 ? "<0.1%" : v < 10 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`)

function DuplicationPlot({
  series,
  levels = DUPLICATION_LEVELS,
  warn = 0.7,
  fail = 0.5,
  height = 240,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: DuplicationPlotProps) {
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

  const colOf = (i: number) => `var(--${series[i].color ?? HUES[i % HUES.length]})`
  const n = levels.length
  const PAD = { l: 4, r: 48, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const peak = Math.max(1, ...series.flatMap((s) => s.percent))
  const yTop = Math.ceil(peak / 25) * 25
  const y = (v: number) => PAD.t + ih - (v / yTop) * ih
  const slot = iw / n
  const inner = Math.min(slot * 0.72, series.length * 18)
  const bw = inner / series.length
  const xOf = (li: number, si: number) => PAD.l + li * slot + (slot - inner) / 2 + si * bw

  const [hover, setHover] = React.useState<{ i: number | null; s: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeS = hover?.s ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ level: levels[active], values: series.map((s) => ({ name: s.name, percent: s.percent[active] ?? 0 })) })
  }, [active, series, levels])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < PAD.t - 8 || my > PAD.t + ih + 24) return null
    return { i: Math.max(0, Math.min(n - 1, Math.floor((mx - PAD.l) / slot))), s: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const verdict = (r: number) => (r < fail ? { c: "red", w: "fail" } : r < warn ? { c: "amber", w: "warn" } : { c: "green", w: "pass" })
  const label =
    ariaLabel ??
    `Duplication levels of ${series.length} read sets: ${series.map((s) => `${s.name} ${fmtP(s.percent[0] ?? 0)} seen once${s.remaining != null ? `, ${Math.round(s.remaining * 100)}% left after deduplication` : ""}`).join("; ")}`
  const yTicks: number[] = []
  for (let v = 0; v <= yTop + 1e-9; v += 25) yTicks.push(v)

  return (
    <div data-slot="duplication-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": n - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `Seen ${levels[active]} times: ${series.map((s) => `${s.name} ${fmtP(s.percent[active] ?? 0)}`).join(", ")}` : label,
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
              Share of reads
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {`${v}%`}
              </text>
            ))}
            {active != null && <rect x={PAD.l + active * slot + 2} y={PAD.t} width={slot - 4} height={ih + 28} rx={12} fill="var(--surface-container-high)" />}
            {levels.map((lv, li) => (
              <g key={lv}>
                {series.map((s, si) => {
                  const v = s.percent[li] ?? 0
                  const h = Math.max(v > 0 ? 3 : 0, y(0) - y(v))
                  const dim = activeS != null && activeS !== si
                  return (
                    <rect
                      key={s.name}
                      x={xOf(li, si) + 1}
                      y={y(0) - h}
                      width={Math.max(1, bw - 2)}
                      height={h}
                      rx={Math.min((bw - 2) / 2, 6)}
                      fill={colOf(si)}
                      opacity={dim ? 0.18 : 1}
                    />
                  )
                })}
                {li >= 9 &&
                  (() => {
                    // high levels: say how much is there, since it is easy to miss
                    const v = Math.max(...series.map((s) => s.percent[li] ?? 0))
                    if (v < 0.05) return null
                    return (
                      <text x={PAD.l + li * slot + slot / 2} y={y(0) - 12} textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                        {fmtP(v)}
                      </text>
                    )
                  })()}
                <text x={PAD.l + li * slot + slot / 2} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {lv}
                </text>
              </g>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            <text x={PAD.l + iw} y={y(0) + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Times a sequence was seen
            </text>
            {series.map((s, si) => {
              if (s.remaining == null) return null
              const v = verdict(s.remaining)
              const txt = `${s.name}: ${Math.round(s.remaining * 100)}% left after deduplication, ${v.w}`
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
            {active != null &&
              (() => {
                const cx = PAD.l + active * slot + slot / 2
                const tw = 200
                const th = 30 + series.length * 20
                const tx = cx + slot / 2 + tw > PAD.l + iw ? cx - slot / 2 - tw - 4 : cx + slot / 2 + 4
                const ty = PAD.t + ih - th - 30
                return (
                  <g>
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {levels[active] === "1" ? "Seen once" : `Seen ${levels[active].replace(">", "over ")} times`}
                    </text>
                    {series.map((s, k) => (
                      <g key={s.name}>
                        <circle cx={tx + 17} cy={ty + 38 + k * 20} r={4} fill={colOf(k)} />
                        <text x={tx + 28} y={ty + 38 + k * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {s.name}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + k * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {(s.percent[active] ?? 0).toFixed(2)}%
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
              <span className="text-muted-foreground tabular-nums">{`${fmtP(s.percent[0] ?? 0)} seen once`}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { DuplicationPlot, type DuplicationPlotProps }
