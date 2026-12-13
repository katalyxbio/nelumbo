"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo PCoA Plot
 *
 * An ordination of samples (PCoA, NMDS, PCA): one dot per sample placed by
 * its first two coordinates, the samples of a group held in a soft rounded
 * blob in the group's hue, with its name on the blob's centre.
 *
 * - `x` and `y` choose which axes (0, 1, 2…) are drawn; the captions carry the
 *   share of the variation each explains.
 * - A chip can state the group test, e.g. a PERMANOVA (`test`).
 * - Pointing at a dot names the sample; at a blob or a legend chip, the
 *   group: its other groups pale. `selectable` walks the samples with the
 *   arrows and `onActiveChange` gets them.
 *
 *   <PcoaPlot coords={coords} groups={types} ids={samples} explained={[0.14, 0.13]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type PcoaFocus = { id: string; group: string; x: number; y: number; axes: [number, number] } | null

const HUES: Color[] = ["amber", "pink", "purple", "orange", "cyan", "blue", "green", "red"]

type P = [number, number]
/** Convex hull of points (Andrew's monotone chain), counter-clockwise. */
function hull(pts: P[]): P[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: P[] = []
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  const up: P[] = []
  for (const q of [...p].reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)]
}

type PcoaPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** One row of coordinates per sample. */
  coords: number[][]
  groups: string[]
  ids?: string[]
  /** The share of the variation each axis explains, 0 to 1. */
  explained?: number[]
  /** Which axes to draw. Default 0 and 1. */
  x?: number
  y?: number
  /** A name for the axes, e.g. "PC" or "NMDS". */
  axisName?: string
  order?: string[]
  colors?: Record<string, Color>
  /** A test across the groups for a chip, e.g. `{ name: "PERMANOVA", stat: "F = 4.78", p: 0.001 }`. */
  test?: { name: string; stat?: string; p?: number }
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: PcoaFocus) => void
}

const PAD = { l: 14, r: 14, t: 18, b: 30 }

