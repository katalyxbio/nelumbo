"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Heatmap
 *
 * A matrix of values as tiles, the way expression heatmaps are read, in
 * Nelumbo's language:
 *
 * - Each value is a small rounded tile on a 2px grid. A diverging scale runs
 *   blue through the surface to red, so zero is the page itself and both
 *   directions read in both themes; a sequential scale runs from the surface
 *   up one hue.
 * - `scale="row"` turns each row into z-scores, as expression heatmaps do,
 *   so a gene's pattern shows whatever its level.
 * - `cluster` orders rows and columns by hierarchical clustering (average
 *   linkage on correlation by default) and draws the dendrograms in rounded
 *   elbows, rows on the left and columns on top.
 * - `rowSplit` and `columnSplit` cut a dendrogram into that many clusters
 *   and open a gap between them, with a colored bar to name each.
 * - `annotations` are bands of tiles over the columns: the condition, the
 *   batch, with a legend under the matrix.
 * - `selectable` makes the matrix one keyboard stop: arrows move a cell,
 *   Home and End go along the row; its row and column labels light up, and
 *   the focus says the value, the raw one when scaled, and the clusters.
 *
 *   <Heatmap rows={genes} columns={samples} values={log2cpm} scale="row" cluster annotations={[{ name: "Condition", values: conditions }]} />
 *
 * Helpers: `hclust` (the tree and its leaf order), `cutTree`, `zScoreRows`,
 * `pearson` and `euclidean`, exported for your own clustering.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const PALETTE: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]
const cv = (c: Color) => `var(--${c})`

// ---------------------------------------------------------------- clustering

export type HeatmapTree = { index?: number; left?: HeatmapTree; right?: HeatmapTree; height: number; size: number }

export const euclidean = (a: number[], b: number[]) => {
  let s = 0
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2
  return Math.sqrt(s)
}

/** 1 − Pearson's r: 0 for the same pattern, 2 for opposite ones. */
export const pearson = (a: number[], b: number[]) => {
  const n = a.length
  const ma = a.reduce((s, v) => s + v, 0) / n
  const mb = b.reduce((s, v) => s + v, 0) / n
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return da && db ? 1 - num / Math.sqrt(da * db) : 1
}

/**
 * Agglomerative clustering of vectors. Returns the tree (leaves carry their
 * input index) and the leaf order, smaller clusters drawn first.
 */
export function hclust(
  vectors: number[][],
  { distance = "correlation", linkage = "average" }: { distance?: "correlation" | "euclidean"; linkage?: "average" | "complete" | "single" } = {}
): { tree: HeatmapTree; order: number[] } {
  const d = distance === "correlation" ? pearson : euclidean
  let nodes: HeatmapTree[] = vectors.map((_, i) => ({ index: i, height: 0, size: 1 }))
  const n = nodes.length
  if (!n) return { tree: { height: 0, size: 0 }, order: [] }
  // distances between clusters, kept in a map keyed by node identity
  const D = new Map<HeatmapTree, Map<HeatmapTree, number>>()
  for (let i = 0; i < n; i++) D.set(nodes[i], new Map())
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const v = d(vectors[i], vectors[j])
      D.get(nodes[i])!.set(nodes[j], v)
      D.get(nodes[j])!.set(nodes[i], v)
    }
  while (nodes.length > 1) {
    let best = Infinity
    let bi = 0
    let bj = 1
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const v = D.get(nodes[i])!.get(nodes[j])!
        if (v < best) {
          best = v
          bi = i
          bj = j
        }
      }
    const a = nodes[bi]
    const b = nodes[bj]
    const [left, right] = a.size <= b.size ? [a, b] : [b, a]
    const m: HeatmapTree = { left, right, height: Math.max(best, a.height, b.height), size: a.size + b.size }
    const row = new Map<HeatmapTree, number>()
    for (const o of nodes) {
      if (o === a || o === b) continue
      const da = D.get(a)!.get(o)!
      const db = D.get(b)!.get(o)!
      const v = linkage === "complete" ? Math.max(da, db) : linkage === "single" ? Math.min(da, db) : (da * a.size + db * b.size) / (a.size + b.size)
      row.set(o, v)
      D.get(o)!.set(m, v)
      D.get(o)!.delete(a)
      D.get(o)!.delete(b)
    }
    D.delete(a)
    D.delete(b)
    D.set(m, row)
    nodes = nodes.filter((o) => o !== a && o !== b)
    nodes.push(m)
  }
  const order: number[] = []
  const walk = (t: HeatmapTree): void => {
    if (t.index != null) order.push(t.index)
    else {
      walk(t.left!)
      walk(t.right!)
    }
  }
  walk(nodes[0])
  return { tree: nodes[0], order }
}

