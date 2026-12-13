"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Upset Plot
 *
 * How several sets overlap, where a Venn diagram stops being readable past
 * three, in the chart family's language:
 *
 * - Each column is one intersection: a pill bar for how many items are in
 *   exactly those sets, and under it a dot in every set's row it involves,
 *   joined by a line. Sets it leaves out are pale dots.
 * - Each row is one set, named, with its size as a pill bar growing to the
 *   left, on a pale track.
 * - `sort` orders the columns by size or by how many sets they join, and
 *   `limit` and `minSize` keep the long tail out.
 * - Pointing at a column lights it and names its count; pointing at a set
 *   lights every column that includes it. `selectable` makes the plot one
 *   keyboard stop where Left and Right walk the columns, and
 *   `onActiveChange` gets the intersection.
 *
 *   <UpsetPlot sets={[{ name: "DESeq2", items: deseq }, { name: "edgeR", items: edger }, { name: "limma", items: limma }]} />
 *
 * Helpers: `upsetIntersections` (exclusive intersections of sets of items).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type UpsetSet = { name: string; items: Iterable<string> }
export type UpsetIntersection = {
  /** The sets this intersection is in, exactly. */
  sets: string[]
  size: number
  /** The items, when computed from sets of items. */
  items?: string[]
}
export type UpsetFocus = (UpsetIntersection & { share: number }) | null

/** Every non-empty exclusive intersection: the items in exactly these sets and no others. */
export function upsetIntersections(sets: UpsetSet[]): UpsetIntersection[] {
  const where = new Map<string, number>()
  sets.forEach((s, k) => {
    for (const it of s.items) where.set(it, (where.get(it) ?? 0) | (1 << k))
  })
  const by = new Map<number, string[]>()
  for (const [it, mask] of where) {
    if (!by.has(mask)) by.set(mask, [])
    by.get(mask)!.push(it)
  }
  return [...by.entries()].map(([mask, items]) => ({ sets: sets.filter((_, k) => mask & (1 << k)).map((s) => s.name), size: items.length, items }))
}

type UpsetPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Sets of items, from which the intersections are computed. */
  sets?: UpsetSet[]
  /** Or the intersections and the set sizes, already counted. */
  intersections?: UpsetIntersection[]
  setSizes?: Record<string, number>
  /** Columns by size (default) or by the number of sets they join, then size. */
  sort?: "size" | "degree"
  /** At most this many columns. Default 20. */
  limit?: number
  /** Columns smaller than this are left out. Default 1. */
  minSize?: number
  /** The bars' color. Default blue. */
  color?: Color
  /** What the items are: "genes". */
  unit?: string
  /** Height of the intersection bars in px. Default 180. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: UpsetFocus) => void
}

const ROW = 30
const SIZE_W = 96

function UpsetPlot({
  sets,
  intersections: given,
  setSizes,
  sort = "size",
  limit = 20,
  minSize = 1,
  color = "blue",
  unit = "items",
  height = 180,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: UpsetPlotProps) {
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

  const all = React.useMemo(() => given ?? (sets ? upsetIntersections(sets) : []), [given, sets])
  const names = React.useMemo(() => (sets ? sets.map((s) => s.name) : Object.keys(setSizes ?? {})), [sets, setSizes])
  const sizes = React.useMemo(() => {
    if (setSizes) return names.map((n) => setSizes[n] ?? 0)
    return names.map((n) => all.filter((x) => x.sets.includes(n)).reduce((a, x) => a + x.size, 0))
  }, [names, setSizes, all])
  const total = all.reduce((a, x) => a + x.size, 0)
  const cols = React.useMemo(
    () =>
      [...all]
        .filter((x) => x.size >= minSize && x.sets.length > 0)
        .sort((a, b) => (sort === "degree" ? a.sets.length - b.sets.length || b.size - a.size : b.size - a.size))
        .slice(0, limit),
    [all, sort, limit, minSize]
  )
  const c = `var(--${color})`

  // ---- layout: set sizes, names, then a column per intersection
  const labelW = Math.max(...names.map((n) => n.length * 7)) + 20
  const left = SIZE_W + labelW
  const col = Math.max(16, Math.min(34, Math.floor((width - left - 4) / Math.max(1, cols.length))))
  const barW = Math.max(8, Math.min(18, col - 8))
  const top = 44
  const matrixTop = top + height + 10
  const totalH = matrixTop + names.length * ROW + 30
  const maxCol = Math.max(...cols.map((x) => x.size), 1)
  const maxSet = Math.max(...sizes, 1)
  const cx = (j: number) => left + j * col + col / 2
  const ry = (i: number) => matrixTop + i * ROW + ROW / 2
  const by = (v: number) => top + height - (v / maxCol) * height

  // ---- focus: a column, or a set
  const [hover, setHover] = React.useState<{ col?: number; set?: number } | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const activeCol = hover?.col ?? (hover?.set != null ? null : focused && selectable ? cursor : selected)
  const activeSet = hover?.set ?? null
  const lit = (j: number) => (activeCol != null ? j === activeCol : activeSet != null ? cols[j].sets.includes(names[activeSet]) : true)
  const anyFocus = activeCol != null || activeSet != null

  const focusOf = (j: number | null): UpsetFocus => (j == null || !cols[j] ? null : { ...cols[j], share: total ? cols[j].size / total : 0 })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(activeCol ?? null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCol, cols])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    const py = ev.clientY - b.top
    if (px >= left) {
      const j = Math.floor((px - left) / col)
      return j >= 0 && j < cols.length ? { col: j } : null
    }
    const i = Math.floor((py - matrixTop) / ROW)
    return i >= 0 && i < names.length ? { set: i } : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(cols.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = cols.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const nameOf = (x: UpsetIntersection) => (x.sets.length === 1 ? `${x.sets[0]} only` : x.sets.join(" and "))
  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `Upset plot of ${names.length} sets, ${total.toLocaleString("en-US")} ${unit}: ${cols
      .slice(0, 8)
      .map((x) => `${nameOf(x)}, ${x.size.toLocaleString("en-US")}`)
      .join("; ")}`
  const fmt = (v: number) => v.toLocaleString("en-US")

  return (
    <div data-slot="upset-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div className="w-full overflow-x-auto">
        <div
          ref={wrap}
          className={cn("relative select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
          style={{ height: totalH, minWidth: Math.max(left + cols.length * 16 + 4, 280) }}
          onPointerMove={(ev) => setHover(at(ev))}
          onPointerLeave={() => setHover(null)}
          {...(selectable
            ? {
                role: "slider",
                tabIndex: 0,
                "aria-label": label,
                "aria-valuemin": 1,
                "aria-valuemax": cols.length,
                "aria-valuenow": cursor + 1,
                "aria-valuetext": f ? `${nameOf(f)}: ${fmt(f.size)} ${unit}, ${Math.round(f.share * 100)}%` : label,
                onKeyDown,
                onFocus: () => setFocused(true),
                onBlur: () => setFocused(false),
                onPointerDown: (ev: React.PointerEvent) => {
                  const h = at(ev)
                  setSelected(h?.col ?? null)
                  if (h?.col != null) setCursor(h.col)
                },
              }
            : { role: "img", "aria-label": label })}
        >
          {width > 0 && (
            <svg width={Math.max(width, left + cols.length * col)} height={totalH} aria-hidden className="absolute inset-0 overflow-visible">
              {/* set rows: a pale track each, the one in focus darker */}
              {names.map((n, i) => (
                <rect
                  key={n}
                  x={SIZE_W + 4}
                  y={matrixTop + i * ROW + 3}
                  width={labelW - 8 + cols.length * col}
                  height={ROW - 6}
                  rx={(ROW - 6) / 2}
                  fill={activeSet === i ? "var(--surface-container-high)" : "var(--surface-container)"}
                  fillOpacity={activeSet === i ? 1 : 0.6}
                />
              ))}
              {activeCol != null && (
                <rect x={cx(activeCol) - col / 2 + 2} y={top - 6} width={col - 4} height={totalH - top - 22} rx={(col - 4) / 2} fill="var(--surface-container-high)" />
              )}

              {/* intersection bars, with their counts */}
              {cols.map((x, j) => {
                const on = lit(j)
                const h = Math.max(barW, top + height - by(x.size))
                return (
                  <g key={x.sets.join("|")}>
                    <rect x={cx(j) - barW / 2} y={top + height - h} width={barW} height={h} rx={barW / 2} fill={!anyFocus || on ? c : `color-mix(in oklab, ${c} 22%, var(--background))`} />
                    {(cols.length <= 14 || on) && col >= 22 && (
                      <text x={cx(j)} y={top + height - h - 6} textAnchor="middle" className={cn("text-[0.6875rem] tabular-nums", on || !anyFocus ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                        {x.size >= 10000 ? `${Math.round(x.size / 1000)}k` : fmt(x.size)}
                      </text>
                    )}
                  </g>
                )
              })}

              {/* the matrix: a dot per set, filled where the column includes it, joined */}
              {cols.map((x, j) => {
                const on = lit(j)
                const idx = x.sets.map((s) => names.indexOf(s)).filter((i) => i >= 0)
                const fill = !anyFocus || on ? "var(--foreground)" : "var(--outline)"
                return (
                  <g key={x.sets.join("|")}>
                    {names.map((n, i) => (
                      <circle key={n} cx={cx(j)} cy={ry(i)} r={Math.min(6, col / 2 - 3)} fill="var(--outline-variant)" fillOpacity={0.7} />
                    ))}
                    {idx.length > 1 && <line x1={cx(j)} x2={cx(j)} y1={ry(Math.min(...idx))} y2={ry(Math.max(...idx))} stroke={fill} strokeWidth={3} strokeLinecap="round" />}
                    {idx.map((i) => (
                      <circle key={i} cx={cx(j)} cy={ry(i)} r={Math.min(6, col / 2 - 3)} fill={fill} />
                    ))}
                  </g>
                )
              })}

              {/* set names and sizes: bars growing to the left */}
              {names.map((n, i) => {
                const w = Math.max(ROW - 14, (sizes[i] / maxSet) * (SIZE_W - 40))
                const on = activeSet == null || activeSet === i
                return (
                  <g key={n}>
                    <rect x={SIZE_W - w} y={ry(i) - (ROW - 14) / 2} width={w} height={ROW - 14} rx={(ROW - 14) / 2} fill={on ? `color-mix(in oklab, ${c} 45%, var(--background))` : `color-mix(in oklab, ${c} 16%, var(--background))`} />
                    <text x={SIZE_W - w - 6} y={ry(i)} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                      {sizes[i] >= 10000 ? `${Math.round(sizes[i] / 1000)}k` : fmt(sizes[i])}
                    </text>
                    <text x={SIZE_W + 14} y={ry(i)} dy="0.35em" className={cn("text-[0.75rem] font-medium", on ? "fill-foreground" : "fill-muted-foreground")}>
                      {n}
                    </text>
                  </g>
                )
              })}
              <text x={SIZE_W} y={totalH - 8} textAnchor="end" className="fill-muted-foreground text-[0.6875rem]">
                Set size
              </text>
              <text x={left} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
                {unit[0].toUpperCase() + unit.slice(1)} in exactly these sets
              </text>

              {/* the column in focus, named */}
              {activeCol != null &&
                cols[activeCol] &&
                (() => {
                  const x = cols[activeCol]
                  const text = `${fmt(x.size)}, ${Math.round((x.size / (total || 1)) * 100)}%`
                  const w = text.length * 6.6 + 16
                  const yy = Math.max(top + 11, by(x.size) - 30)
                  let lx = cx(activeCol) - w / 2
                  lx = Math.max(left, Math.min(lx, left + cols.length * col - w))
                  return (
                    <g>
                      <rect x={lx} y={yy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                      <text x={lx + w / 2} y={yy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                        {text}
                      </text>
                    </g>
                  )
                })()}
            </svg>
          )}
        </div>
      </div>
    </div>
  )
}

export { UpsetPlot, type UpsetPlotProps }
