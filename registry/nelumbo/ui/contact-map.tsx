"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Contact Map
 *
 * A Hi-C (or Micro-C) contact matrix of a region, in the chart family's
 * language:
 *
 * - Each bin pair a cell on a ramp from the surface up one hue, on a log
 *   scale by default (contacts fall off steeply with distance), drawn on a
 *   canvas so a few hundred bins stay light.
 * - `layout="square"` shows the symmetric matrix; `"triangle"` turns it 45°
 *   and keeps the half above the diagonal, as it sits under genome tracks,
 *   to a `depth` from the diagonal.
 * - `domains` (TADs) outlined along the diagonal as rounded shapes; `loops`
 *   ringed where two anchors meet.
 * - Positions in Mb along the axis. Pointing at a cell names both bins and
 *   its contacts; `selectable` walks the cells with the arrows and
 *   `onActiveChange` gets them.
 *
 *   <ContactMap start={127e6} binSize={10000} matrix={counts} domains={tads} />
 *
 * Helpers: `observedOverExpected` (divides each diagonal by its mean, to
 * show what is more frequent than distance alone explains).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ContactDomain = { start: number; end: number; label?: string }
export type ContactLoop = { a: number; b: number; label?: string }
export type ContactFocus = { i: number; j: number; a: [number, number]; b: [number, number]; value: number } | null

/** Each diagonal divided by its own mean: 1 where contact is what distance predicts. */
export function observedOverExpected(matrix: number[][]) {
  const n = matrix.length
  const out = matrix.map((r) => r.slice())
  for (let d = 0; d < n; d++) {
    let s = 0
    for (let i = 0; i + d < n; i++) s += matrix[i][i + d]
    const m = s / (n - d) || 1
    for (let i = 0; i + d < n; i++) out[i][i + d] = out[i + d][i] = matrix[i][i + d] / m
  }
  return out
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
    const ctx = document.createElement("canvas").getContext("2d")!
    const run = () =>
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.fillStyle = "#000"
          ctx.fillStyle = getComputedStyle(probe).color
          return ctx.fillStyle
        })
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

type ContactMapProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** n × n, symmetric. */
  matrix: number[][]
  /** Position of the first bin's start, and the bin size, in bp. */
  start: number
  binSize: number
  chr?: string
  layout?: "square" | "triangle"
  /** Triangle only: how far from the diagonal to draw, in bins. Default a third of n. */
  depth?: number
  /** "log" (default) or "linear" colour scale; "ratio" for observed/expected, diverging around 1. */
  scale?: "log" | "linear" | "ratio"
  /** The value at the top of the ramp; default the 98th percentile off the diagonal. */
  max?: number
  color?: Color
  domains?: ContactDomain[]
  loops?: ContactLoop[]
  /** What a cell counts, for the pill. Default "contacts". */
  unit?: string
  /** The map's size at most, in px. Default 520. */
  size?: number
  selectable?: boolean
  onActiveChange?: (focus: ContactFocus) => void
}