/** Cuts a tree into k clusters, highest joins first. Returns a cluster number (from 0, in leaf order) per input index. */
export function cutTree(tree: HeatmapTree, k: number): number[] {
  const parts = [tree]
  while (parts.length < k) {
    const i = parts.reduce((b, t, j) => (t.index == null && t.height > (parts[b].index == null ? parts[b].height : -1) ? j : b), 0)
    const t = parts[i]
    if (t.index != null) break
    parts.splice(i, 1, t.left!, t.right!)
  }
  const out: number[] = []
  parts.forEach((p, c) => {
    const walk = (t: HeatmapTree): void => {
      if (t.index != null) out[t.index] = c
      else {
        walk(t.left!)
        walk(t.right!)
      }
    }
    walk(p)
  })
  return out
}

/** Each row as z-scores: (value − row mean) / row standard deviation. */
export function zScoreRows(values: number[][]) {
  return values.map((r) => {
    const m = r.reduce((s, v) => s + v, 0) / r.length
    const sd = Math.sqrt(r.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, r.length - 1)) || 1
    return r.map((v) => (v - m) / sd)
  })
}

// ---------------------------------------------------------------- component

export type HeatmapColor = Color

export type HeatmapAnnotation = {
  name: string
  /** One per column. */
  values: string[]
  /** Colors by value; the rest take the palette in order. */
  colors?: Partial<Record<string, Color>>
}

export type HeatmapFocus = {
  row: number
  column: number
  rowName: string
  columnName: string
  /** As drawn: a z-score when scale="row". */
  value: number
  /** As given. */
  raw: number
  rowCluster?: number
  columnCluster?: number
}

type HeatmapProps = Omit<React.ComponentProps<"div">, "children"> & {
  rows: string[]
  columns: string[]
  /** values[row][column]. */
  values: number[][]
  /** "row": z-scores per row (default when diverging); "none": as given. */
  scale?: "row" | "none"
  /** Diverging (default) is centred on `center`; sequential runs from the lowest value up. */
  palette?: "diverging" | "sequential"
  /** The sequential scale's hue. Default purple. */
  color?: Color
  /** Where the diverging scale is the surface. Default 0. */
  center?: number
  /** Values at or past this are full color. Default: the largest distance from the center (diverging) or the largest value. */
  limit?: number
  /** Order rows, columns or both by clustering and draw their dendrograms. */
  cluster?: boolean | { rows?: boolean; columns?: boolean }
  distance?: "correlation" | "euclidean"
  linkage?: "average" | "complete" | "single"
  /** Cut the row dendrogram into this many clusters, with gaps. */
  rowSplit?: number
  columnSplit?: number
  annotations?: HeatmapAnnotation[]
  /** What the scale means, under the legend: "Row z-score", "log2 CPM". */
  legend?: string
  /** A tile's height in px. Default 16. */
  cellHeight?: number
  /** Row names in italic, as gene symbols are written. */
  italicRows?: boolean
  selectable?: boolean
  onActiveChange?: (focus: HeatmapFocus | null) => void
  defaultSelected?: { row: string; column: string }
}

const GAP = 2
const SPLIT = 8
const DENDRO_ROW = 76
const DENDRO_COL = 48
const ANN_H = 12

function elbow(x1: number, y1: number, xm: number, x2: number, y2: number, vertical: boolean) {
  // a branch from child 1 to the join and down to child 2, rounded at both corners
  const r = Math.min(5, Math.abs(y2 - y1) / 2, Math.abs(x1 - xm), Math.abs(x2 - xm))
  if (!vertical) {
    const sy = Math.sign(y2 - y1) || 1
    const sx1 = Math.sign(xm - x1) || 1
    const sx2 = Math.sign(x2 - xm) || 1
    return `M${x1},${y1}H${xm - sx1 * r}Q${xm},${y1} ${xm},${y1 + sy * r}V${y2 - sy * r}Q${xm},${y2} ${xm + sx2 * r},${y2}H${x2}`
  }
  // columns: x and y swapped
  const sx = Math.sign(y2 - y1) || 1
  const sy1 = Math.sign(xm - x1) || 1
  const sy2 = Math.sign(x2 - xm) || 1
  return `M${y1},${x1}V${xm - sy1 * r}Q${y1},${xm} ${y1 + sx * r},${xm}H${y2 - sx * r}Q${y2},${xm} ${y2},${xm + sy2 * r}V${x2}`
}

