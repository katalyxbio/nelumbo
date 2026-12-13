"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Spatial Plot
 *
 * Spots (or cells) where they sit in a tissue section, in the chart
 * family's language:
 *
 * - Each spot a round dot at its place, coloured by its group (domains,
 *   clusters) from the family's hues, or by a value (a gene's expression)
 *   on a ramp from pale to full colour.
 * - An optional tissue image beneath, faded so the spots stay legible.
 * - Groups listed as tonal pills; a scale bar in the coordinates' unit.
 * - Pointing at a spot names it and lights its group, the rest turning
 *   pale; pointing at a group's pill does the same for the group. With
 *   `selectable`, the arrows walk the groups and `onActiveChange` gets the
 *   spot or group in focus.
 *
 *   <SpatialPlot spots={spots} scaleBar={{ length: 500, label: "500 µm" }} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "green", "amber", "purple", "red", "cyan", "orange", "pink"]

export type SpatialSpot = { x: number; y: number; group?: string; value?: number; id?: string }
export type SpatialFocus = { group: string | null; spot: SpatialSpot | null } | null

type SpatialPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  spots: SpatialSpot[]
  /** Colour by each spot's value instead of its group. */
  by?: "group" | "value"
  /** The value's name, for the legend. */
  valueLabel?: string
  color?: Color
  /** Colours for named groups; the family's hues in turn otherwise. */
  groupColors?: Record<string, Color>
  /** A tissue image and the coordinates of its corners: [x0, y0, x1, y1]. */
  image?: { src: string; bounds: [number, number, number, number]; opacity?: number }
  /** The spot's diameter in coordinate units; from the spacing between spots by default. */
  spotSize?: number
  scaleBar?: { length: number; label: string }
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: SpatialFocus) => void
}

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
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    ctx.canvas.width = ctx.canvas.height = 1
    const run = () => {
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          const d = ctx.getImageData(0, 0, 1, 1).data
          return `rgb(${d[0]},${d[1]},${d[2]})`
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

const rgb = (c: string) => (c.match(/\d+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number)

function SpatialPlot({
  spots,
  by,
  valueLabel = "Value",
  color = "red",
  groupColors,
  image,
  spotSize,
  scaleBar,
  height = 440,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SpatialPlotProps) {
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

  const mode = by ?? (spots.some((s) => s.group != null) ? "group" : "value")
  const groups = React.useMemo(() => {
    const seen: string[] = []
    for (const s of spots) if (s.group != null && !seen.includes(s.group)) seen.push(s.group)
    return seen.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  }, [spots])
  const hueOf = (g: string) => groupColors?.[g] ?? HUES[groups.indexOf(g) % HUES.length]

  // ---- extent and spacing
  const ext = React.useMemo(() => {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const s of spots) {
      if (s.x < x0) x0 = s.x
      if (s.x > x1) x1 = s.x
      if (s.y < y0) y0 = s.y
      if (s.y > y1) y1 = s.y
    }
    if (image) {
      x0 = Math.min(x0, image.bounds[0])
      y0 = Math.min(y0, image.bounds[1])
      x1 = Math.max(x1, image.bounds[2])
      y1 = Math.max(y1, image.bounds[3])
    }
    return { x0, x1, y0, y1 }
  }, [spots, image])
  const spacing = React.useMemo(() => {
    if (spotSize) return spotSize / 0.8
    // the median distance to the nearest of a sample of spots
    const k = Math.min(200, spots.length)
    const ds: number[] = []
    for (let a = 0; a < k; a++) {
      const s = spots[Math.floor((a * spots.length) / k)]
      let best = Infinity
      for (const t of spots) {
        if (t === s) continue
        const d = Math.hypot(t.x - s.x, t.y - s.y)
        if (d > 0 && d < best) best = d
      }
      ds.push(best)
    }
    ds.sort((a, b) => a - b)
    return ds[Math.floor(ds.length / 2)] || 1
  }, [spots, spotSize])

  const PAD = { l: 4, r: 4, t: 4, b: 30 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const k = Math.min(iw / (ext.x1 - ext.x0 + spacing), ih / (ext.y1 - ext.y0 + spacing))
  const ox = PAD.l + (iw - (ext.x1 - ext.x0) * k) / 2
  const oy = PAD.t + (ih - (ext.y1 - ext.y0) * k) / 2
  const X = (v: number) => ox + (v - ext.x0) * k
  const Y = (v: number) => oy + (v - ext.y0) * k
  const r = Math.max(1.2, ((spotSize ?? spacing * 0.8) * k) / 2)

  const [vmin, vmax] = React.useMemo(() => {
    const vs = spots.map((s) => s.value).filter((v): v is number => v != null)
    return vs.length ? [Math.min(...vs), Math.max(...vs)] : [0, 1]
  }, [spots])

  // ---- focus
  const [hoverSpot, setHoverSpot] = React.useState<number | null>(null)
  const [hoverGroup, setHoverGroup] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<string | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const spotGroup = hoverSpot != null ? (spots[hoverSpot]?.group ?? null) : null
  const activeGroup = mode === "group" ? (hoverGroup ?? spotGroup ?? (focused && selectable ? (groups[cursor] ?? null) : selected)) : null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    const spot = hoverSpot != null ? spots[hoverSpot] : null
    cb.current?.(spot || activeGroup ? { group: activeGroup ?? spot?.group ?? null, spot: spot ?? null } : null)
  }, [hoverSpot, activeGroup, spots])

  const specs = React.useMemo(
    () => [
      ...groups.map((g) => `var(--${hueOf(g)})`),
      `color-mix(in oklab, var(--${color}) 12%, var(--surface-container-high))`,
      `color-mix(in oklab, var(--${color}) 55%, var(--${color}-container))`,
      `var(--${color})`,
      "var(--surface-container-high)",
      "var(--foreground)",
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups.join("|"), color, groupColors]
  )
  const resolved = useResolved(wrap, specs)

  // ---- draw
  React.useEffect(() => {
    const c = canvas.current
    if (!c || !width || resolved.length < specs.length) return
    const dpr = window.devicePixelRatio || 1
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
    const ctx = c.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const G = groups.length
    const [lo, mid, hi] = [rgb(resolved[G]), rgb(resolved[G + 1]), rgb(resolved[G + 2])]
    const pale = resolved[G + 3]
    const ramp = (t: number) => {
      const [a, b, u] = t < 0.5 ? [lo, mid, t / 0.5] : [mid, hi, (t - 0.5) / 0.5]
      return `rgb(${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)})`
    }
    const order = spots.map((_, i) => i)
    if (mode === "value") order.sort((a, b) => (spots[a].value ?? 0) - (spots[b].value ?? 0))
    for (const i of order) {
      const s = spots[i]
      let fill: string
      if (mode === "group") {
        const gi = s.group != null ? groups.indexOf(s.group) : -1
        fill = gi < 0 || (activeGroup != null && s.group !== activeGroup) ? pale : resolved[gi]
      } else fill = s.value == null ? pale : ramp((s.value - vmin) / (vmax - vmin || 1))
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(X(s.x), Y(s.y), r, 0, Math.PI * 2)
      ctx.fill()
    }
    if (hoverSpot != null && spots[hoverSpot]) {
      const s = spots[hoverSpot]
      ctx.strokeStyle = resolved[G + 4]
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(X(s.x), Y(s.y), r + 2.5, 0, Math.PI * 2)
      ctx.stroke()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots, width, height, resolved.join("|"), activeGroup, hoverSpot, mode, r, k, ox, oy])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: number | null = null
    let d = (r + 2) ** 2
    spots.forEach((s, i) => {
      const e = (X(s.x) - mx) ** 2 + (Y(s.y) - my) ** 2
      if (e <= d) {
        d = e
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!groups.length) return
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(groups.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(groups[j])
  }

  const counts = React.useMemo(() => {
    const m = new Map<string, number>()
    for (const s of spots) if (s.group != null) m.set(s.group, (m.get(s.group) ?? 0) + 1)
    return m
  }, [spots])
  const label =
    ariaLabel ??
    `Spatial plot of ${spots.length.toLocaleString("en-US")} spots${mode === "group" ? ` in ${groups.length} groups: ${groups.map((g) => `${g} ${counts.get(g)}`).join(", ")}` : `, coloured by ${valueLabel} from ${vmin.toFixed(1)} to ${vmax.toFixed(1)}`}`

  const hs = hoverSpot != null ? spots[hoverSpot] : null
  const pillText = hs ? [hs.id, mode === "group" ? hs.group : null, hs.value != null ? `${valueLabel} ${hs.value.toFixed(2)}` : null].filter(Boolean).join(", ") : ""

  // scale bar at the bottom left of the spots
  const bar = scaleBar ? { x: X(ext.x0), w: scaleBar.length * k } : null

  return (
    <div data-slot="spatial-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height }}
        onPointerMove={(ev) => setHoverSpot(at(ev))}
        onPointerLeave={() => setHoverSpot(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, groups.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": activeGroup ? `${activeGroup}: ${counts.get(activeGroup) ?? 0} spots` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                const g = i != null ? (spots[i].group ?? null) : null
                setSelected(g)
                if (g) setCursor(groups.indexOf(g))
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <>
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.src}
                alt=""
                aria-hidden
                className="pointer-events-none absolute rounded-xl object-fill"
                style={{ left: X(image.bounds[0]), top: Y(image.bounds[1]), width: (image.bounds[2] - image.bounds[0]) * k, height: (image.bounds[3] - image.bounds[1]) * k, opacity: image.opacity ?? 0.45 }}
              />
            )}
            <canvas ref={canvas} className="absolute inset-0" style={{ width, height }} />
            <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
              {bar && scaleBar && (
                <g>
                  <rect x={bar.x} y={height - 18} width={bar.w} height={4} rx={2} fill="var(--foreground)" />
                  <text x={bar.x + bar.w + 8} y={height - 16} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {scaleBar.label}
                  </text>
                </g>
              )}
              {hs &&
                (() => {
                  const cx = X(hs.x)
                  const cy = Y(hs.y)
                  const w = pillText.length * 6.5 + 18
                  const x0 = Math.max(0, Math.min(width - w, cx - w / 2))
                  const y0 = cy - r - 32 < 0 ? cy + r + 8 : cy - r - 32
                  return (
                    <g>
                      <rect x={x0} y={y0} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                      <text x={x0 + w / 2} y={y0 + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                        {pillText}
                      </text>
                    </g>
                  )
                })()}
            </svg>
          </>
        )}
      </div>

      {/* the legend */}
      {mode === "group" ? (
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => {
            const lit = activeGroup === g
            const dim = activeGroup != null && !lit
            return (
              <span
                key={g}
                onPointerEnter={() => setHoverGroup(g)}
                onPointerLeave={() => setHoverGroup(null)}
                className={cn("inline-flex cursor-default items-center gap-1.5 rounded-full py-1 pl-2 pr-2.5 text-xs font-[560] tabular-nums transition-opacity", dim && "opacity-45")}
                style={{ background: `color-mix(in oklab, var(--${hueOf(g)}) ${lit ? 30 : 16}%, transparent)` }}
              >
                <span className="size-2.5 rounded-full" style={{ background: `var(--${hueOf(g)})` }} />
                {g}
                <span className="text-muted-foreground">{counts.get(g)}</span>
              </span>
            )
          })}
        </div>
      ) : (
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground tabular-nums">
          <span>{vmin.toFixed(1)}</span>
          <span
            className="h-2 w-40 rounded-full"
            style={{
              background: `linear-gradient(to right, color-mix(in oklab, var(--${color}) 12%, var(--surface-container-high)), color-mix(in oklab, var(--${color}) 55%, var(--${color}-container)), var(--${color}))`,
            }}
          />
          <span>{vmax.toFixed(1)}</span>
          <span className="font-[520] text-foreground">{valueLabel}</span>
        </div>
      )}
    </div>
  )
}

export { SpatialPlot, type SpatialPlotProps }
