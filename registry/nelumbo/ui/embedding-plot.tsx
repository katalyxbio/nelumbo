"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Embedding Plot
 *
 * Cells or samples in two dimensions, a UMAP, t-SNE or PCA, in the chart
 * family's language:
 *
 * - Points are drawn on a canvas, so tens of thousands stay smooth, in a
 *   shuffled order so no group hides another.
 * - Colored by `group` (clusters, cell types), each named by a pill at its
 *   centre and a chip in the legend with its count; chips hide and show
 *   groups. Or colored by `values` (a gene's expression), on a ramp from
 *   the surface up one hue with the highest drawn on top, so a marker's
 *   cells are never buried.
 * - Axes are only arrows and names ("UMAP 1"), since an embedding's
 *   coordinates mean nothing; give `variance` for a PCA and they say how
 *   much each component explains.
 * - Pointing at a cell lights its group and dims the rest to the outline
 *   color; `selectable` makes the plot one keyboard stop where Left and
 *   Right walk the groups, and a click keeps one lit.
 *
 *   <EmbeddingPlot points={cells} axes={["UMAP 1", "UMAP 2"]} />
 *   <EmbeddingPlot points={cells} values={expression.CD3E} valueLabel="CD3E" />
 *
 * Helpers: `groupCentroids` (each group's median point and count).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const PALETTE: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

export type EmbeddingPoint = { x: number; y: number; group?: string; id?: string }

export type EmbeddingFocus = {
  group: string
  count: number
  /** Share of all points, 0 to 1. */
  share: number
  /** With values: the mean in this group, and the share of its points above zero. */
  mean?: number
  expressing?: number
} | null

/** Each group's median point (robust to stragglers) and size, in order of first appearance. */
export function groupCentroids(points: EmbeddingPoint[]) {
  const by = new Map<string, { xs: number[]; ys: number[] }>()
  for (const p of points) {
    const g = p.group ?? ""
    if (!by.has(g)) by.set(g, { xs: [], ys: [] })
    by.get(g)!.xs.push(p.x)
    by.get(g)!.ys.push(p.y)
  }
  const median = (a: number[]) => {
    const s = [...a].sort((p, q) => p - q)
    return s[Math.floor(s.length / 2)]
  }
  const q = (a: number[], f: number) => [...a].sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(a.length * f))]
  return [...by.entries()].map(([group, { xs, ys }]) => ({
    group,
    x: median(xs),
    y: median(ys),
    count: xs.length,
    /** The group's top edge (its highest point), where a small group's name goes. */
    top: q(ys, 1),
    /** Its spread across y (10th to 90th percentile). */
    spread: q(ys, 0.9) - q(ys, 0.1),
  }))
}

type EmbeddingPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  points: EmbeddingPoint[]
  /** One per point: color by these instead of by group. */
  values?: ArrayLike<number>
  /** What the values are, for the legend: "CD3E, log1p". */
  valueLabel?: string
  /** The ramp's hue for values. Default purple. */
  color?: Color
  /** Colors by group; the rest take the palette in order. */
  colors?: Partial<Record<string, Color>>
  /** Axis names. Default ["UMAP 1", "UMAP 2"]. */
  axes?: [string, string]
  /** Variance explained by each axis, 0 to 1, for a PCA. */
  variance?: [number, number]
  /** Pills naming each group at its centre. Default true when colored by group. */
  labels?: boolean
  /** The legend: chips with counts that hide and show groups, or the value ramp. Default true. */
  legend?: boolean
  /** Point radius in px. Default: from the count, 1.6 to 4.5. */
  pointSize?: number
  /** Height in px. Default: the width, at most 520. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: EmbeddingFocus) => void
  defaultSelected?: string
}

const PAD = { l: 36, r: 12, t: 16, b: 36 }

function useResolved(ref: React.RefObject<HTMLElement | null>, specs: string[]) {
  // canvas does not read CSS variables: resolve each color through a probe, again when the theme changes
  const [colors, setColors] = React.useState<string[]>([])
  const key = specs.join("|")
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const probe = document.createElement("span")
    probe.style.display = "none"
    el.appendChild(probe)
    const ctx = document.createElement("canvas").getContext("2d")!
    const run = () => {
      setColors(
        specs.map((s) => {
          probe.style.color = s
          const c = getComputedStyle(probe).color
          ctx.fillStyle = "#000"
          ctx.fillStyle = c
          return ctx.fillStyle
        })
      )
    }
    run()
    const mo = new MutationObserver(run)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    return () => {
      mo.disconnect()
      probe.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return colors
}

function EmbeddingPlot({
  points,
  values,
  valueLabel,
  color = "purple",
  colors,
  axes = ["UMAP 1", "UMAP 2"],
  variance,
  labels,
  legend = true,
  pointSize,
  height: heightProp,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: EmbeddingPlotProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  const height = heightProp ?? Math.min(520, Math.max(240, width * 0.78))

  const byValue = values != null
  const centroids = React.useMemo(() => groupCentroids(points), [points])
  const groups = centroids.map((c) => c.group)
  const colorOf = React.useMemo(() => {
    const used = new Set(Object.values(colors ?? {}))
    const free = PALETTE.filter((c) => !used.has(c))
    let k = 0
    // past the palette, a second lap in deeper shades, so no two groups share a color
    const m = new Map(
      groups.map((g) => {
        const given = colors?.[g]
        if (given) return [g, `var(--${given})`]
        const i = k++
        const c = free[i % free.length]
        return [g, i < free.length ? `var(--${c})` : `color-mix(in oklab, var(--${c}) 62%, var(--foreground))`]
      })
    )
    return (g: string) => m.get(g)!
  }, [groups, colors])
  const showLabels = labels ?? !byValue

  // ---- scales: equal units on both axes, so distances are not stretched
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)]
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const k = Math.min(iw / (x1 - x0 || 1), ih / (y1 - y0 || 1)) * 0.94
  const cx = PAD.l + iw / 2
  const cy = PAD.t + ih / 2
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2
  const sx = React.useCallback((x: number) => cx + (x - mx) * k, [cx, mx, k])
  const sy = React.useCallback((y: number) => cy - (y - my) * k, [cy, my, k])
  const r = pointSize ?? Math.max(1.6, Math.min(4.5, 60 / Math.sqrt(points.length)))

  // ---- colors, resolved for the canvas
  const STEPS = 24
  const ramp = (t: number) => {
    const mid = `color-mix(in oklab, var(--${color}) 50%, var(--${color}-container))`
    const surf = "var(--outline-variant)"
    return t <= 0.5 ? `color-mix(in oklab, ${mid} ${Math.round(t * 200)}%, ${surf})` : `color-mix(in oklab, var(--${color}) ${Math.round((t - 0.5) * 200)}%, ${mid})`
  }
  const specs = React.useMemo(
    () => [
      "var(--outline-variant)",
      ...groups.map((g) => colorOf(g)),
      ...Array.from({ length: STEPS }, (_, i) => ramp(i / (STEPS - 1))),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups.join("|"), colorOf, color]
  )
  const resolved = useResolved(wrap, specs)

  // ---- order: shuffled for groups, ascending for values (the highest on top)
  const order = React.useMemo(() => {
    const idx = points.map((_, i) => i)
    if (byValue) return idx.sort((a, b) => values![a] - values![b])
    let s = 17
    for (let i = idx.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0
      const j = s % (i + 1)
      ;[idx[i], idx[j]] = [idx[j], idx[i]]
    }
    return idx
  }, [points, values, byValue])
  const vmax = React.useMemo(() => {
    if (!byValue) return 1
    let m = 0
    for (let i = 0; i < values!.length; i++) if (values![i] > m) m = values![i]
    return m || 1
  }, [values, byValue])

  // ---- focus and hidden groups
  const [hidden, setHidden] = React.useState<Set<string>>(new Set())
  const [hover, setHover] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<string | null>(defaultSelected ?? null)
  const [cursor, setCursor] = React.useState<string>(defaultSelected ?? groups[0] ?? "")
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)

  const focusOf = (g: string | null): EmbeddingFocus => {
    if (g == null) return null
    const c = centroids.find((x) => x.group === g)
    if (!c) return null
    const f: NonNullable<EmbeddingFocus> = { group: g, count: c.count, share: c.count / points.length }
    if (byValue) {
      let sum = 0
      let on = 0
      points.forEach((p, i) => {
        if ((p.group ?? "") !== g) return
        sum += values![i]
        if (values![i] > 0) on++
      })
      f.mean = sum / c.count
      f.expressing = on / c.count
    }
    return f
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, values])

  // ---- draw
  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || resolved.length !== specs.length) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(width * dpr)
    cv.height = Math.round(height * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const dim = resolved[0]
    const gi = new Map(groups.map((g, i) => [g, i]))
    const pass = (lit: boolean) => {
      for (const i of order) {
        const p = points[i]
        const g = p.group ?? ""
        if (hidden.has(g)) continue
        const on = active == null || g === active
        if (on !== lit) continue
        ctx.fillStyle = !on
          ? dim
          : byValue
            ? resolved[1 + groups.length + Math.round((Math.max(0, values![i]) / vmax) * (STEPS - 1))]
            : resolved[1 + gi.get(g)!]
        ctx.globalAlpha = on ? 0.9 : 0.55
        ctx.beginPath()
        ctx.arc(sx(p.x), sy(p.y), r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // dimmed points first, so the lit group sits on top of them
    pass(false)
    pass(true)
    ctx.globalAlpha = 1
  }, [width, height, resolved, specs.length, order, points, hidden, active, byValue, values, vmax, groups, sx, sy, r])

  // ---- pointer: the group of the nearest visible point
  const grid = React.useMemo(() => {
    const cell = 12
    const m = new Map<string, number[]>()
    points.forEach((p, i) => {
      const key = `${Math.floor(sx(p.x) / cell)},${Math.floor(sy(p.y) / cell)}`
      if (!m.has(key)) m.set(key, [])
      m.get(key)!.push(i)
    })
    return { cell, m }
  }, [points, sx, sy])
  const nearest = (px: number, py: number) => {
    const { cell, m } = grid
    const gx = Math.floor(px / cell)
    const gy = Math.floor(py / cell)
    let best = -1
    let bd = 10 * 10
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const i of m.get(`${gx + dx},${gy + dy}`) ?? []) {
          if (hidden.has(points[i].group ?? "")) continue
          const d = (sx(points[i].x) - px) ** 2 + (sy(points[i].y) - py) ** 2
          if (d < bd) {
            bd = d
            best = i
          }
        }
    return best < 0 ? null : (points[best].group ?? "")
  }
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    return nearest(ev.clientX - b.left, ev.clientY - b.top)
  }
  const visibleGroups = groups.filter((g) => !hidden.has(g))
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const i = visibleGroups.indexOf(cursor)
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = visibleGroups[(i + 1) % visibleGroups.length]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = visibleGroups[(i - 1 + visibleGroups.length) % visibleGroups.length]
    else if (ev.key === "Home") next = visibleGroups[0]
    else if (ev.key === "End") next = visibleGroups[visibleGroups.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  // ---- labels: largest groups first, each at its centre, else nudged above, below or beside it,
  // else left to the legend, so no two pills ever overlap
  const placedLabels = React.useMemo(() => {
    if (!showLabels || !width) return []
    const out: { c: (typeof centroids)[number]; x: number; y: number; w: number }[] = []
    const boxes: [number, number, number, number][] = []
    const clash = (x: number, y: number, w: number) =>
      x - w / 2 < 2 || x + w / 2 > width - 2 || y - 10 < 2 || y + 10 > height - 2 ||
      boxes.some(([bx, by, bw]) => Math.abs(bx - x) < (bw + w) / 2 + 4 && Math.abs(by - y) < 24)
    for (const c of [...centroids].filter((c) => !hidden.has(c.group)).sort((a, b) => b.count - a.count)) {
      const w = c.group.length * 6.5 + 16
      const x = sx(c.x)
      const small = c.spread * k < 24
      const y = small ? sy(c.top) - 16 : sy(c.y)
      const tries: [number, number][] = [[x, y], [x, y - 24], [x, y + 24], [x + w / 2 + 8, y], [x - w / 2 - 8, y], [x, y - 44], [x, y + 44]]
      const spot = tries.find(([tx, ty]) => !clash(tx, ty, w))
      if (!spot) continue
      boxes.push([spot[0], spot[1], w, 20])
      out.push({ c, x: spot[0], y: spot[1], w })
    }
    return out
     
  }, [showLabels, width, height, centroids, hidden, sx, sy, k])

  const axisName = (i: 0 | 1) => (variance ? `${axes[i]} (${Math.round(variance[i] * 100)}%)` : axes[i])
  const label =
    ariaLabel ??
    `${axes[0].replace(/ ?1$/, "")} of ${points.length.toLocaleString("en-US")} points${byValue ? `, colored by ${valueLabel ?? "value"}` : `, ${groups.length} groups: ${centroids.map((c) => `${c.group} ${c.count}`).join(", ")}`}`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const fmt = (v: number) => (v >= 10 ? v.toFixed(0) : v.toFixed(1))

  return (
    <div data-slot="embedding-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        )}
        style={{ height }}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": groups.length,
              "aria-valuenow": Math.max(1, groups.indexOf(cursor) + 1),
              "aria-valuetext": f ? `${f.group}, ${f.count.toLocaleString("en-US")} points, ${Math.round(f.share * 100)}%` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerMove: (ev: React.PointerEvent) => setHover(at(ev)),
              onPointerLeave: () => setHover(null),
              onPointerDown: (ev: React.PointerEvent) => {
                const g = at(ev)
                setSelected(g)
                if (g != null) setCursor(g)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        <canvas ref={canvas} aria-hidden className="absolute inset-0" style={{ width, height }} />
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* axes: two arrows from the corner with their names */}
            <g stroke="var(--muted-foreground)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path d={`M${PAD.l - 14},${height - 14}H${PAD.l + 34}M${PAD.l + 30},${height - 18}L${PAD.l + 34},${height - 14}L${PAD.l + 30},${height - 10}`} />
              <path d={`M${PAD.l - 14},${height - 14}V${height - 62}M${PAD.l - 18},${height - 58}L${PAD.l - 14},${height - 62}L${PAD.l - 10},${height - 58}`} />
            </g>
            <text x={PAD.l + 42} y={height - 10} className="fill-muted-foreground text-[0.6875rem]">
              {axisName(0)}
            </text>
            <text x={PAD.l - 10} y={height - 70} transform={`rotate(-90 ${PAD.l - 10} ${height - 70})`} className="fill-muted-foreground text-[0.6875rem]">
              {axisName(1)}
            </text>

          </svg>
        )}
        {/* group names at their centres: frosted pills, the points behind them blurred rather than covered */}
        {showLabels &&
          placedLabels.map(({ c, x, y, w }) => {
            const on = active == null || active === c.group
            const here = active === c.group
            return (
              <span
                key={c.group}
                aria-hidden
                className={cn(
                  "pointer-events-none absolute flex h-5 items-center justify-center overflow-hidden rounded-full border-[1.5px] text-[0.6875rem] font-semibold whitespace-nowrap",
                  here ? "border-transparent bg-foreground text-background" : on ? "text-foreground" : "text-muted-foreground"
                )}
                style={{
                  left: x - w / 2,
                  top: y - 10,
                  width: w,
                  // dimmed by color, not opacity: opacity would cut the blur off from the points behind
                  borderColor: here ? undefined : on ? colorOf(c.group) : `color-mix(in oklab, ${colorOf(c.group)} 35%, transparent)`,
                }}
              >
                {!here && (
                  // the blur samples well past the pill and is clipped to it, so it is as strong at the edges as in the middle
                  <span className="absolute -inset-4 bg-[color-mix(in_oklab,var(--background)_45%,transparent)] backdrop-blur-[6px] backdrop-saturate-150" />
                )}
                <span className="relative">{c.group}</span>
              </span>
            )
          })}
      </div>

      {legend &&
        (byValue ? (
          <div className="grid w-44 gap-1">
            <div
              className="h-2.5 rounded-full"
              style={{
                background: `linear-gradient(in oklab to right, var(--outline-variant), color-mix(in oklab, var(--${color}) 50%, var(--${color}-container)), var(--${color}))`,
              }}
            />
            <div className="flex justify-between text-[0.6875rem] tabular-nums text-muted-foreground">
              <span>0</span>
              <span>{fmt(vmax)}</span>
            </div>
            {valueLabel && <div className="text-[0.75rem] font-medium text-foreground">{valueLabel}</div>}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Groups">
            {centroids.map((c) => {
              const off = hidden.has(c.group)
              return (
                <button
                  key={c.group}
                  type="button"
                  aria-pressed={!off}
                  onClick={() =>
                    setHidden((h) => {
                      const n = new Set(h)
                      if (n.has(c.group)) n.delete(c.group)
                      else if (n.size < groups.length - 1) n.add(c.group)
                      return n
                    })
                  }
                  onPointerEnter={() => !off && setHover(c.group)}
                  onPointerLeave={() => setHover(null)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[0.75rem] transition-colors",
                    off ? "border-outline-variant text-muted-foreground" : "border-transparent bg-surface-container text-foreground",
                    "focus-visible:outline-2 focus-visible:outline-ring"
                  )}
                >
                  <span className="size-2.5 rounded-full" style={{ background: off ? "var(--outline-variant)" : colorOf(c.group) }} />
                  {c.group}
                  <span className="tabular-nums text-muted-foreground">{c.count.toLocaleString("en-US")}</span>
                </button>
              )
            })}
          </div>
        ))}
    </div>
  )
}

export { EmbeddingPlot, type EmbeddingPlotProps }
