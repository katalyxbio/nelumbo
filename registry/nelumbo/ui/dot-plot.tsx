"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Dot Plot
 *
 * Marker genes across cell types, the way single-cell clusters are named, in
 * the chart family's language:
 *
 * - One dot per group and gene: its area is the share of cells expressing
 *   the gene, its color the mean expression, on a ramp from the surface up
 *   one hue (the heatmap's), so a marker reads as a large dark dot and
 *   silence as nothing at all.
 * - `scale="gene"` (default) sets each gene's ramp to its own highest group,
 *   as dot plots are read; `scale="none"` shares one ramp across genes.
 * - Each row sits on a pale pill track; `geneGroups` names sets of genes
 *   over the columns with rounded brackets ("T cells", "B cells").
 * - Pointing at a dot lights its row and column tracks and names the share
 *   and the mean beside it; `selectable` makes the plot one keyboard stop
 *   where the arrows move a dot, and `onActiveChange` gets it.
 * - The legend shows dot sizes for 25 to 100% and the color ramp.
 *
 *   <DotPlot groups={cellTypes} genes={markers} stats={dotStats(cells, expression)} />
 *
 * Helpers: `dotStats` (each group and gene's share above zero and mean,
 * from per-cell values).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type DotStat = {
  group: string
  gene: string
  /** Share of cells above zero, 0 to 1. */
  pct: number
  /** Mean expression (of all the group's cells, zeros included). */
  mean: number
}

export type DotFocus = (DotStat & { scaled: number }) | null

/**
 * Each group and gene's share of cells above zero and mean, from one group
 * label per cell and one array of values per gene (aligned with the cells).
 */
export function dotStats(cellGroups: ArrayLike<string>, expression: Record<string, ArrayLike<number>>): DotStat[] {
  const index = new Map<string, number[]>()
  for (let i = 0; i < cellGroups.length; i++) {
    const g = cellGroups[i]
    if (!index.has(g)) index.set(g, [])
    index.get(g)!.push(i)
  }
  const out: DotStat[] = []
  for (const [gene, values] of Object.entries(expression))
    for (const [group, cells] of index) {
      let sum = 0
      let on = 0
      for (const i of cells) {
        const v = values[i]
        sum += v
        if (v > 0) on++
      }
      out.push({ group, gene, pct: on / cells.length, mean: sum / cells.length })
    }
  return out
}

type DotPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Rows, in order: cell types or clusters. */
  groups: string[]
  /** Columns, in order. */
  genes: string[]
  stats: DotStat[]
  /** Sets of genes named over the columns. */
  geneGroups?: { label: string; genes: string[] }[]
  /** Each gene's ramp to its own highest mean (`gene`), or one ramp for all (`none`). */
  scale?: "gene" | "none"
  /** The ramp's hue. Default blue. */
  color?: Color
  /** What the mean is, for the legend: "Mean expression, log1p". */
  valueLabel?: string
  /** Dots below this share are not drawn. Default 0.01. */
  minPct?: number
  /** Side of each cell in px. Default: from the width, 22 to 40. */
  cellSize?: number
  /** Gene names in italics, as genes are written. Default true. */
  italic?: boolean
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: DotFocus) => void
  /** The dot lit at first: [group, gene]. */
  defaultSelected?: [string, string]
}

const textW = (t: string, size = 6.4) => t.length * size