function PcoaPlot({
  coords,
  groups,
  ids,
  explained,
  x = 0,
  y = 1,
  axisName = "PC",
  order,
  colors,
  test,
  height = 400,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: PcoaPlotProps) {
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

  const names = React.useMemo(() => order ?? [...new Set(groups)], [order, groups])
  const colorOf = (g: string) => `var(--${colors?.[g] ?? HUES[Math.max(0, names.indexOf(g)) % HUES.length]})`
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const ext = React.useMemo(() => {
    const xs = coords.map((c) => c[x])
    const ys = coords.map((c) => c[y])
    const px = (Math.max(...xs) - Math.min(...xs)) * 0.12 || 1
    const py = (Math.max(...ys) - Math.min(...ys)) * 0.12 || 1
    return { x0: Math.min(...xs) - px, x1: Math.max(...xs) + px, y0: Math.min(...ys) - py, y1: Math.max(...ys) + py }
  }, [coords, x, y])
  const sx = (v: number) => PAD.l + ((v - ext.x0) / (ext.x1 - ext.x0)) * iw
  const sy = (v: number) => PAD.t + ih - ((v - ext.y0) / (ext.y1 - ext.y0)) * ih
  const pts = React.useMemo(() => coords.map((c) => [sx(c[x]), sy(c[y])] as P), [coords, x, y, width, height]) // eslint-disable-line react-hooks/exhaustive-deps

  const [hoverG, setHoverG] = React.useState<string | null>(null)
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const activeG = hoverG ?? (active != null ? groups[active] : null)
  const focusOf = (i: number | null): PcoaFocus =>
    i == null || !coords[i] ? null : { id: ids?.[i] ?? `Sample ${i + 1}`, group: groups[i], x: coords[i][x], y: coords[i][y], axes: [x, y] }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, x, y])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: number | null = null
    let bd = 16 * 16
    pts.forEach(([px, py], i) => {
      const d = (px - mx) ** 2 + (py - my) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const n = coords.length
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(n - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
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

  const cap = (a: number) => `${axisName}${a + 1}${explained?.[a] != null ? ` (${(explained[a] * 100).toFixed(1)}%)` : ""}`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `${names.length} groups of samples on ${cap(x)} and ${cap(y)}`
  const fmtP = (p: number) => (p < 0.001 ? "< 0.001" : p.toFixed(3))
  const zx = ext.x0 < 0 && ext.x1 > 0 ? sx(0) : null
  const zy = ext.y0 < 0 && ext.y1 > 0 ? sy(0) : null

  return (
    <div data-slot="pcoa-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": coords.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${f.id}, ${f.group}` : aria,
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
            {zx != null && <line x1={zx} x2={zx} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline-variant)" strokeDasharray="2 5" strokeLinecap="round" />}
            {zy != null && <line x1={PAD.l} x2={PAD.l + iw} y1={zy} y2={zy} stroke="var(--outline-variant)" strokeDasharray="2 5" strokeLinecap="round" />}
            {names.map((g) => {
              const idx = groups.map((q, i) => (q === g ? i : -1)).filter((i) => i >= 0)
              if (!idx.length) return null
              const h = hull(idx.map((i) => pts[i]))
              const on = activeG == null || activeG === g
              const c = `color-mix(in oklab, ${colorOf(g)} ${on ? 16 : 7}%, var(--background))`
              const d = h.length === 1 ? `M${h[0][0]} ${h[0][1]}h0.01` : `M${h.map((p) => p.join(" ")).join("L")}${h.length > 2 ? "Z" : ""}`
              return <path key={g} d={d} fill={c} stroke={c} strokeWidth={30} strokeLinejoin="round" strokeLinecap="round" />
            })}
            {coords.map((_, i) => {
              const g = groups[i]
              const on = activeG == null || activeG === g
              return (
                <circle
                  key={i}
                  cx={pts[i][0]}
                  cy={pts[i][1]}
                  r={active === i ? 6.5 : 5}
                  fill={colorOf(g)}
                  opacity={on ? 1 : 0.35}
                  stroke={active === i ? "var(--background)" : "none"}
                  strokeWidth={2}
                />
              )
            })}
            {(() => {
              const placed: { x: number; y: number; w: number }[] = []
              return names.map((g) => {
                if (activeG != null && activeG !== g) return null
                if (activeG == null && width < 520) return null
                const idx = groups.map((q, i) => (q === g ? i : -1)).filter((i) => i >= 0)
                if (!idx.length) return null
                const mx = idx.reduce((s, i) => s + pts[i][0], 0) / idx.length
                const w = g.length * 6.6 + 18
                let ly = Math.max(14, Math.min(...idx.map((i) => pts[i][1])) - 26)
                // step up (then down) until clear of the labels already placed
                for (let n = 0; n < 12 && placed.some((p) => Math.abs(p.x - mx) < (p.w + w) / 2 + 4 && Math.abs(p.y - ly) < 24); n++) ly += n % 2 ? -(n + 1) * 12 : (n + 1) * 12
                placed.push({ x: mx, y: ly, w })
                return (
                  <g key={g}>
                    <rect x={mx - w / 2} y={ly - 10} width={w} height={20} rx={10} fill={activeG === g ? "var(--inverse-surface)" : "var(--surface-container-high)"} />
                    <text
                      x={mx}
                      y={ly}
                      dy="0.35em"
                      textAnchor="middle"
                      className={cn("text-[0.6875rem] font-[620]", activeG === g ? "fill-inverse-foreground" : "fill-foreground")}
                    >
                      {g}
                    </text>
                  </g>
                )
              })
            })()}
            {active != null &&
              (() => {
                const [px, py] = pts[active]
                const text = ids?.[active] ?? `Sample ${active + 1}`
                const w = text.length * 6.8 + 20
                let lx = px + 14
                if (lx + w > width - 4) lx = px - 14 - w
                return (
                  <g>
                    <circle cx={px} cy={py} r={10} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={py - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={py} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620]">
                      {text}
                    </text>
                  </g>
                )
              })()}
            <text x={PAD.l + iw} y={height - 8} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {cap(x)}
            </text>
            <text x={PAD.l} y={height - 8} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {`↑ ${cap(y)}`}
            </text>
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Groups">
          {test && (
            <span
              role="listitem"
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground tabular-nums"
            >
              {test.name}
              {test.stat && <span>{test.stat}</span>}
              {test.p != null && <span>p {fmtP(test.p)}</span>}
            </span>
          )}
          {names.map((g) => (
            <span
              key={g}
              role="listitem"
              onPointerEnter={() => setHoverG(g)}
              onPointerLeave={() => setHoverG(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                activeG === g ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(g) }} />
              {g}
              <span className="tabular-nums text-muted-foreground">{groups.filter((q) => q === g).length}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { PcoaPlot, type PcoaPlotProps }
