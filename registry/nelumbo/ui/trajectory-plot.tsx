"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Trajectory Plot and Pseudotime Plot
 *
 * Cells ordered along a developmental path, in the chart family's language.
 *
 * TrajectoryPlot is an embedding (UMAP, PCA, diffusion map) with the
 * lineages drawn over it:
 *
 * - Cells as small dots, coloured by pseudotime on a ramp from pale to full
 *   colour, or by group in the family's hues.
 * - Each lineage a smooth thick curve through its points with a soft halo,
 *   an arrowhead where it ends and its name in a pill; branch points as
 *   rings.
 * - Pointing at a cell names it; pointing at a lineage, or walking them
 *   with the arrows when `selectable`, lights its cells and pales the rest.
 *
 * PseudotimePlot is genes against pseudotime: each cell's value as a pale
 * dot and a smoothed trend per lineage in full colour, the value axis on
 * the right. Pointing reads every lineage's trend at that pseudotime.
 *
 *   <TrajectoryPlot cells={cells} lineages={[{ name: "Erythroid", points: [[0, 0], [3, 0], [6, 2.5]] }]} />
 *   <PseudotimePlot cells={cells} gene="GATA1" />
 *
 * Helpers: `smoothTrend` (a Gaussian-kernel trend along pseudotime).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "green", "amber", "purple", "red", "cyan", "orange", "pink"]

export type TrajectoryCell = { x: number; y: number; pseudotime?: number; group?: string; lineages?: string[]; id?: string }
export type Lineage = { name: string; points: [number, number][]; color?: Color }
export type TrajectoryFocus = { lineage: string | null; cell: TrajectoryCell | null } | null

function useResolved(ref: React.RefObject<HTMLElement | null>, specs: string[]) {
  // canvas does not read CSS variables: resolve each color by painting it
  const [colors, setColors] = React.useState<string[]>([])
  const key = specs.join("|")
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const probe = document.createElement("span")
    probe.style.display = "none"
    el.appendChild(probe)
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    ctx.canvas.width = ctx.canvas.height = 1
    const run = () =>
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          const d = ctx.getImageData(0, 0, 1, 1).data
          return `rgb(${d[0]},${d[1]},${d[2]})`
        }),
      )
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

