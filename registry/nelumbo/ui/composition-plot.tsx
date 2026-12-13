"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Composition Plot
 *
 * What each sample is made of: cell types (or any categories) as stacked
 * bars, one per sample, in the chart family's language:
 *
 * - Each bar a rounded pill, its segments in the family's hues with a hair
 *   of space between them, as shares of the sample (or as counts).
 * - Samples grouped by condition under a pill naming the group, the value
 *   axis on the right, no grid.
 * - Pointing at a segment lights that category across every sample and
 *   pales the rest, so its shift between conditions reads at once; the
 *   legend's pills do the same. `selectable` walks the categories with the
 *   arrows and `onActiveChange` gets the one in focus.
 *
 *   <CompositionPlot samples={[{ name: "H1", group: "Healthy", counts: { "CD4 T": 1203, B: 410 } }]} />
 *
 * Helpers: `compositionFromCells` (cell labels to counts per sample).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "cyan", "green", "amber", "red", "purple", "pink", "orange"]

export type CompositionSample = { name: string; group?: string; counts: Record<string, number> }
export type CompositionFocus = { category: string; sample: string | null; share: number | null; count: number | null } | null

/** One label per cell to counts per sample, keeping each sample's group. */
export function compositionFromCells(cells: { sample: string; type: string; group?: string }[]): CompositionSample[] {
  const m = new Map<string, CompositionSample>()
  for (const c of cells) {
    if (!m.has(c.sample)) m.set(c.sample, { name: c.sample, group: c.group, counts: {} })
    const s = m.get(c.sample)!
    s.counts[c.type] = (s.counts[c.type] ?? 0) + 1
  }
  return [...m.values()]
}

type CompositionPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: CompositionSample[]
  /** The categories, bottom to top; by overall abundance by default. */
  categories?: string[]
  colors?: Record<string, Color>
  /** Shares of each sample, or counts. */
  mode?: "share" | "count"
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: CompositionFocus) => void
}