function Heatmap({
  rows,
  columns,
  values,
  scale,
  palette = "diverging",
  color = "purple",
  center = 0,
  limit,
  cluster = false,
  distance = "correlation",
  linkage = "average",
  rowSplit,
  columnSplit,
  annotations,
  legend,
  cellHeight = 16,
  italicRows = false,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: HeatmapProps) {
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

  const scaled = (scale ?? (palette === "diverging" ? "row" : "none")) === "row"
  const shown = React.useMemo(() => (scaled ? zScoreRows(values) : values), [values, scaled])
  const clusterRows = cluster === true || (typeof cluster === "object" && !!cluster.rows)
  const clusterCols = cluster === true || (typeof cluster === "object" && !!cluster.columns)

  const rowTree = React.useMemo(() => (clusterRows ? hclust(shown, { distance, linkage }) : null), [clusterRows, shown, distance, linkage])
  const colTree = React.useMemo(
    () => (clusterCols ? hclust(columns.map((_, c) => shown.map((r) => r[c])), { distance, linkage }) : null),
    [clusterCols, shown, columns, distance, linkage]
  )
  const rowOrder = rowTree?.order ?? rows.map((_, i) => i)
  const colOrder = colTree?.order ?? columns.map((_, i) => i)
  const rowCl = React.useMemo(() => (rowTree && rowSplit && rowSplit > 1 ? cutTree(rowTree.tree, rowSplit) : null), [rowTree, rowSplit])
  const colCl = React.useMemo(() => (colTree && columnSplit && columnSplit > 1 ? cutTree(colTree.tree, columnSplit) : null), [colTree, columnSplit])
  // clusters numbered in drawing order
  const renumber = (cl: number[] | null, order: number[]) => {
    if (!cl) return null
    const seen: number[] = []
    for (const i of order) if (!seen.includes(cl[i])) seen.push(cl[i])
    return cl.map((c) => seen.indexOf(c))
  }
  const rowClusters = React.useMemo(() => renumber(rowCl, rowOrder), [rowCl, rowOrder])
  const colClusters = React.useMemo(() => renumber(colCl, colOrder), [colCl, colOrder])

  // ---- color scale
  const flat = shown.flat()
  const lim =
    limit ??
    (palette === "diverging"
      ? Math.max(1e-9, ...flat.map((v) => Math.abs(v - center)))
      : Math.max(1e-9, ...flat))
  const lowest = palette === "diverging" ? center - lim : Math.min(0, ...flat)
  // through a middle halfway between the hue and its container, so the middle of the scale keeps its
  // color in both themes (a pale hue mixed straight into a dark surface goes grey on the way)
  const ramp = (c: Color, t: number) => {
    const surface = "var(--surface-container, var(--muted))"
    const mid = `color-mix(in oklab, var(--${c}) 50%, var(--${c}-container))`
    if (t <= 0.5) return `color-mix(in oklab, ${mid} ${Math.round(t * 200)}%, ${surface})`
    return `color-mix(in oklab, var(--${c}) ${Math.round((t - 0.5) * 200)}%, ${mid})`
  }
  const fillOf = (v: number) => {
    if (palette === "diverging") {
      const t = Math.max(-1, Math.min(1, (v - center) / lim))
      // a little past linear, so moderate values already read as a color and not as a tint
      return ramp(t < 0 ? "blue" : "red", Math.abs(t) ** 0.8)
    }
    return ramp(color, Math.max(0, Math.min(1, (v - lowest) / Math.max(1e-9, lim - lowest))))
  }

  // ---- layout
  const rowLabelW = Math.min(140, Math.max(...rows.map((r) => r.length)) * 6.8 + 12)
  const dendroW = rowTree ? DENDRO_ROW : 0
  const splitBarW = rowClusters ? 10 : 0
  const left = dendroW + splitBarW
  const nRowGaps = rowClusters ? Math.max(...rowClusters) : 0
  const nColGaps = colClusters ? Math.max(...colClusters) : 0
  const avail = Math.max(60, width - left - rowLabelW)
  const cellW = Math.max(6, Math.min(56, (avail - nColGaps * SPLIT) / columns.length))
  const matrixW = cellW * columns.length + nColGaps * SPLIT
  const longestCol = Math.max(...columns.map((c) => c.length)) * 6.6
  const rotate = longestCol + 8 > cellW
  const colLabelH = rotate ? Math.min(120, longestCol * 0.72 + 14) : 20
  const anns = annotations ?? []
  const top = (colTree ? DENDRO_COL : 0) + (colClusters ? 10 : 0) + anns.length * (ANN_H + 3) + (anns.length ? 5 : 0)
  const matrixH = cellHeight * rows.length + nRowGaps * SPLIT
  const height = top + matrixH + colLabelH

  // positions in drawing order, with split gaps
  const colX = React.useMemo(() => {
    const out: number[] = []
    let x = left
    colOrder.forEach((c, k) => {
      if (k && colClusters && colClusters[c] !== colClusters[colOrder[k - 1]]) x += SPLIT
      out[c] = x
      x += cellW
    })
    return out
  }, [colOrder, colClusters, cellW, left])
  const rowY = React.useMemo(() => {
    const out: number[] = []
    let y = top
    rowOrder.forEach((r, k) => {
      if (k && rowClusters && rowClusters[r] !== rowClusters[rowOrder[k - 1]]) y += SPLIT
      out[r] = y
      y += cellHeight
    })
    return out
  }, [rowOrder, rowClusters, cellHeight, top])

  // ---- dendrograms
  // Joins are placed by height, but never closer than a step to the joins below them: correlation
  // distances bunch up near the leaves, and drawn to scale those joins collapse onto one another.
  const dendro = (tree: HeatmapTree, pos: number[], cell: number, depth: number, base: number, vertical: boolean) => {
    const paths: string[] = []
    const levels = (t: HeatmapTree): number => (t.index != null ? 0 : 1 + Math.max(levels(t.left!), levels(t.right!)))
    const span = depth - 6
    const step = Math.min(7, span / Math.max(1, levels(tree)))
    const H = tree.height || 1
    // first pass: heights in px from the leaves, pushed up where they would crowd their children
    const drawn = new Map<HeatmapTree, number>()
    const lift = (t: HeatmapTree): number => {
      if (t.index != null) return 0
      const v = Math.max((t.height / H) * span, lift(t.left!) + step, lift(t.right!) + step)
      drawn.set(t, v)
      return v
    }
    const top = lift(tree) || 1
    const place = (t: HeatmapTree): [number, number] => {
      if (t.index != null) return [pos[t.index] + (cell - GAP) / 2, base]
      const [a, ha] = place(t.left!)
      const [b, hb] = place(t.right!)
      const h = base - (drawn.get(t)! / top) * span
      paths.push(elbow(ha, a, h, hb, b, vertical))
      return [(a + b) / 2, h]
    }
    place(tree)
    return paths
  }

  // ---- focus
  const initial = React.useMemo(() => {
    if (!defaultSelected) return null
    const r = rows.indexOf(defaultSelected.row)
    const c = columns.indexOf(defaultSelected.column)
    return r < 0 || c < 0 ? null : { r, c }
  }, [defaultSelected, rows, columns])
  const [hover, setHover] = React.useState<{ r: number; c: number } | null>(null)
  const [selected, setSelected] = React.useState<{ r: number; c: number } | null>(initial)
  const [cursor, setCursor] = React.useState<{ r: number; c: number }>(initial ?? { r: rowOrder[0] ?? 0, c: colOrder[0] ?? 0 })
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (a: { r: number; c: number } | null): HeatmapFocus | null =>
    a
      ? {
          row: a.r,
          column: a.c,
          rowName: rows[a.r],
          columnName: columns[a.c],
          value: shown[a.r][a.c],
          raw: values[a.r][a.c],
          rowCluster: rowClusters ? rowClusters[a.r] + 1 : undefined,
          columnCluster: colClusters ? colClusters[a.c] + 1 : undefined,
        }
      : null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  const activeKey = active ? `${active.r}:${active.c}` : ""
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, scaled])

  const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))
  const say = (a: { r: number; c: number } | null) => {
    const f = focusOf(a)
    if (!f) return ""
    return `${f.rowName}, ${f.columnName}: ${scaled ? `z ${fmt(f.value)}, value ${fmt(f.raw)}` : fmt(f.raw)}`
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const ri = rowOrder.indexOf(cursor.r)
    const ci = colOrder.indexOf(cursor.c)
    let next = cursor
    if (ev.key === "ArrowRight") next = { r: cursor.r, c: colOrder[Math.min(colOrder.length - 1, ci + 1)] }
    else if (ev.key === "ArrowLeft") next = { r: cursor.r, c: colOrder[Math.max(0, ci - 1)] }
    else if (ev.key === "ArrowDown") next = { r: rowOrder[Math.min(rowOrder.length - 1, ri + 1)], c: cursor.c }
    else if (ev.key === "ArrowUp") next = { r: rowOrder[Math.max(0, ri - 1)], c: cursor.c }
    else if (ev.key === "Home") next = { r: cursor.r, c: colOrder[0] }
    else if (ev.key === "End") next = { r: cursor.r, c: colOrder[colOrder.length - 1] }
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }
  const hit = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    const py = ev.clientY - b.top
    const c = colOrder.find((i) => px >= colX[i] && px < colX[i] + cellW)
    const r = rowOrder.find((i) => py >= rowY[i] && py < rowY[i] + cellHeight)
    return c == null || r == null ? null : { r, c }
  }

  // ---- annotation colors
  const annColors = anns.map((a) => {
    const levels = [...new Set(a.values)]
    const used = new Set(Object.values(a.colors ?? {}))
    const free = PALETTE.filter((c) => !used.has(c))
    let k = 0
    return Object.fromEntries(levels.map((l) => [l, a.colors?.[l] ?? free[k++ % free.length]])) as Record<string, Color>
  })

  const label = ariaLabel ?? `Heatmap of ${rows.length} rows by ${columns.length} columns${clusterRows || clusterCols ? ", clustered" : ""}`
  const ar = active?.r
  const ac = active?.c
  const matrixRight = left + matrixW

  return (
    <div data-slot="heatmap" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        )}
        style={{ height }}
        {...(selectable
          ? {
              role: "grid",
              tabIndex: 0,
              "aria-label": label,
              "aria-description": say(selected ?? cursor),
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerMove: (ev: React.PointerEvent) => setHover(hit(ev)),
              onPointerLeave: () => setHover(null),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = hit(ev)
                if (h) {
                  setSelected(h)
                  setCursor(h)
                }
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {selectable && (
          <span className="sr-only" aria-live="polite">
            {focused ? say(cursor) : ""}
          </span>
        )}
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="block overflow-visible">
            {/* dendrograms */}
            {rowTree && (
              <g fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.75}>
                {dendro(rowTree.tree, rowY, cellHeight, DENDRO_ROW, DENDRO_ROW - 2, false).map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </g>
            )}
            {colTree && (
              <g fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.75}>
                {dendro(colTree.tree, colX, cellW, DENDRO_COL, DENDRO_COL - 2, true).map((d, i) => (
                  <path key={i} d={d} />
                ))}
              </g>
            )}

            {/* cluster bars */}
            {rowClusters &&
              [...new Set(rowClusters)].map((k) => {
                const members = rowOrder.filter((r) => rowClusters[r] === k)
                const y0 = rowY[members[0]]
                const y1 = rowY[members[members.length - 1]] + cellHeight - GAP
                return <rect key={k} x={dendroW + 1} y={y0} width={5} height={y1 - y0} rx={2.5} fill={cv(PALETTE[k % PALETTE.length])} />
              })}
            {colClusters &&
              [...new Set(colClusters)].map((k) => {
                const members = colOrder.filter((c) => colClusters[c] === k)
                const x0 = colX[members[0]]
                const x1 = colX[members[members.length - 1]] + cellW - GAP
                return <rect key={k} x={x0} y={(colTree ? DENDRO_COL : 0) + 2} width={x1 - x0} height={5} rx={2.5} fill={cv(PALETTE[(k + 3) % PALETTE.length])} />
              })}

            {/* annotation bands */}
            {anns.map((a, ai) => {
              const y = (colTree ? DENDRO_COL : 0) + (colClusters ? 10 : 0) + ai * (ANN_H + 3)
              return (
                <g key={a.name}>
                  {colOrder.map((c) => (
                    <rect key={c} x={colX[c]} y={y} width={cellW - GAP} height={ANN_H} rx={3} fill={cv(annColors[ai][a.values[c]])} />
                  ))}
                  <text x={matrixRight + 6} y={y + ANN_H - 2} className="fill-muted-foreground text-[0.6875rem]">
                    {a.name}
                  </text>
                </g>
              )
            })}

            {/* tiles */}
            {rowOrder.map((r) =>
              colOrder.map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={colX[c]}
                  y={rowY[r]}
                  width={cellW - GAP}
                  height={cellHeight - GAP}
                  rx={Math.min(4, (cellHeight - GAP) / 3)}
                  fill={fillOf(shown[r][c])}
                />
              ))
            )}

            {/* the cell in focus */}
            {ar != null && ac != null && (
              <rect
                x={colX[ac] - 2.5}
                y={rowY[ar] - 2.5}
                width={cellW - GAP + 5}
                height={cellHeight - GAP + 5}
                rx={Math.min(6, (cellHeight - GAP) / 3 + 2)}
                fill="none"
                stroke="var(--foreground)"
                strokeWidth={2}
              />
            )}

            {/* row labels */}
            {rowOrder.map((r) => (
              <text
                key={r}
                x={matrixRight + 6}
                y={rowY[r] + (cellHeight - GAP) / 2 + 3.8}
                className={cn(
                  "text-[0.6875rem]",
                  italicRows && "italic",
                  r === ar ? "fill-foreground font-semibold" : ar != null ? "fill-muted-foreground" : "fill-foreground"
                )}
              >
                {rows[r]}
              </text>
            ))}

            {/* column labels */}
            {colOrder.map((c) => {
              const cx = colX[c] + (cellW - GAP) / 2
              const y = top + matrixH + 6
              const cls = cn("text-[0.6875rem]", c === ac ? "fill-foreground font-semibold" : ac != null ? "fill-muted-foreground" : "fill-foreground")
              return rotate ? (
                <text key={c} x={cx + 3} y={y + 4} transform={`rotate(-50 ${cx + 3} ${y + 4})`} textAnchor="end" className={cls}>
                  {columns[c]}
                </text>
              ) : (
                <text key={c} x={cx} y={y + 9} textAnchor="middle" className={cls}>
                  {columns[c]}
                </text>
              )
            })}
          </svg>
        )}
      </div>
      <HeatmapLegend
        palette={palette}
        color={color}
        low={lowest}
        high={palette === "diverging" ? center + lim : lim}
        center={palette === "diverging" ? center : undefined}
        label={legend ?? (scaled ? "Row z-score" : undefined)}
        annotations={anns.map((a, i) => ({ name: a.name, colors: annColors[i] }))}
        style={{ paddingLeft: left }}
      />
    </div>
  )
}