function ContactMap({
  matrix,
  start,
  binSize,
  chr,
  layout = "square",
  depth,
  scale = "log",
  max,
  color = "red",
  domains = [],
  loops = [],
  unit = "contacts",
  size = 520,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ContactMapProps) {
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

  const n = matrix.length
  const tri = layout === "triangle"
  const dep = Math.max(2, Math.min(n, depth ?? Math.ceil(n / 3)))
  const AX = 26
  const S = Math.max(120, Math.min(tri ? width : size, width) - (tri ? 0 : AX + 8))
  const cell = S / n
  // the map's own box: square n×n cells; triangle n cells wide, `dep` cells high (each half a cell)
  const mapH = tri ? (dep * cell) / 2 : S
  const ox = tri ? 0 : Math.max(0, (width - S - AX) / 2) + AX
  const oy = tri ? AX : AX
  const total = oy + mapH + (tri ? 6 : 8)

  // the ramp runs from a low percentile to a high one off the diagonal, so neither the diagonal's peak nor empty cells set it
  const [vmin, vmax] = React.useMemo(() => {
    const vals: number[] = []
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (matrix[i][j] > 0) vals.push(matrix[i][j])
    vals.sort((p, q) => p - q)
    const hi = max ?? (vals[Math.floor(vals.length * 0.98)] || 1)
    const lo = Math.max(1e-9, Math.min(hi / 2, vals[Math.floor(vals.length * 0.05)] || 1e-9))
    return [lo, hi]
  }, [matrix, max, n])
  const norm = (v: number) => {
    if (scale === "ratio") return Math.max(0, Math.min(1, 0.5 + Math.log2(Math.max(1e-9, v)) / (2 * Math.log2(Math.max(1.01, vmax)))))
    if (scale === "log") return v <= 0 ? 0 : Math.max(0, Math.min(1, Math.log(v / vmin) / Math.log(vmax / vmin)))
    return Math.max(0, Math.min(1, v / vmax))
  }

  const ramp = scale === "ratio" ? ["var(--blue)", "color-mix(in oklab, var(--blue) 50%, var(--blue-container))", "var(--surface-container)", `color-mix(in oklab, var(--${color}) 50%, var(--${color}-container))`, `var(--${color})`] : ["var(--surface-container)", `color-mix(in oklab, var(--${color}) 50%, var(--${color}-container))`, `var(--${color})`]
  const colors = useResolved(wrap, ramp)
  const lut = React.useMemo(() => {
    if (colors.length < ramp.length) return null
    // resolve rgb() strings to numbers and interpolate 64 steps
    const parse = (c: string) => {
      const ctx = document.createElement("canvas").getContext("2d")!
      ctx.fillStyle = c
      ctx.fillRect(0, 0, 1, 1)
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
    }
    const stops = colors.map(parse)
    return Array.from({ length: 65 }, (_, k) => {
      const t = (k / 64) * (stops.length - 1)
      const i = Math.min(stops.length - 2, Math.floor(t))
      const u = t - i
      const c = stops[i].map((v, q) => Math.round(v + (stops[i + 1][q] - v) * u))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors])

  React.useEffect(() => {
    const cv = canvas.current
    if (!cv || !width || !lut) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(width * dpr)
    cv.height = Math.round(total * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, total)
    if (tri) {
      // clip to the band kept: the diagonal's edges and a flat top at the depth
      const base = oy + mapH
      const yt = base - ((dep - 1) / 2) * cell
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(0, base)
      ctx.lineTo(base - yt, yt)
      ctx.lineTo(n * cell - (base - yt), yt)
      ctx.lineTo(n * cell, base)
      ctx.closePath()
      ctx.clip()
      // rotate 45°: cell (i, j), j ≥ i, centred at ((i + j + 1) / 2, (j - i) / 2) cells
      for (let i = 0; i < n; i++)
        for (let j = i; j < Math.min(n, i + dep); j++) {
          const cx = ((i + j + 1) / 2) * cell
          const cy = oy + mapH - ((j - i) / 2) * cell
          const h = cell / 2 + 0.35
          ctx.fillStyle = lut[Math.round(norm(matrix[i][j]) * 64)]
          ctx.beginPath()
          ctx.moveTo(cx, cy - h)
          ctx.lineTo(cx + h, cy)
          ctx.lineTo(cx, cy + h)
          ctx.lineTo(cx - h, cy)
          ctx.fill()
        }
      ctx.restore()
    } else {
      // rounded outer corners: clip to a rounded square
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(ox, oy, S, S, 12)
      ctx.clip()
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          ctx.fillStyle = lut[Math.round(norm(matrix[i][j]) * 64)]
          ctx.fillRect(ox + j * cell, oy + i * cell, cell + 0.5, cell + 0.5)
        }
      ctx.restore()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matrix, lut, width, total, tri, dep, cell, ox, oy, S, n, vmax, scale])

  const binOf = (pos: number) => (pos - start) / binSize
  const posOf = (b: number) => start + b * binSize

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([Math.floor(n / 3), Math.floor(n / 2)])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (c: [number, number] | null): ContactFocus => {
    if (!c) return null
    const [i, j] = c[0] <= c[1] ? c : [c[1], c[0]]
    return { i, j, a: [posOf(i), posOf(i + 1)], b: [posOf(j), posOf(j + 1)], value: matrix[i]?.[j] ?? 0 }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], matrix])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const r = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - r.left
    const py = ev.clientY - r.top
    if (tri) {
      // undo the turn: the cell centred nearest the pointer
      const u = px / cell - 0.5
      const w = (oy + mapH - py) / cell
      const i = Math.round(u - w)
      const j = Math.round(u + w)
      if (w < -0.3 || i < 0 || j >= n || j < i || j - i >= dep) return null
      return [i, j]
    }
    const j = Math.floor((px - ox) / cell)
    const i = Math.floor((py - oy) / cell)
    return i >= 0 && j >= 0 && i < n && j < n ? [i, j] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(tri ? i : 0, j - 1)
    else if (ev.key === "ArrowDown") i = Math.min(tri ? j : n - 1, i + 1)
    else if (ev.key === "ArrowUp") i = Math.max(0, i - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([i, j])
    setSelected([i, j])
  }

  // geometry of a bin pair's cell centre, for overlays
  const centre = (i: number, j: number): [number, number] => {
    if (tri) {
      const [p, q] = i <= j ? [i, j] : [j, i]
      return [((p + q + 1) / 2) * cell, oy + mapH - ((q - p) / 2) * cell]
    }
    return [ox + (j + 0.5) * cell, oy + (i + 0.5) * cell]
  }

  const span = n * binSize
  const tickStep = [1e4, 2e4, 25e3, 5e4, 1e5, 2e5, 25e4, 5e5, 1e6, 2e6, 5e6].find((s) => (span / s) * 64 < S) ?? 1e7
  const end = start + span
  const ticks = Array.from({ length: Math.floor(end / tickStep) - Math.ceil(start / tickStep) + 1 }, (_, i) => (Math.ceil(start / tickStep) + i) * tickStep)
  const dec = tickStep >= 1e6 ? 0 : tickStep % 1e5 === 0 ? 1 : tickStep % 1e4 === 0 ? 2 : 3
  const fmtMb = (p: number) => (p / 1e6).toFixed(dec)
  const fmtV = (v: number) => (scale === "ratio" ? `${v.toFixed(2)}× expected` : `${v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1)} ${unit}`)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const chrName = chr ? `chr${chr.replace(/^chr/i, "")}:` : ""
  const label = ariaLabel ?? `Contact map of ${chrName}${fmtMb(start)}–${fmtMb(end)} Mb in ${n} bins of ${binSize / 1000} kb${domains.length ? `, ${domains.length} domains` : ""}${loops.length ? `, ${loops.length} loops` : ""}`

  return (
    <div data-slot="contact-map" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": n * n - 1,
              "aria-valuenow": f ? f.i * n + f.j : 0,
              "aria-valuetext": f ? `${fmtMb(f.a[0])} and ${fmtMb(f.b[0])} Mb, ${fmtV(f.value)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const c = at(ev)
                setSelected(c)
                if (c) setCursor(c)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        <canvas ref={canvas} className="pointer-events-none absolute inset-0" style={{ width, height: total }} aria-hidden />
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {ticks.map((t) => {
              const b = binOf(t)
              return (
                <g key={t}>
                  <text x={(tri ? 0 : ox) + b * cell} y={12} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                    {fmtMb(t)}
                  </text>
                  {!tri && (
                    <text x={ox - 8} y={oy + b * cell} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                      {fmtMb(t)}
                    </text>
                  )}
                </g>
              )
            })}

            {/* domains along the diagonal */}
            {domains.map((d, k) => {
              const s = Math.max(0, binOf(d.start))
              const e = Math.min(n, binOf(d.end))
              if (e <= s) return null
              if (tri) {
                const x0 = s * cell
                const x1 = e * cell
                const h = Math.min(mapH, ((e - s) / 2) * cell)
                const apexX = (x0 + x1) / 2
                return (
                  <g key={k}>
                    <path d={`M${x0},${oy + mapH}L${apexX},${oy + mapH - h}L${x1},${oy + mapH}`} fill="none" stroke="var(--foreground)" strokeOpacity={0.8} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {d.label && h > 24 && (
                      <text x={apexX} y={oy + mapH - h - 6} textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                        {d.label}
                      </text>
                    )}
                  </g>
                )
              }
              return <rect key={k} x={ox + s * cell} y={oy + s * cell} width={(e - s) * cell} height={(e - s) * cell} rx={Math.min(8, ((e - s) * cell) / 4)} fill="none" stroke="var(--foreground)" strokeOpacity={0.8} strokeWidth={2} />
            })}
            {loops.map((l, k) => {
              const i = Math.floor(binOf(l.a))
              const j = Math.floor(binOf(l.b))
              const [cx, cy] = centre(Math.min(i, j), Math.max(i, j))
              const r = Math.max(5, cell * 1.6)
              return (
                <g key={k}>
                  <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                  {!tri && <circle cx={centre(Math.max(i, j), Math.min(i, j))[0]} cy={centre(Math.max(i, j), Math.min(i, j))[1]} r={r} fill="none" stroke="var(--foreground)" strokeWidth={2} />}
                </g>
              )
            })}

            {active &&
              (() => {
                const [i, j] = active
                const [cx, cy] = centre(i, j)
                const fo = focusOf(active)!
                const text = `${fmtMb(fo.a[0])} × ${fmtMb(fo.b[0])} Mb, ${fmtV(fo.value)}`
                const w = text.length * 6.6 + 18
                let lx = cx + cell + 10
                if (lx + w > width - 4) lx = cx - cell - 10 - w
                lx = Math.max(0, lx)
                return (
                  <g>
                    {tri ? (
                      <path d={`M${cx},${cy - cell / 2 - 2}L${cx + cell / 2 + 2},${cy}L${cx},${cy + cell / 2 + 2}L${cx - cell / 2 - 2},${cy}Z`} fill="none" stroke="var(--foreground)" strokeWidth={2} strokeLinejoin="round" />
                    ) : (
                      <rect x={cx - cell / 2 - 2} y={cy - cell / 2 - 2} width={cell + 4} height={cell + 4} rx={3} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    )}
                    <rect x={lx} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[0.75rem] text-muted-foreground" aria-hidden>
        <div className="grid w-44 gap-1">
          <div className="h-2.5 rounded-full" style={{ background: `linear-gradient(in oklab to right, ${ramp.join(", ")})` }} />
          <div className="flex justify-between tabular-nums">
            <span>{scale === "ratio" ? `${(1 / vmax).toFixed(2)}×` : scale === "log" ? (vmin >= 10 ? Math.round(vmin).toLocaleString("en-US") : vmin.toPrecision(2)) : "0"}</span>
            {scale === "ratio" && <span>1×</span>}
            <span>{scale === "ratio" ? `${vmax.toFixed(1)}×` : `${vmax >= 100 ? Math.round(vmax).toLocaleString("en-US") : vmax.toFixed(1)}${scale === "log" ? ", log" : ""}`}</span>
          </div>
        </div>
        <span className="text-foreground">{scale === "ratio" ? "Observed / expected" : `${unit[0].toUpperCase()}${unit.slice(1)}, ${binSize >= 1000 ? `${binSize / 1000} kb` : `${binSize} bp`} bins`}</span>
      </div>
    </div>
  )
}

export { ContactMap, type ContactMapProps }
