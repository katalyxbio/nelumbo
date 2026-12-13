"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Design Plot
 *
 * Designed proteins against the cutoffs they must pass, one point per
 * design and check: by default how far the refolded structure is from the
 * design (CA RMSD, across, on a log scale) and how confident the fold is
 * (pLDDT, up), the pass region top left.
 *
 * - The pass region as a rounded tonal block, with the cutoffs dotted at
 *   its edges. A design that passes is drawn in its check's color; one that
 *   fails in a pale tone of it.
 * - `groups` are the checks (ESMFold, Boltz-2, AlphaFold2…), each its own
 *   color and shape; pointing at a design lights every check of it, joined
 *   by a line, so how the checks disagree reads at once.
 * - The best designs named in pills; chips counting the passes per check.
 *   `selectable` walks the designs with the arrows and `onActiveChange`
 *   gets them.
 *
 *   <DesignPlot points={[{ id: "design 1", x: 1.1, y: 88, group: "ESMFold" }, …]} xCut={2} yCut={80} />
 *
 * Any two scores work: set the labels, the cutoffs and which way is better
 * (`xBetter`, `yBetter`), e.g. interaction PAE (low) against ipTM (high).
 * Helper: `designPasses`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type DesignPoint = { id: string; x: number; y: number; group?: string }
export type DesignGroup = { id: string; label?: string; color?: Color }
export type DesignFocus = { id: string; points: (DesignPoint & { pass: boolean })[] } | null

/** Whether a point is on the good side of both cutoffs. */
export function designPasses(p: { x: number; y: number }, xCut?: number, yCut?: number, xBetter: "low" | "high" = "low", yBetter: "low" | "high" = "high") {
  const ok = (v: number, cut: number | undefined, better: "low" | "high") => cut == null || (better === "low" ? v <= cut : v >= cut)
  return ok(p.x, xCut, xBetter) && ok(p.y, yCut, yBetter)
}

type DesignPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  points: DesignPoint[]
  /** The checks, in order, with their colors. Default: the groups found, in blue, orange, green, purple. */
  groups?: DesignGroup[]
  xCut?: number
  yCut?: number
  xBetter?: "low" | "high"
  yBetter?: "low" | "high"
  xLabel?: string
  yLabel?: string
  /** A log scale across. Default true when every x is positive. */
  xLog?: boolean
  xDomain?: [number, number]
  yDomain?: [number, number]
  /** Designs named in pills: the best N (passing in the most checks, then nearest the corner), or these ids. Default 4. */
  labels?: number | string[]
  legend?: boolean
  /** Height in px. Default 380. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: DesignFocus) => void
}

const PAD = { l: 8, r: 44, t: 30, b: 40 }
// a round step giving at most six ticks over a span
const niceStep = (span: number) => [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100].find((s) => span / s <= 6) ?? 200
const DEFAULT_COLORS: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan"]

function DesignPlot({
  points,
  groups,
  xCut = 2,
  yCut = 80,
  xBetter = "low",
  yBetter = "high",
  xLabel = "CA RMSD to the design, Å",
  yLabel = "pLDDT",
  xLog,
  xDomain,
  yDomain,
  labels = 4,
  legend = true,
  height = 380,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: DesignPlotProps) {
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

  const gs = React.useMemo<Required<DesignGroup>[]>(() => {
    const ids = groups?.map((g) => g.id) ?? [...new Set(points.map((p) => p.group ?? ""))]
    return ids.map((id, k) => {
      const g = groups?.find((q) => q.id === id)
      return { id, label: g?.label ?? id, color: g?.color ?? DEFAULT_COLORS[k % DEFAULT_COLORS.length] }
    })
  }, [groups, points])
  const gIndex = React.useMemo(() => new Map(gs.map((g, k) => [g.id, k])), [gs])
  const groupOf = (p: DesignPoint) => gIndex.get(p.group ?? "") ?? 0

  const log = xLog ?? points.every((p) => p.x > 0)
  const [x0, x1] = React.useMemo<[number, number]>(() => {
    if (xDomain) return xDomain
    const xs = points.map((p) => p.x)
    const lo = Math.min(...xs, xCut ?? Infinity)
    const hi = Math.max(...xs, xCut ?? -Infinity)
    if (log) {
      const nice = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100]
      return [[...nice].reverse().find((v) => v <= lo * 0.9) ?? lo * 0.8, nice.find((v) => v >= hi * 1.1) ?? hi * 1.2]
    }
    const pad = (hi - lo) * 0.06 || 1
    return [lo - pad, hi + pad]
  }, [points, xDomain, xCut, log])
  const [y0, y1] = React.useMemo<[number, number]>(() => {
    if (yDomain) return yDomain
    const ys = points.map((p) => p.y)
    const lo = Math.min(...ys, yCut ?? Infinity)
    const hi = Math.max(...ys, yCut ?? -Infinity)
    const step = niceStep(hi - lo)
    return [Math.floor((lo - step * 0.3) / step) * step, Math.min(yLabel === "pLDDT" ? 100 : Infinity, Math.ceil((hi + step * 0.3) / step) * step)]
  }, [points, yDomain, yCut, yLabel])

  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (v: number) => PAD.l + 8 + (log ? (Math.log(Math.max(v, x0)) - Math.log(x0)) / (Math.log(x1) - Math.log(x0)) : (v - x0) / (x1 - x0)) * (iw - 16)
  const sy = (v: number) => PAD.t + ih - 6 - ((Math.max(y0, Math.min(y1, v)) - y0) / (y1 - y0)) * (ih - 12)

  const pass = React.useMemo(() => points.map((p) => designPasses(p, xCut, yCut, xBetter, yBetter)), [points, xCut, yCut, xBetter, yBetter])
  const ids = React.useMemo(() => [...new Set(points.map((p) => p.id))], [points])
  const byId = React.useMemo(() => {
    const m = new Map<string, number[]>()
    points.forEach((p, i) => {
      if (!m.has(p.id)) m.set(p.id, [])
      m.get(p.id)!.push(i)
    })
    return m
  }, [points])
  // the best first: passing in the most checks, then nearest the good corner
  const ranked = React.useMemo(() => {
    const cx = xBetter === "low" ? x0 : x1
    const cy = yBetter === "high" ? y1 : y0
    const score = (id: string) => {
      const is = byId.get(id)!
      const passes = is.filter((i) => pass[i]).length
      const d = is.reduce((s, i) => s + Math.hypot((sx(points[i].x) - sx(cx)) / iw, (sy(points[i].y) - sy(cy)) / ih), 0) / is.length
      return passes * 10 - d
    }
    return [...ids].sort((a, b) => score(b) - score(a))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, byId, pass, points, x0, x1, y0, y1, width, height])

  // ---- focus
  const [hover, setHover] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<string | null>(null)
  const [cursor, setCursor] = React.useState<string>(ranked[0] ?? "")
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (id: string | null): DesignFocus => (id == null || !byId.has(id) ? null : { id, points: byId.get(id)!.map((i) => ({ ...points[i], pass: pass[i] })) })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, points])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: string | null = null
    let bd = 14 * 14
    points.forEach((p) => {
      const d = (sx(p.x) - mx) ** 2 + (sy(p.y) - my) ** 2
      if (d < bd) {
        bd = d
        best = p.id
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!ranked.length) return
    const i = Math.max(0, ranked.indexOf(cursor))
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = ranked[(i + 1) % ranked.length]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = ranked[(i - 1 + ranked.length) % ranked.length]
    else if (ev.key === "Home") next = ranked[0]
    else if (ev.key === "End") next = ranked[ranked.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const colorOf = (i: number) => `var(--${gs[groupOf(points[i])].color})`
  const paleOf = (i: number) => `color-mix(in oklab, var(--${gs[groupOf(points[i])].color}) 30%, var(--surface-container-high))`
  const mark = (k: number, x: number, y: number, r: number, fill: string, key?: React.Key) => {
    const shape = k % 4
    if (shape === 1) return <rect key={key} x={x - r * 0.92} y={y - r * 0.92} width={r * 1.84} height={r * 1.84} rx={r * 0.5} fill={fill} />
    if (shape === 2)
      return (
        <path
          key={key}
          d={`M${x},${y - r * 1.3}L${x + r * 1.15},${y + r * 0.75}L${x - r * 1.15},${y + r * 0.75}Z`}
          fill={fill}
          stroke={fill}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      )
    if (shape === 3)
      return (
        <path
          key={key}
          d={`M${x},${y - r * 1.25}L${x + r * 1.25},${y}L${x},${y + r * 1.25}L${x - r * 1.25},${y}Z`}
          fill={fill}
          stroke={fill}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      )
    return <circle key={key} cx={x} cy={y} r={r} fill={fill} />
  }
  const R = points.length > 300 ? 3 : 4

  // ---- the pass region: from the cutoffs to the good edges
  const region = (() => {
    const xa = xCut == null ? (xBetter === "low" ? x1 : x0) : xCut
    const ya = yCut == null ? (yBetter === "high" ? y0 : y1) : yCut
    const xs = [sx(xBetter === "low" ? x0 : xa), sx(xBetter === "low" ? xa : x1)]
    const ys = [sy(yBetter === "high" ? y1 : ya), sy(yBetter === "high" ? ya : y0)]
    return { x: Math.min(...xs) - 8, y: Math.min(...ys) - 6, w: Math.abs(xs[1] - xs[0]) + 8, h: Math.abs(ys[1] - ys[0]) + 6 }
  })()

  // ---- names: best designs, at their first passing point
  const placed = React.useMemo(() => {
    if (!width) return []
    const want = typeof labels === "number" ? ranked.slice(0, labels) : labels.filter((id) => byId.has(id))
    // the region's own caption is taken
    const boxes: [number, number, number, number][] = [[region.x, region.y, region.x + 44, region.y + 26]]
    const out: { id: string; x: number; y: number; w: number }[] = []
    for (const id of want) {
      const is = byId.get(id)!
      const i = is.find((q) => pass[q]) ?? is[0]
      const gx = sx(points[i].x)
      const gy = sy(points[i].y)
      const w = id.length * 6.6 + 16
      const tries: [number, number][] = [
        [gx + 12 + w / 2, gy],
        [gx, gy - 18],
        [gx - 12 - w / 2, gy],
        [gx, gy + 18],
        [gx + 12 + w / 2, gy - 20],
        [gx + 12 + w / 2, gy + 20],
      ]
      const spot = tries.find(([x, y]) => {
        const b: [number, number, number, number] = [x - w / 2 - 2, y - 12, x + w / 2 + 2, y + 12]
        if (b[0] < 2 || b[2] > width - PAD.r || b[1] < PAD.t - 8 || b[3] > height - PAD.b) return false
        if (points.some((p) => Math.abs(sx(p.x) - x) < w / 2 + 2 && Math.abs(sy(p.y) - y) < 12)) return false
        return !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])
      })
      if (!spot) continue
      boxes.push([spot[0] - w / 2 - 2, spot[1] - 12, spot[0] + w / 2 + 2, spot[1] + 12])
      out.push({ id, x: spot[0], y: spot[1], w })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels, ranked, byId, pass, points, width, height, x0, x1, y0, y1, region.x, region.y])

  // ---- ticks
  const xTicks = log
    ? [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].filter((t) => t >= x0 * 0.999 && t <= x1 * 1.001)
    : (() => {
        const span = x1 - x0
        const st = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => span / s <= 8) ?? 100
        const out: number[] = []
        for (let v = Math.ceil(x0 / st) * st; v <= x1 + 1e-9; v += st) out.push(Math.round(v * 1000) / 1000)
        return out
      })()
  const yStep = niceStep(y1 - y0)
  const yTicks: number[] = []
  for (let k = Math.ceil(y0 / yStep - 1e-9); k * yStep <= y1 + 1e-9; k++) yTicks.push(Math.round(k * yStep * 1000) / 1000)

  const counts = gs.map((g) => {
    const is = points.map((p, i) => [p, i] as const).filter(([p]) => (p.group ?? "") === g.id)
    return { g, pass: is.filter(([, i]) => pass[i]).length, n: is.length }
  })
  const f = focusOf(selected ?? (focused ? cursor : null))
  const fmtX = (v: number) => (Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(1))
  const fmtY = (v: number) => (Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(1))
  const label = ariaLabel ?? `${ids.length} designs: ${counts.map((c) => `${c.pass} of ${c.n} pass${c.g.label ? ` ${c.g.label}` : ""}`).join(", ")}`
  const act = active != null ? byId.get(active) : undefined

  return (
    <div data-slot="design-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": Math.max(1, ranked.length),
              "aria-valuenow": Math.max(1, ranked.indexOf(cursor) + 1),
              "aria-valuetext": f
                ? `${f.id}: ${f.points.map((p) => `${p.group ? `${p.group} ` : ""}${fmtX(p.x)}, ${fmtY(p.y)}, ${p.pass ? "passes" : "fails"}`).join("; ")}`
                : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const id = at(ev)
                setSelected(id)
                if (id != null) setCursor(id)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <rect x={region.x} y={region.y} width={region.w} height={region.h} rx={14} fill="color-mix(in oklab, var(--green) 10%, var(--background))" />
            <text x={region.x + 12} y={region.y + 18} className="fill-muted-foreground text-[0.6875rem] font-[600]">
              Pass
            </text>
            {xCut != null && <line x1={sx(xCut)} x2={sx(xCut)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />}
            {yCut != null && <line x1={PAD.l} x2={PAD.l + iw} y1={sy(yCut)} y2={sy(yCut)} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />}
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={PAD.t + ih + 4} y2={PAD.t + ih + 8} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={PAD.t + ih + 22} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel}
            </text>
            <text x={PAD.l + iw} y={height - 2} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xLabel}
            </text>

            {/* fails pale and beneath, passes in color on top; a design in focus dims the rest */}
            <g opacity={act ? 0.45 : 1}>
              {points.map((p, i) => (pass[i] ? null : mark(groupOf(p), sx(p.x), sy(p.y), R, paleOf(i), i)))}
              {points.map((p, i) => (pass[i] ? mark(groupOf(p), sx(p.x), sy(p.y), R, colorOf(i), i) : null))}
            </g>
            {placed.map(({ id, x, y, w }) =>
              active === id ? null : (
                <g key={id}>
                  <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={10} fill="var(--surface-container-high)" />
                  <text x={x} y={y} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                    {id}
                  </text>
                </g>
              ),
            )}
            {act &&
              (() => {
                const pts = act.map((i) => [sx(points[i].x), sy(points[i].y), i] as const).sort((a, b) => a[0] - b[0])
                const top = pts.reduce((m, p) => (p[1] < m[1] ? p : m), pts[0])
                const text = `${active}  ${act.filter((i) => pass[i]).length} of ${act.length} pass`
                const w = text.length * 6.5 + 18
                let lx = top[0] + 14
                if (lx + w > width - 4) lx = top[0] - 14 - w
                const ly = Math.max(12, top[1] - 22)
                return (
                  <g>
                    {pts.length > 1 && (
                      <path
                        d={`M${pts.map((p) => `${p[0]},${p[1]}`).join("L")}`}
                        fill="none"
                        stroke="var(--foreground)"
                        strokeWidth={1.75}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {pts.map(([x, y, i]) => (
                      <g key={i}>
                        <circle cx={x} cy={y} r={R + 5.5} fill="var(--background)" />
                        <circle cx={x} cy={y} r={R + 5.5} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                        {mark(groupOf(points[i]), x, y, R + 0.5, pass[i] ? colorOf(i) : paleOf(i))}
                      </g>
                    ))}
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Checks">
          {counts.map(({ g, pass: p, n }, k) => (
            <span key={g.id} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden>
                {mark(k, 0, 0, 3.6, `var(--${g.color})`)}
              </svg>
              {g.label || "Designs"}
              <span className="tabular-nums text-muted-foreground">
                {p} of {n} pass
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { DesignPlot, type DesignPlotProps }