/** The color scale as a pill with its ends and middle, and a key to each annotation. */
function HeatmapLegend({
  palette,
  color = "purple",
  low,
  high,
  center,
  label,
  annotations = [],
  className,
  ...props
}: React.ComponentProps<"div"> & {
  palette: "diverging" | "sequential"
  color?: Color
  low: number
  high: number
  center?: number
  label?: string
  annotations?: { name: string; colors: Record<string, Color> }[]
}) {
  const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : String(Math.round(v * 10) / 10))
  const bg =
    palette === "diverging"
      ? `linear-gradient(in oklab to right, var(--blue), color-mix(in oklab, var(--blue) 50%, var(--blue-container)), var(--surface-container, var(--muted)), color-mix(in oklab, var(--red) 50%, var(--red-container)), var(--red))`
      : `linear-gradient(in oklab to right, var(--surface-container, var(--muted)), color-mix(in oklab, var(--${color}) 50%, var(--${color}-container)), ${cv(color)})`
  return (
    <div data-slot="heatmap-legend" className={cn("flex flex-wrap items-start gap-x-8 gap-y-3", className)} {...props}>
      <div className="grid gap-1">
        <div className="h-2.5 w-40 rounded-full" style={{ background: bg }} />
        <div className="flex w-40 justify-between text-[0.6875rem] tabular-nums text-muted-foreground">
          <span>{fmt(low)}</span>
          {center != null && <span>{fmt(center)}</span>}
          <span>{fmt(high)}</span>
        </div>
        {label && <div className="text-[0.75rem] font-medium text-foreground">{label}</div>}
      </div>
      {annotations.map((a) => (
        <div key={a.name} className="grid gap-1.5">
          <div className="text-[0.75rem] font-medium text-foreground">{a.name}</div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {Object.entries(a.colors).map(([v, c]) => (
              <span key={v} className="inline-flex items-center gap-1.5 text-[0.75rem] text-muted-foreground">
                <span className="size-2.5 rounded-[3px]" style={{ background: cv(c) }} />
                {v}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export { Heatmap, HeatmapLegend, type HeatmapProps }