function CompositionPlot({ samples, categories, colors, mode = "share", height = 320, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: CompositionPlotProps) {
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

  const cats = React.useMemo(() => {
    if (categories) return categories
    const tot = new Map<string, number>()
    for (const s of samples) {
      const t = Object.values(s.counts).reduce((a, b) => a + b, 0) || 1
      for (const [k, v] of Object.entries(s.counts)) tot.set(k, (tot.get(k) ?? 0) + v / t)
    }
    return [...tot.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }, [samples, categories])
  const colOf = (c: string) => `var(--${colors?.[c] ?? HUES[cats.indexOf(c) % HUES.length]})`
  const totals = samples.map((s) => Object.values(s.counts).reduce((a, b) => a + b, 0))
  const vmax = mode === "share" ? 1 : (() => {
    const m = Math.max(1, ...totals)
    const p = 10 ** Math.floor(Math.log10(m))
    return Math.ceil(m / p) * p
  })()

  // groups in order of first appearance
  const groups = React.useMemo(() => {
    const out: { name: string; idx: number[] }[] = []
    samples.forEach((s, i) => {
      const g = s.group ?? ""
      let e = out.find((o) => o.name === g)
      if (!e) out.push((e = { name: g, idx: [] }))
      e.idx.push(i)
    })
    return out
  }, [samples])
  const order = groups.flatMap((g) => g.idx)

  // ---- layout
  const hasGroups = groups.some((g) => g.name)
  const PAD = { l: 4, r: 44, t: 10, b: hasGroups ? 52 : 28 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const groupGap = 22
  const slot = (iw - groupGap * (groups.length - 1)) / Math.max(1, samples.length)
  const bw = Math.min(44, slot * 0.66)
  const xOf = (k: number) => {
    // k: position in order
    let gi = 0
    let n = 0
    for (; gi < groups.length; gi++) {
      if (k < n + groups[gi].idx.length) break
      n += groups[gi].idx.length
    }
    return PAD.l + gi * groupGap + k * slot + (slot - bw) / 2
  }
  const Y = (v: number) => PAD.t + ih - (v / vmax) * ih

  // ---- focus
  const [hover, setHover] = React.useState<{ c: number; s: number | null } | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const activeC = hover ? hover.c : focused && selectable ? cursor : selected
  const valueOf = (si: number, c: string) => {
    const n = samples[si].counts[c] ?? 0
    return { n, share: totals[si] ? n / totals[si] : 0 }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (activeC == null || !cats[activeC]) return cb.current?.(null)
    const si = hover?.s ?? null
    const v = si != null ? valueOf(si, cats[activeC]) : null
    cb.current?.({ category: cats[activeC], sample: si != null ? samples[si].name : null, share: v?.share ?? null, count: v?.n ?? null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeC, hover?.s, cats, samples])

  // segments, bottom up
  const segs = order.map((si, k) => {
    let acc = 0
    return cats.map((c) => {
      const v = mode === "share" ? valueOf(si, c).share : valueOf(si, c).n
      const y1 = Y(acc)
      acc += v
      return { c, si, k, y0: Y(acc), y1 }
    })
  })

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    for (let k = 0; k < order.length; k++) {
      const x = xOf(k)
      if (mx >= x - 2 && mx <= x + bw + 2) {
        const s = segs[k].findIndex((q) => my >= q.y0 && my <= q.y1)
        return s >= 0 ? { c: s, s: order[k] } : null
      }
    }
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowUp" || ev.key === "ArrowRight") j = Math.min(cats.length - 1, j + 1)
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

  const pct = (v: number) => `${Math.round(v * 100)}%`
  const meanShare = (c: string, idx: number[]) => idx.reduce((s, i) => s + valueOf(i, c).share, 0) / Math.max(1, idx.length)
  const label =
    ariaLabel ??
    `Composition of ${samples.length} samples in ${cats.length} categories${hasGroups ? `; mean shares by group: ${groups.map((g) => `${g.name}: ${cats.slice(0, 3).map((c) => `${c} ${pct(meanShare(c, g.idx))}`).join(", ")}`).join("; ")}` : ""}`
  const fmt = (v: number) => (mode === "share" ? pct(v) : v >= 1000 ? `${Number((v / 1000).toFixed(1))}k` : String(v))

  return (
    <div data-slot="composition-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, cats.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                activeC != null && cats[activeC] ? `${cats[activeC]}: ${groups.map((g) => `${g.name || "all"} ${pct(meanShare(cats[activeC], g.idx))}`).join(", ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.c ?? null)
                if (h) setCursor(h.c)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              {order.map((si, k) => {
                const top = segs[k][segs[k].length - 1]?.y0 ?? Y(0)
                return (
                  <clipPath key={k} id={`cmp-${si}-${k}`}>
                    <rect x={xOf(k)} y={top} width={bw} height={Y(0) - top} rx={Math.min(bw / 2, 10)} />
                  </clipPath>
                )
              })}
            </defs>
            {[vmax, vmax / 2, 0].map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={Y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmt(v)}
              </text>
            ))}
            {segs.map((col, k) => (
              <g key={k} clipPath={`url(#cmp-${order[k]}-${k})`}>
                {col.map((q, ci) => {
                  const h = q.y1 - q.y0
                  if (h <= 0) return null
                  const lit = activeC === ci
                  const dim = activeC != null && !lit
                  return (
                    <rect
                      key={q.c}
                      x={xOf(k)}
                      y={q.y0 + (ci < col.length - 1 ? 0.75 : 0)}
                      width={bw}
                      height={Math.max(0.5, h - (ci > 0 ? 0.75 : 0) - (ci < col.length - 1 ? 0.75 : 0))}
                      rx={Math.min(3, h / 2)}
                      fill={dim ? `color-mix(in oklab, ${colOf(q.c)} 22%, var(--surface-container-high))` : colOf(q.c)}
                    />
                  )
                })}
              </g>
            ))}
            {/* sample names and group pills */}
            {order.map((si, k) =>
              bw >= 14 ? (
                <text key={si} x={xOf(k) + bw / 2} y={Y(0) + 15} textAnchor="middle" className={cn("text-[0.6875rem] tabular-nums", hover?.s === si ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                  {samples[si].name}
                </text>
              ) : null
            )}
            {hasGroups &&
              (() => {
                let k = 0
                return groups.map((g) => {
                  const x0 = xOf(k) - 2
                  const x1 = xOf(k + g.idx.length - 1) + bw + 2
                  k += g.idx.length
                  return (
                    <g key={g.name}>
                      <rect x={x0} y={height - 26} width={x1 - x0} height={22} rx={11} fill="var(--surface-container)" />
                      <text x={(x0 + x1) / 2} y={height - 15} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600]">
                        {g.name}
                        {activeC != null && cats[activeC] && <tspan className="fill-muted-foreground font-[500] tabular-nums">{`  ${cats[activeC]} ${pct(meanShare(cats[activeC], g.idx))}`}</tspan>}
                      </text>
                    </g>
                  )
                })
              })()}
            {hover?.s != null &&
              (() => {
                const k = order.indexOf(hover.s)
                const q = segs[k][hover.c]
                const v = valueOf(hover.s, q.c)
                const text = `${samples[hover.s].name}, ${q.c}: ${pct(v.share)} (${v.n.toLocaleString("en-US")})`
                const w = text.length * 6.5 + 18
                const cx = xOf(k) + bw + 10
                const x0 = cx + w > width ? xOf(k) - 10 - w : cx
                const y0 = Math.max(0, (q.y0 + q.y1) / 2 - 11)
                return (
                  <g>
                    <rect x={x0} y={y0} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={y0 + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {cats.map((c, ci) => (
          <span
            key={c}
            onPointerEnter={() => setHover({ c: ci, s: null })}
            onPointerLeave={() => setHover(null)}
            className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeC != null && activeC !== ci && "opacity-45")}
            style={{ background: `color-mix(in oklab, ${colOf(c)} ${activeC === ci ? 26 : 14}%, transparent)` }}
          >
            <span className="size-2.5 rounded-full" style={{ background: colOf(c) }} />
            {c}
          </span>
        ))}
      </div>
    </div>
  )
}

export { CompositionPlot, type CompositionPlotProps }