function useWidth() {
  const ref = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** A smooth path through points (Catmull–Rom as cubic Béziers), from point `from` to point `to`. At `pivot` the
 * tangent follows the way in only, so lineages that share points up to it share the same curve. */
function smoothPath(p: [number, number][], { from = 0, to = p.length - 1, pivot = -1 }: { from?: number; to?: number; pivot?: number } = {}) {
  if (to - from < 1) return ""
  const tangent = (i: number): [number, number] => {
    const a = p[Math.max(0, i - 1)]
    const b = i === pivot ? p[i] : p[Math.min(p.length - 1, i + 1)]
    const k = i === pivot ? 3 : 6
    return [(b[0] - a[0]) / k, (b[1] - a[1]) / k]
  }
  let d = `M${p[from][0]},${p[from][1]}`
  for (let i = from; i < to; i++) {
    const t1 = tangent(i)
    const t2 = tangent(i + 1)
    d += `C${p[i][0] + t1[0]},${p[i][1] + t1[1]} ${p[i + 1][0] - t2[0]},${p[i + 1][1] - t2[1]} ${p[i + 1][0]},${p[i + 1][1]}`
  }
  return d
}

const rgb = (c: string) => (c.match(/\d+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number)

type TrajectoryPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  cells: TrajectoryCell[]
  lineages?: Lineage[]
  /** Colour cells by pseudotime or by group. Default: pseudotime when cells carry it. */
  by?: "pseudotime" | "group"
  color?: Color
  /** Points where lineages part, drawn as rings. */
  branches?: [number, number][]
  height?: number
  pointSize?: number
  selectable?: boolean
  onActiveChange?: (focus: TrajectoryFocus) => void
}

function TrajectoryPlot({
  cells,
  lineages = [],
  by,
  color = "purple",
  branches = [],
  height = 420,
  pointSize,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: TrajectoryPlotProps) {
  const [wrap, width] = useWidth()
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const mode = by ?? (cells.some((c) => c.pseudotime != null) ? "pseudotime" : "group")
  const groups = React.useMemo(() => [...new Set(cells.map((c) => c.group).filter((g): g is string => g != null))], [cells])
  const lineColor = (l: Lineage, k: number) => `var(--${l.color ?? HUES[k % HUES.length]})`

  // ---- extent
  const ext = React.useMemo(() => {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const c of cells) {
      x0 = Math.min(x0, c.x)
      x1 = Math.max(x1, c.x)
      y0 = Math.min(y0, c.y)
      y1 = Math.max(y1, c.y)
    }
    return { x0, x1, y0, y1 }
  }, [cells])
  const PAD = 24
  const k = Math.min((width - PAD * 2) / (ext.x1 - ext.x0 || 1), (height - PAD * 2) / (ext.y1 - ext.y0 || 1))
  const ox = (width - (ext.x1 - ext.x0) * k) / 2
  const oy = (height - (ext.y1 - ext.y0) * k) / 2
  const X = (v: number) => ox + (v - ext.x0) * k
  const Y = (v: number) => height - oy - (v - ext.y0) * k // y up
  const r = pointSize ?? Math.max(1.2, Math.min(3, 70 / Math.sqrt(cells.length)))

  // ---- focus
  const [hoverCell, setHoverCell] = React.useState<number | null>(null)
  const [hoverLine, setHoverLine] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const activeLine = hoverLine ?? (focused && selectable && lineages.length ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    const cell = hoverCell != null ? cells[hoverCell] : null
    const line = activeLine != null ? (lineages[activeLine]?.name ?? null) : null
    cb.current?.(cell || line ? { lineage: line, cell } : null)
  }, [hoverCell, activeLine, cells, lineages])

  const specs = React.useMemo(
    () => [
      `color-mix(in oklab, var(--${color}) 18%, var(--surface-container-high))`,
      `color-mix(in oklab, var(--${color}) 60%, var(--${color}-container))`,
      `var(--${color})`,
      "var(--surface-container-high)",
      ...groups.map((_, i) => `var(--${HUES[i % HUES.length]})`),
    ],
    [color, groups],
  )
  const resolved = useResolved(wrap, specs)

  React.useEffect(() => {
    const c = canvas.current
    if (!c || !width || resolved.length < specs.length) return
    const dpr = window.devicePixelRatio || 1
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
    const ctx = c.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const [lo, mid, hi] = [rgb(resolved[0]), rgb(resolved[1]), rgb(resolved[2])]
    const ramp = (t: number) => {
      const [a, b, u] = t < 0.5 ? [lo, mid, t / 0.5] : [mid, hi, (t - 0.5) / 0.5]
      return `rgb(${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)})`
    }
    const pts = Math.max(...cells.map((c) => c.pseudotime ?? 0)) || 1
    const lit = activeLine != null ? lineages[activeLine]?.name : null
    const order = cells.map((_, i) => i)
    if (mode === "pseudotime") order.sort((a, b) => (cells[a].pseudotime ?? 0) - (cells[b].pseudotime ?? 0))
    // pale ones first, so the lineage in focus sits on top
    if (lit) order.sort((a, b) => Number(!!cells[a].lineages?.includes(lit)) - Number(!!cells[b].lineages?.includes(lit)))
    for (const i of order) {
      const cell = cells[i]
      const dim = lit && !cell.lineages?.includes(lit)
      ctx.fillStyle = dim ? resolved[3] : mode === "pseudotime" ? ramp((cell.pseudotime ?? 0) / pts) : resolved[4 + Math.max(0, groups.indexOf(cell.group ?? ""))]
      ctx.beginPath()
      ctx.arc(X(cell.x), Y(cell.y), r, 0, Math.PI * 2)
      ctx.fill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cells, width, height, resolved.join("|"), activeLine, mode, r, k])

  // how many leading points each lineage shares with another: that stretch is drawn once, neutral, as a trunk
  const sharedOf = lineages.map((l, i) =>
    Math.max(
      0,
      ...lineages.map((m, j) => {
        if (i === j) return 0
        let k = 0
        while (k < l.points.length && k < m.points.length && l.points[k][0] === m.points[k][0] && l.points[k][1] === m.points[k][1]) k++
        return k
      }),
    ),
  )
  const paths = lineages.map((l, i) => {
    const p = l.points.map(([a, b]) => [X(a), Y(b)] as [number, number])
    const end = p[p.length - 1]
    const prev = p[p.length - 2] ?? p[0]
    const ang = Math.atan2(end[1] - prev[1], end[0] - prev[0])
    const pivot = sharedOf[i] >= 2 ? sharedOf[i] - 1 : -1
    return { d: smoothPath(p, { from: Math.max(0, pivot), pivot }), trunk: pivot > 0 ? smoothPath(p, { to: pivot, pivot }) : "", end, ang, p }
  })

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    // a lineage's curve within 8px, by its control polyline sampled finely
    let line: number | null = null
    let ld = 8
    paths.forEach((pa, li) => {
      for (let s = 0; s < pa.p.length - 1; s++) {
        const [ax, ay] = pa.p[s]
        const [bx, by2] = pa.p[s + 1]
        const L = Math.hypot(bx - ax, by2 - ay) || 1
        const t = Math.max(0, Math.min(1, ((mx - ax) * (bx - ax) + (my - ay) * (by2 - ay)) / (L * L)))
        const d = Math.hypot(ax + t * (bx - ax) - mx, ay + t * (by2 - ay) - my)
        if (d < ld) {
          ld = d
          line = li
        }
      }
    })
    let cell: number | null = null
    let cd = (r + 3) ** 2
    cells.forEach((c, i) => {
      const d = (X(c.x) - mx) ** 2 + (Y(c.y) - my) ** 2
      if (d < cd) {
        cd = d
        cell = i
      }
    })
    return { line, cell }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!lineages.length) return
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(lineages.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const label =
    ariaLabel ??
    `Trajectory of ${cells.length.toLocaleString("en-US")} cells${lineages.length ? ` along ${lineages.length} lineages: ${lineages.map((l) => l.name).join(", ")}` : ""}, coloured by ${mode}`
  const hc = hoverCell != null ? cells[hoverCell] : null
  const tip = hc ? [hc.id, hc.group, hc.pseudotime != null ? `pseudotime ${hc.pseudotime.toFixed(2)}` : null].filter(Boolean).join(", ") : ""

  return (
    <div data-slot="trajectory-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height }}
        onPointerMove={(ev) => {
          const h = at(ev)
          setHoverCell(h.cell)
          setHoverLine(h.line)
        }}
        onPointerLeave={() => {
          setHoverCell(null)
          setHoverLine(null)
        }}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, lineages.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                activeLine != null && lineages[activeLine]
                  ? `${lineages[activeLine].name}: ${cells.filter((c) => c.lineages?.includes(lineages[activeLine].name)).length} cells`
                  : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h.line)
                if (h.line != null) setCursor(h.line)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        <canvas ref={canvas} className="absolute inset-0" style={{ width, height }} />
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {[...paths.keys()]
              .sort((a, b) => Number(activeLine === a) - Number(activeLine === b))
              .map((li) => [paths[li], li] as const)
              .map(([pa, li]) =>
                pa.trunk ? (
                  <g key={`t${li}`}>
                    <path d={pa.trunk} fill="none" stroke="var(--background)" strokeWidth={9} strokeLinecap="round" opacity={0.85} />
                    <path
                      d={pa.trunk}
                      fill="none"
                      stroke={activeLine === li ? lineColor(lineages[li], li) : "var(--foreground)"}
                      strokeWidth={activeLine === li ? 5 : 3.5}
                      strokeLinecap="round"
                    />
                  </g>
                ) : null,
              )}
            {paths.map((pa, li) => {
              const lit = activeLine === li
              const dim = activeLine != null && !lit
              const col = lineColor(lineages[li], li)
              const [ex, ey] = pa.end
              const a = pa.ang
              const s = 9
              return (
                <g key={li} opacity={dim ? 0.35 : 1}>
                  <path d={pa.d} fill="none" stroke="var(--background)" strokeWidth={lit ? 11 : 9} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
                  <path d={pa.d} fill="none" stroke={col} strokeWidth={lit ? 5 : 3.5} strokeLinecap="round" strokeLinejoin="round" />
                  <path
                    d={`M${ex - s * Math.cos(a - 0.5)},${ey - s * Math.sin(a - 0.5)}L${ex + 2 * Math.cos(a)},${ey + 2 * Math.sin(a)}L${ex - s * Math.cos(a + 0.5)},${ey - s * Math.sin(a + 0.5)}`}
                    fill="none"
                    stroke={col}
                    strokeWidth={lit ? 5 : 3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )
            })}
            {branches.map(([bx, by2], i) => (
              <g key={i}>
                <circle cx={X(bx)} cy={Y(by2)} r={7} fill="var(--background)" />
                <circle cx={X(bx)} cy={Y(by2)} r={5} fill="none" stroke="var(--foreground)" strokeWidth={2} />
              </g>
            ))}
            {paths.map((pa, li) => {
              const name = lineages[li].name
              const w = name.length * 6.6 + 18
              const [ex, ey] = pa.end
              const right = Math.cos(pa.ang) >= 0
              let x0 = right ? ex + 12 : ex - 12 - w
              x0 = Math.max(0, Math.min(width - w, x0))
              const y0 = Math.max(0, Math.min(height - 22, ey - 11 + (Math.sin(pa.ang) > 0.5 ? 12 : Math.sin(pa.ang) < -0.5 ? -12 : 0)))
              const lit = activeLine === li
              const col = lineColor(lineages[li], li)
              return (
                <g key={`n${li}`} opacity={activeLine != null && !lit ? 0.45 : 1}>
                  <rect x={x0} y={y0} width={w} height={22} rx={11} fill={lit ? col : `color-mix(in oklab, ${col} 18%, var(--background))`} />
                  <text x={x0 + w / 2} y={y0 + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600]" fill={lit ? "var(--background)" : "var(--foreground)"}>
                    {name}
                  </text>
                </g>
              )
            })}
            {hc &&
              (() => {
                const cx = X(hc.x)
                const cy = Y(hc.y)
                const w = tip.length * 6.5 + 18
                const x0 = Math.max(0, Math.min(width - w, cx - w / 2))
                const y0 = cy - 34 < 0 ? cy + 12 : cy - 34
                return (
                  <g>
                    <circle cx={cx} cy={cy} r={r + 3} fill="none" stroke="var(--foreground)" strokeWidth={1.75} />
                    <rect x={x0} y={y0} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={y0 + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {tip}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {mode === "pseudotime" ? (
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <span>Early</span>
          <span
            className="h-2 w-40 rounded-full"
            style={{
              background: `linear-gradient(to right, color-mix(in oklab, var(--${color}) 18%, var(--surface-container-high)), color-mix(in oklab, var(--${color}) 60%, var(--${color}-container)), var(--${color}))`,
            }}
          />
          <span>Late</span>
          <span className="font-[520] text-foreground">Pseudotime</span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g, i) => (
            <span
              key={g}
              className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground"
              style={{ background: `color-mix(in oklab, var(--${HUES[i % HUES.length]}) 14%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: `var(--${HUES[i % HUES.length]})` }} />
              {g}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- expression along pseudotime

export type PseudotimeCell = { pseudotime: number; value: number; lineage?: string }
export type PseudotimeFocus = { pseudotime: number; trends: { lineage: string; value: number }[] } | null

/** A Gaussian-kernel trend of value against pseudotime, at `n` evenly spaced points. */
export function smoothTrend(cells: { pseudotime: number; value: number }[], { n = 80, bandwidth }: { n?: number; bandwidth?: number } = {}) {
  if (!cells.length) return []
  const t0 = Math.min(...cells.map((c) => c.pseudotime))
  const t1 = Math.max(...cells.map((c) => c.pseudotime))
  const bw = bandwidth ?? ((t1 - t0) / 14 || 1)
  return Array.from({ length: n }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / (n - 1)
    let sw = 0
    let sv = 0
    for (const c of cells) {
      const w = Math.exp(-(((c.pseudotime - t) / bw) ** 2) / 2)
      sw += w
      sv += w * c.value
    }
    return { t, value: sw ? sv / sw : 0 }
  })
}

type PseudotimePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  cells: PseudotimeCell[]
  gene?: string
  /** Colours for lineages; the family's hues in turn otherwise. */
  colors?: Record<string, Color>
  height?: number
  onActiveChange?: (focus: PseudotimeFocus) => void
}

function PseudotimePlot({ cells, gene, colors, height = 220, onActiveChange, className, "aria-label": ariaLabel, ...props }: PseudotimePlotProps) {
  const [wrap, width] = useWidth()
  const names = React.useMemo(() => [...new Set(cells.map((c) => c.lineage ?? "All"))], [cells])
  const col = (n: string, i: number) => `var(--${colors?.[n] ?? HUES[i % HUES.length]})`
  const trends = React.useMemo(() => names.map((n) => smoothTrend(cells.filter((c) => (c.lineage ?? "All") === n))), [cells, names])
  const tmax = Math.max(...cells.map((c) => c.pseudotime)) || 1
  const vmax = (() => {
    const m = Math.max(...cells.map((c) => c.value)) || 1
    const p = 10 ** Math.floor(Math.log10(m))
    return Math.ceil(m / p) * p
  })()
  const PAD = { l: 4, r: 40, t: 26, b: 26 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const X = (t: number) => PAD.l + (t / tmax) * iw
  const Y = (v: number) => PAD.t + ih - (v / vmax) * ih

  const [hover, setHover] = React.useState<number | null>(null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  const read = (t: number) =>
    names.map((n, i) => {
      const tr = trends[i]
      const near = tr.reduce((b, p) => (Math.abs(p.t - t) < Math.abs(b.t - t) ? p : b), tr[0])
      return { lineage: n, value: near && Math.abs(near.t - t) <= tmax / 40 ? near.value : NaN }
    })
  React.useEffect(() => {
    cb.current?.(hover == null ? null : { pseudotime: hover, trends: read(hover).filter((r) => Number.isFinite(r.value)) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hover, trends])

  const label = ariaLabel ?? `${gene ?? "Expression"} along pseudotime in ${names.length} lineage${names.length === 1 ? "" : "s"}: ${names.join(", ")}`
  const d = (tr: { t: number; value: number }[]) => smoothPath(tr.map((p) => [X(p.t), Y(p.value)] as [number, number]))

  return (
    <div data-slot="pseudotime-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        role="img"
        aria-label={label}
        className="relative w-full select-none"
        style={{ height }}
        onPointerMove={(ev) => {
          const b = wrap.current!.getBoundingClientRect()
          const mx = ev.clientX - b.left
          setHover(mx >= PAD.l && mx <= PAD.l + iw ? ((mx - PAD.l) / iw) * tmax : null)
        }}
        onPointerLeave={() => setHover(null)}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {gene && (
              <text x={PAD.l} y={12} className="fill-foreground text-[0.8125rem] font-[600] italic">
                {gene}
              </text>
            )}
            {cells.map((c, i) => (
              <circle
                key={i}
                cx={X(c.pseudotime)}
                cy={Y(c.value)}
                r={1.6}
                fill={`color-mix(in oklab, ${col(c.lineage ?? "All", names.indexOf(c.lineage ?? "All"))} 35%, var(--surface-container-high))`}
              />
            ))}
            {trends.map((tr, i) => (
              <g key={names[i]}>
                <path d={d(tr)} fill="none" stroke="var(--background)" strokeWidth={7} strokeLinecap="round" opacity={0.8} />
                <path d={d(tr)} fill="none" stroke={col(names[i], i)} strokeWidth={3.5} strokeLinecap="round" />
              </g>
            ))}
            {[vmax, vmax / 2, 0].map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={Y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {Number(v.toPrecision(3))}
              </text>
            ))}
            <rect x={PAD.l} y={PAD.t + ih} width={iw} height={1.5} rx={0.75} fill="var(--outline-variant)" />
            <text x={PAD.l} y={height - 6} className="fill-muted-foreground text-[0.75rem]">
              Early
            </text>
            <text x={PAD.l + iw} y={height - 6} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Pseudotime, late
            </text>
            {hover != null && (
              <g>
                <line x1={X(hover)} x2={X(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--foreground)" strokeWidth={1.25} strokeDasharray="2 4" strokeLinecap="round" />
                {read(hover).map((r, i) =>
                  Number.isFinite(r.value) ? (
                    <g key={r.lineage}>
                      <circle cx={X(hover)} cy={Y(r.value)} r={5} fill={col(r.lineage, i)} stroke="var(--background)" strokeWidth={2} />
                      {(() => {
                        const text = `${r.lineage} ${r.value.toFixed(2)}`
                        const w = text.length * 6.4 + 16
                        const x0 = X(hover) + 10 + w > width ? X(hover) - 10 - w : X(hover) + 10
                        return (
                          <g>
                            <rect x={x0} y={Y(r.value) - 10} width={w} height={20} rx={10} fill="var(--inverse-surface)" />
                            <text
                              x={x0 + w / 2}
                              y={Y(r.value)}
                              dy="0.35em"
                              textAnchor="middle"
                              className="text-[0.6875rem] font-[600] tabular-nums"
                              fill="var(--inverse-foreground)"
                            >
                              {text}
                            </text>
                          </g>
                        )
                      })()}
                    </g>
                  ) : null,
                )}
              </g>
            )}
          </svg>
        )}
      </div>
      {names.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {names.map((n, i) => (
            <span key={n} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="h-1 w-3 rounded-full" style={{ background: col(n, i) }} />
              {n}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { TrajectoryPlot, PseudotimePlot, type TrajectoryPlotProps, type PseudotimePlotProps }