function DotPlot({
  groups,
  genes,
  stats,
  geneGroups,
  scale = "gene",
  color = "blue",
  valueLabel = "Mean expression",
  minPct = 0.01,
  cellSize,
  italic = true,
  legend = true,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: DotPlotProps) {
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

  const lookup = React.useMemo(() => new Map(stats.map((s) => [`${s.group}\u0000${s.gene}`, s])), [stats])
  const at = (r: number, c: number) => lookup.get(`${groups[r]}\u0000${genes[c]}`)
  const geneMax = React.useMemo(() => {
    const m = new Map<string, number>()
    for (const s of stats) m.set(s.gene, Math.max(m.get(s.gene) ?? 0, s.mean))
    return m
  }, [stats])
  const allMax = Math.max(...geneMax.values(), 1e-12)
  const scaledOf = (s: DotStat) => Math.max(0, s.mean) / ((scale === "gene" ? geneMax.get(s.gene) : allMax) || 1)

  // ---- layout: names on the left, a square cell per gene, gene names under the columns
  const labelW = Math.max(...groups.map((g) => textW(g, 7.2))) + 18
  const cell = cellSize ?? Math.max(22, Math.min(40, Math.floor((width - labelW - 8) / Math.max(1, genes.length))))
  const geneW = Math.max(...genes.map((g) => textW(g)))
  const tilt = geneW > cell - 4
  const geneH = tilt ? Math.min(90, geneW * 0.72 + 12) : 22
  const headH = geneGroups?.length ? 30 : 6
  const plotW = labelW + cell * genes.length
  const plotH = headH + cell * groups.length + geneH
  const maxR = cell / 2 - 2
  const rOf = (pct: number) => Math.sqrt(Math.min(1, pct)) * maxR

  const ramp = (t: number) => {
    const mid = `color-mix(in oklab, var(--${color}) 50%, var(--${color}-container))`
    const surf = "var(--outline-variant)"
    const u = Math.max(0, Math.min(1, t))
    return u <= 0.5 ? `color-mix(in oklab, ${mid} ${Math.round(u * 200)}%, ${surf})` : `color-mix(in oklab, var(--${color}) ${Math.round((u - 0.5) * 200)}%, ${mid})`
  }

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const init: [number, number] | null = defaultSelected ? [groups.indexOf(defaultSelected[0]), genes.indexOf(defaultSelected[1])] : null
  const [selected, setSelected] = React.useState<[number, number] | null>(init && init[0] >= 0 && init[1] >= 0 ? init : null)
  const [cursor, setCursor] = React.useState<[number, number]>(selected ?? [0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (p: [number, number] | null): DotFocus => {
    const s = p ? at(p[0], p[1]) : undefined
    return s ? { ...s, scaled: scaledOf(s) } : null
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], stats])

  const cellAt = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const c = Math.floor((ev.clientX - b.left - labelW) / cell)
    const r = Math.floor((ev.clientY - b.top - headH) / cell)
    return r >= 0 && r < groups.length && c >= 0 && c < genes.length ? [r, c] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [r, c] = cursor
    if (ev.key === "ArrowRight") c = Math.min(genes.length - 1, c + 1)
    else if (ev.key === "ArrowLeft") c = Math.max(0, c - 1)
    else if (ev.key === "ArrowDown") r = Math.min(groups.length - 1, r + 1)
    else if (ev.key === "ArrowUp") r = Math.max(0, r - 1)
    else if (ev.key === "Home") c = 0
    else if (ev.key === "End") c = genes.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([r, c])
    setSelected([r, c])
  }

  const pctText = (p: number) => `${p < 0.1 && p > 0 ? (p * 100).toFixed(1) : Math.round(p * 100)}%`
  const fmt = (v: number) => (v >= 10 ? v.toFixed(0) : v.toFixed(v >= 1 ? 1 : 2))
  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `Dot plot of ${genes.length} genes in ${groups.length} groups. ${groups
      .map((g, r) => {
        const top = genes
          .map((gene, c) => ({ gene, s: at(r, c) }))
          .filter((x) => x.s && x.s.pct >= 0.5)
          .map((x) => x.gene)
        return `${g}: ${top.length ? top.join(", ") : "no gene in half its cells"}`
      })
      .join("; ")}`

  const gx = (c: number) => labelW + c * cell + cell / 2
  const gy = (r: number) => headH + r * cell + cell / 2

  return (
    <div data-slot="dot-plot" className={cn("grid w-full gap-5", className)} {...props}>
      <div className="w-full overflow-x-auto">
        <div
          ref={wrap}
          className={cn("relative select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
          style={{ width: Math.max(plotW, 1), height: plotH, minWidth: "100%" }}
          onPointerMove={(ev) => setHover(cellAt(ev))}
          onPointerLeave={() => setHover(null)}
          {...(selectable
            ? {
                role: "slider",
                tabIndex: 0,
                "aria-label": label,
                "aria-valuemin": 1,
                "aria-valuemax": groups.length * genes.length,
                "aria-valuenow": cursor[0] * genes.length + cursor[1] + 1,
                "aria-valuetext": f ? `${f.group}, ${f.gene}: ${pctText(f.pct)} of cells, mean ${fmt(f.mean)}` : label,
                onKeyDown,
                onFocus: () => setFocused(true),
                onBlur: () => setFocused(false),
                onPointerDown: (ev: React.PointerEvent) => {
                  const p = cellAt(ev)
                  setSelected(p)
                  if (p) setCursor(p)
                },
              }
            : { role: "img", "aria-label": label })}
        >
          {width > 0 && (
            <svg width={plotW} height={plotH} aria-hidden className="absolute inset-0 overflow-visible">
              {/* row tracks, and the column of the dot in focus */}
              {groups.map((g, r) => (
                <rect
                  key={g}
                  x={labelW + 2}
                  y={headH + r * cell + 2}
                  width={cell * genes.length - 4}
                  height={cell - 4}
                  rx={(cell - 4) / 2}
                  fill={active?.[0] === r ? "var(--surface-container-high)" : "var(--surface-container)"}
                  fillOpacity={active?.[0] === r ? 1 : 0.6}
                />
              ))}
              {active && (
                <rect x={labelW + active[1] * cell + 2} y={headH + 2} width={cell - 4} height={cell * groups.length - 4} rx={(cell - 4) / 2} fill="var(--surface-container-high)" />
              )}

              {/* gene sets over the columns */}
              {geneGroups?.map((s) => {
                const cs = s.genes.map((g) => genes.indexOf(g)).filter((c) => c >= 0)
                if (!cs.length) return null
                const x1 = labelW + Math.min(...cs) * cell + 6
                const x2 = labelW + (Math.max(...cs) + 1) * cell - 6
                const yy = headH - 8
                const fits = textW(s.label, 6.2) <= x2 - x1 + cell - 8
                return (
                  <g key={s.label}>
                    <path d={`M${x1},${yy + 5}V${yy + 3}Q${x1},${yy} ${x1 + 3},${yy}H${x2 - 3}Q${x2},${yy} ${x2},${yy + 3}V${yy + 5}`} fill="none" stroke="var(--outline)" strokeWidth={2} strokeLinecap="round" />
                    {fits && (
                      <text x={(x1 + x2) / 2} y={yy - 7} textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                        {s.label}
                      </text>
                    )}
                  </g>
                )
              })}

              {/* the dots: area is the share expressing, color the mean */}
              {groups.map((g, r) =>
                genes.map((gene, c) => {
                  const s = at(r, c)
                  if (!s || s.pct < minPct) return null
                  const here = active?.[0] === r && active?.[1] === c
                  return (
                    <circle
                      key={`${g}-${gene}`}
                      cx={gx(c)}
                      cy={gy(r)}
                      r={Math.max(1.75, rOf(s.pct))}
                      fill={ramp(scaledOf(s))}
                      stroke={here ? "var(--foreground)" : undefined}
                      strokeWidth={here ? 2 : undefined}
                    />
                  )
                })
              )}

              {/* names */}
              {groups.map((g, r) => (
                <text
                  key={g}
                  x={labelW - 10}
                  y={gy(r)}
                  dy="0.35em"
                  textAnchor="end"
                  className={cn("text-[0.75rem] font-medium", active == null || active[0] === r ? "fill-foreground" : "fill-muted-foreground")}
                >
                  {g}
                </text>
              ))}
              {genes.map((gene, c) => {
                const x = gx(c)
                const y = headH + cell * groups.length + 14
                const cls = cn("text-[0.75rem]", italic && "italic", active == null || active[1] === c ? "fill-foreground" : "fill-muted-foreground")
                return tilt ? (
                  <text key={gene} x={x + 3} y={y - 4} transform={`rotate(-45 ${x + 3} ${y - 4})`} textAnchor="end" className={cls}>
                    {gene}
                  </text>
                ) : (
                  <text key={gene} x={x} y={y} textAnchor="middle" className={cls}>
                    {gene}
                  </text>
                )
              })}

              {/* the dot in focus, named beside it */}
              {active &&
                (() => {
                  const s = at(active[0], active[1])
                  if (!s) return null
                  const text = `${pctText(s.pct)}, mean ${fmt(s.mean)}`
                  const w = textW(text, 6.5) + 18
                  const cx = gx(active[1])
                  const cy = gy(active[0])
                  const room = Math.max(rOf(s.pct), 4) + 8
                  let x0 = cx + room
                  if (x0 + w > Math.max(plotW, width) - 2) x0 = cx - room - w
                  return (
                    <g>
                      <rect x={x0} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                      <text x={x0 + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                        {text}
                      </text>
                    </g>
                  )
                })()}
            </svg>
          )}
        </div>
      </div>

      {legend && (
        <div className="flex flex-wrap items-end gap-x-10 gap-y-4" aria-hidden>
          <div className="grid gap-1.5">
            <div className="flex items-end gap-3">
              {[0.25, 0.5, 0.75, 1].map((p) => (
                <div key={p} className="grid justify-items-center gap-1">
                  <div className="flex items-center justify-center" style={{ width: maxR * 2, height: maxR * 2 }}>
                    <div className="rounded-full bg-muted-foreground" style={{ width: rOf(p) * 2, height: rOf(p) * 2 }} />
                  </div>
                  <span className="text-[0.6875rem] tabular-nums text-muted-foreground">{p * 100}%</span>
                </div>
              ))}
            </div>
            <div className="text-[0.75rem] font-medium text-foreground">Cells expressing</div>
          </div>
          <div className="grid w-56 gap-1">
            <div
              className="h-2.5 rounded-full"
              style={{ background: `linear-gradient(in oklab to right, var(--outline-variant), color-mix(in oklab, var(--${color}) 50%, var(--${color}-container)), var(--${color}))` }}
            />
            <div className="flex justify-between text-[0.6875rem] tabular-nums text-muted-foreground">
              <span>{scale === "gene" ? "Low" : "0"}</span>
              <span>{scale === "gene" ? "Highest" : fmt(allMax)}</span>
            </div>
            <div className="text-[0.75rem] font-medium text-foreground">
              {valueLabel}
              {scale === "gene" && <span className="font-normal text-muted-foreground">, by gene</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export { DotPlot, type DotPlotProps }
