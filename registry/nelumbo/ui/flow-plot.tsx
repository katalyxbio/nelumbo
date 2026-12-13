"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Flow Plot
 *
 * A two-channel cytometry plot in the chart family's language:
 *
 * - Every event a small dot coloured by how crowded its neighbourhood is,
 *   pale where events are sparse and in full colour where they pile up, so
 *   populations read as shapes (a pseudocolour plot, in one hue).
 * - Fluorescence channels on an arcsinh scale (linear near zero, log beyond,
 *   so negative events are kept), scatter channels linear.
 * - Gates as softly rounded outlines, each named in a pill with the share of
 *   the events inside it; a quadrant gate as dashed lines with a share in
 *   each corner.
 * - Pointing at a gate lights its events and dims the rest; `selectable`
 *   walks the gates with the arrows and `onActiveChange` gets the one in
 *   focus.
 *
 *   <FlowPlot x={cd4} y={cd8} xLabel="CD4" yLabel="CD8" scale="asinh"
 *     gates={[{ kind: "quadrant", x: 300, y: 300, names: ["CD8", "DP", "CD4", "DN"] }]} />
 *
 * Helpers: `asinhScale` and `gateEvents` (which events fall in a gate, and
 * the share).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type FlowGate =
  | { kind: "rect"; name: string; x: [number, number]; y: [number, number]; color?: Color }
  | { kind: "polygon"; name: string; points: [number, number][]; color?: Color }
  /** Names run top-left, top-right, bottom-right, bottom-left. */
  | { kind: "quadrant"; x: number; y: number; names: [string, string, string, string]; color?: Color }

export type FlowFocus = { gate: string; count: number; share: number } | null

type Scale = "linear" | "asinh"

/** The arcsinh transform cytometry uses: linear within about a cofactor of zero, logarithmic beyond. */
export function asinhScale(cofactor = 150) {
  return { forward: (v: number) => Math.asinh(v / cofactor), inverse: (t: number) => Math.sinh(t) * cofactor }
}

const T = (scale: Scale, cofactor: number) => (scale === "asinh" ? asinhScale(cofactor).forward : (v: number) => v)

function inPolygon(px: number, py: number, pts: [number, number][]) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]
    const [xj, yj] = pts[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

type Region = { name: string; color?: Color; test: (tx: number, ty: number) => boolean }

function regions(gate: FlowGate, tx: (v: number) => number, ty: (v: number) => number): Region[] {
  if (gate.kind === "rect") {
    const [x0, x1] = gate.x.map(tx)
    const [y0, y1] = gate.y.map(ty)
    return [{ name: gate.name, color: gate.color, test: (a, b) => a >= x0 && a <= x1 && b >= y0 && b <= y1 }]
  }
  if (gate.kind === "polygon") {
    // straight edges in the plot's own (transformed) space, as drawn
    const pts = gate.points.map(([a, b]) => [tx(a), ty(b)] as [number, number])
    return [{ name: gate.name, color: gate.color, test: (a, b) => inPolygon(a, b, pts) }]
  }
  const qx = tx(gate.x)
  const qy = ty(gate.y)
  const [tl, tr, br, bl] = gate.names
  return [
    { name: tl, color: gate.color, test: (a, b) => a < qx && b >= qy },
    { name: tr, color: gate.color, test: (a, b) => a >= qx && b >= qy },
    { name: br, color: gate.color, test: (a, b) => a >= qx && b < qy },
    { name: bl, color: gate.color, test: (a, b) => a < qx && b < qy },
  ]
}

/** Which events fall in each region of a gate (a quadrant has four), with the share of all events. */
export function gateEvents(x: ArrayLike<number>, y: ArrayLike<number>, gate: FlowGate, { xScale = "linear", yScale = "linear", cofactor = 150 }: { xScale?: Scale; yScale?: Scale; cofactor?: number } = {}) {
  const tx = T(xScale, cofactor)
  const ty = T(yScale, cofactor)
  return regions(gate, tx, ty).map((r) => {
    const idx: number[] = []
    for (let i = 0; i < x.length; i++) if (r.test(tx(x[i]), ty(y[i]))) idx.push(i)
    return { name: r.name, events: idx, count: idx.length, share: x.length ? idx.length / x.length : 0 }
  })
}

type FlowPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  x: ArrayLike<number>
  y: ArrayLike<number>
  xLabel?: string
  yLabel?: string
  /** One scale for both axes, or [x, y]. */
  scale?: Scale | [Scale, Scale]
  cofactor?: number
  /** Raw-value ranges; the events' own (0.5th to 99.9th percentile) by default. */
  xDomain?: [number, number]
  yDomain?: [number, number]
  gates?: FlowGate[]
  color?: Color
  /** The plot's side; it is square. */
  size?: number
  dotSize?: number
  selectable?: boolean
  onActiveChange?: (focus: FlowFocus) => void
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

function rgbOf(c: string): [number, number, number] {
  // any CSS colour (oklab, color(srgb …)) to sRGB bytes, by painting a pixel
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
  ctx.canvas.width = ctx.canvas.height = 1
  ctx.fillStyle = c
  ctx.fillRect(0, 0, 1, 1)
  const d = ctx.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

/** A closed path through the points with each corner rounded by up to r pixels. */
function roundedPath(p: number[][], r = 7) {
  const n = p.length
  let d = ""
  for (let i = 0; i < n; i++) {
    const [ax, ay] = p[(i - 1 + n) % n]
    const [bx, by] = p[i]
    const [cx, cy] = p[(i + 1) % n]
    const l1 = Math.hypot(bx - ax, by - ay)
    const l2 = Math.hypot(cx - bx, cy - by)
    const k = Math.min(r, l1 / 2, l2 / 2)
    const sx = bx + ((ax - bx) / (l1 || 1)) * k
    const sy = by + ((ay - by) / (l1 || 1)) * k
    const ex = bx + ((cx - bx) / (l2 || 1)) * k
    const ey = by + ((cy - by) / (l2 || 1)) * k
    d += `${i === 0 ? "M" : "L"}${sx},${sy}Q${bx},${by} ${ex},${ey}`
  }
  return d + "Z"
}

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹"
const pow10 = (k: number) => `10${String(k).replace(/\d/g, (c) => SUP[+c])}`

function ticksFor(scale: Scale, d0: number, d1: number, cofactor: number) {
  if (scale === "asinh") {
    const out: { v: number; label: string; minor?: boolean }[] = [{ v: 0, label: "0" }]
    for (let k = 1; k <= 7; k++) {
      const v = 10 ** k
      if (v >= cofactor * 2 && v <= d1) out.push({ v, label: pow10(k) })
      if (-v >= d0 && v > cofactor * 3) out.push({ v: -v, label: `−${pow10(k)}` })
    }
    return out.filter((t) => t.v >= d0 && t.v <= d1)
  }
  const raw = (d1 - d0) / 5
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  const s = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p
  const out: { v: number; label: string }[] = []
  for (let v = Math.ceil(d0 / s) * s; v <= d1 + 1e-9; v += s) out.push({ v, label: Math.abs(v) >= 1000 ? `${Number((v / 1000).toFixed(1))}K` : String(Number(v.toFixed(2))) })
  return out
}

function quantile(a: ArrayLike<number>, q: number) {
  const s = Float64Array.from(a).sort()
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))]
}

function FlowPlot({
  x,
  y,
  xLabel,
  yLabel,
  scale = "linear",
  cofactor = 150,
  xDomain,
  yDomain,
  gates = [],
  color = "blue",
  size = 420,
  dotSize = 1.6,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: FlowPlotProps) {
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

  const [xs, ys] = Array.isArray(scale) ? scale : [scale, scale]
  const tx = React.useMemo(() => T(xs, cofactor), [xs, cofactor])
  const ty = React.useMemo(() => T(ys, cofactor), [ys, cofactor])
  const [xd0, xd1] = React.useMemo(() => xDomain ?? [Math.min(0, quantile(x, 0.005)), quantile(x, 0.999) * 1.08], [x, xDomain])
  const [yd0, yd1] = React.useMemo(() => yDomain ?? [Math.min(0, quantile(y, 0.005)), quantile(y, 0.999) * 1.08], [y, yDomain])

  const PAD = { l: 8, r: 46, t: 26, b: 30 }
  const side = Math.max(120, Math.min(size, width - PAD.l - PAD.r))
  const height = PAD.t + side + PAD.b
  const X = React.useCallback((v: number) => PAD.l + ((tx(v) - tx(xd0)) / (tx(xd1) - tx(xd0))) * side, [tx, xd0, xd1, side, PAD.l])
  const Y = React.useCallback((v: number) => PAD.t + side - ((ty(v) - ty(yd0)) / (ty(yd1) - ty(yd0))) * side, [ty, yd0, yd1, side, PAD.t])

  // regions in transformed space, and each event's membership
  const regs = React.useMemo(() => gates.flatMap((g, gi) => regions(g, tx, ty).map((r) => ({ ...r, gate: gi }))), [gates, tx, ty])
  const member = React.useMemo(() => {
    const n = x.length
    return regs.map((r) => {
      const m = new Uint8Array(n)
      for (let i = 0; i < n; i++) m[i] = r.test(tx(x[i]), ty(y[i])) ? 1 : 0
      return m
    })
  }, [regs, x, y, tx, ty])
  const counts = member.map((m) => m.reduce((s, v) => s + v, 0))

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable && regs.length ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null && regs[active] ? { gate: regs[active].name, count: counts[active], share: x.length ? counts[active] / x.length : 0 } : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, regs, x])

  const specs = [`var(--${color})`, `color-mix(in oklab, var(--${color}) 55%, var(--${color}-container))`, `color-mix(in oklab, var(--${color}) 30%, var(--surface-container-high))`, "var(--outline-variant)", "var(--surface-container)"]
  const resolved = useResolved(wrap, specs)

  // ---- draw the events, densest on top
  React.useEffect(() => {
    const c = canvas.current
    if (!c || !width || resolved.length < specs.length) return
    const dpr = window.devicePixelRatio || 1
    c.width = Math.round((side + PAD.l * 2) * dpr)
    c.height = Math.round(height * dpr)
    const ctx = c.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    const n = x.length
    const px = new Float32Array(n)
    const py = new Float32Array(n)
    // density on a 3px grid, smoothed once
    const B = 3
    const gw = Math.ceil(side / B) + 2
    const grid = new Float32Array(gw * gw)
    for (let i = 0; i < n; i++) {
      px[i] = X(x[i])
      py[i] = Y(y[i])
      const gx = Math.floor((px[i] - PAD.l) / B) + 1
      const gy = Math.floor((py[i] - PAD.t) / B) + 1
      if (gx >= 0 && gy >= 0 && gx < gw && gy < gw) grid[gy * gw + gx]++
    }
    const sm = new Float32Array(gw * gw)
    for (let gy = 1; gy < gw - 1; gy++)
      for (let gx = 1; gx < gw - 1; gx++) {
        let s = 0
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += grid[(gy + dy) * gw + gx + dx] * (dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1)
        sm[gy * gw + gx] = s / 16
      }
    let max = 0
    for (let i = 0; i < sm.length; i++) if (sm[i] > max) max = sm[i]
    const dens = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const gx = Math.min(gw - 1, Math.max(0, Math.floor((px[i] - PAD.l) / B) + 1))
      const gy = Math.min(gw - 1, Math.max(0, Math.floor((py[i] - PAD.t) / B) + 1))
      dens[i] = Math.sqrt(sm[gy * gw + gx] / (max || 1))
    }
    // a 64-step ramp: pale, then mid, then full
    const [hiC, midC, loC] = [rgbOf(resolved[0]), rgbOf(resolved[1]), rgbOf(resolved[2])]
    const lut: string[] = []
    for (let k = 0; k < 64; k++) {
      const t = k / 63
      const [a, b, u] = t < 0.5 ? [loC, midC, t / 0.5] : [midC, hiC, (t - 0.5) / 0.5]
      lut.push(`rgb(${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)})`)
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => dens[a] - dens[b])
    const lit = active != null ? member[active] : null
    const dimC = resolved[3]
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(PAD.l, PAD.t, side, side, 14)
    ctx.clip()
    const r = dotSize
    for (const i of order) {
      if (lit && !lit[i]) {
        ctx.fillStyle = dimC
      } else ctx.fillStyle = lut[Math.round(Math.min(1, dens[i]) * 63)]
      ctx.fillRect(px[i] - r / 2, py[i] - r / 2, r, r)
    }
    ctx.restore()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, y, X, Y, width, side, height, resolved.join("|"), active, member, dotSize])

  // ---- gate geometry, in pixels
  const shapes = React.useMemo(
    () =>
      gates.map((g) => {
        if (g.kind === "rect") return { kind: g.kind, d: roundedPath([[X(g.x[0]), Y(g.y[0])], [X(g.x[1]), Y(g.y[0])], [X(g.x[1]), Y(g.y[1])], [X(g.x[0]), Y(g.y[1])]], 9), box: [X(g.x[0]), Y(g.y[1]), X(g.x[1]), Y(g.y[0])] }
        if (g.kind === "polygon") {
          const p = g.points.map(([a, b]) => [X(a), Y(b)])
          return { kind: g.kind, d: roundedPath(p), box: [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))] }
        }
        return { kind: g.kind, d: "", box: [X(g.x), Y(g.y), X(g.x), Y(g.y)] }
      }),
    [gates, X, Y]
  )

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    if (mx < PAD.l || mx > PAD.l + side || my < PAD.t || my > PAD.t + side) return null
    const vx = tx(xd0) + ((mx - PAD.l) / side) * (tx(xd1) - tx(xd0))
    const vy = ty(yd0) + ((PAD.t + side - my) / side) * (ty(yd1) - ty(yd0))
    // the smallest gate under the pointer
    let best: number | null = null
    regs.forEach((r, i) => {
      if (r.test(vx, vy) && (best == null || counts[i] < counts[best])) best = i
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(regs.length - 1, j + 1)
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

  const pct = (i: number) => `${((counts[i] / Math.max(1, x.length)) * 100).toFixed(1)}%`
  const label = ariaLabel ?? `Flow plot of ${x.length.toLocaleString("en-US")} events, ${yLabel ?? "y"} against ${xLabel ?? "x"}${regs.length ? `: ${regs.map((r, i) => `${r.name} ${pct(i)}`).join(", ")}` : ""}`
  const xt = ticksFor(xs, xd0, xd1, cofactor)
  const yt = ticksFor(ys, yd0, yd1, cofactor)

  // a pill per region: a gate's at its top-left corner, a quadrant's in each corner of the plot
  const pills = regs.map((r, i) => {
    const g = gates[r.gate]
    const s = shapes[r.gate]
    const text = `${r.name} ${pct(i)}`
    const w = text.length * 6.5 + 16
    let px0: number
    let py0: number
    if (g.kind === "quadrant") {
      const k = regs.slice(0, i).filter((q) => q.gate === r.gate).length
      px0 = k === 0 || k === 3 ? PAD.l + 8 : PAD.l + side - w - 8
      py0 = k < 2 ? PAD.t + 8 : PAD.t + side - 28
    } else {
      px0 = Math.max(PAD.l + 4, Math.min(PAD.l + side - w - 4, s.box[0]))
      py0 = s.box[1] - 26 < PAD.t + 2 ? s.box[3] + 6 : s.box[1] - 26
    }
    return { i, text, w, x: px0, y: py0, color: `var(--${r.color ?? "foreground"})` }
  })

  return (
    <div data-slot="flow-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": Math.max(0, regs.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": active != null && regs[active] ? `${regs[active].name}: ${counts[active].toLocaleString("en-US")} events, ${pct(active)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <>
            <div className="absolute rounded-[14px] bg-surface-container" style={{ left: PAD.l, top: PAD.t, width: side, height: side, opacity: 0.55 }} />
            <canvas ref={canvas} className="absolute left-0 top-0" style={{ width: side + PAD.l * 2, height }} />
            <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
              {/* gates */}
              {gates.map((g, gi) => {
                const lit = active != null && regs[active]?.gate === gi
                const stroke = `var(--${g.color ?? "foreground"})`
                if (g.kind === "quadrant") {
                  const qx = X(g.x)
                  const qy = Y(g.y)
                  return (
                    <g key={gi} stroke={stroke} strokeWidth={1.5} strokeDasharray="4 5" strokeLinecap="round" opacity={active != null && !lit ? 0.5 : 0.9}>
                      <line x1={qx} x2={qx} y1={PAD.t + 4} y2={PAD.t + side - 4} />
                      <line y1={qy} y2={qy} x1={PAD.l + 4} x2={PAD.l + side - 4} />
                    </g>
                  )
                }
                return (
                  <path
                    key={gi}
                    d={shapes[gi].d}
                    fill={lit ? `color-mix(in oklab, ${stroke} 8%, transparent)` : "none"}
                    stroke={stroke}
                    strokeWidth={lit ? 2.5 : 1.75}
                    strokeLinejoin="round"
                    opacity={active != null && !lit ? 0.5 : 1}
                    style={{ filter: "none" }}
                  />
                )
              })}
              {pills.map((p) => {
                const lit = active === p.i
                return (
                  <g key={p.i} opacity={active != null && !lit ? 0.55 : 1}>
                    <rect x={p.x} y={p.y} width={p.w} height={20} rx={10} fill={lit ? "var(--inverse-surface)" : "var(--background)"} />
                    <text x={p.x + p.w / 2} y={p.y + 10} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill={lit ? "var(--inverse-foreground)" : "var(--foreground)"}>
                      {p.text}
                    </text>
                  </g>
                )
              })}

              {/* axes: y on the right, its name small at the top-left */}
              {yt.map((t) => (
                <text key={t.v} x={PAD.l + side + 10} y={Y(t.v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {t.label}
                </text>
              ))}
              {xt.map((t) =>
                X(t.v) > PAD.l + 10 && X(t.v) < PAD.l + side - 10 ? (
                  <text key={t.v} x={X(t.v)} y={PAD.t + side + 18} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {t.label}
                  </text>
                ) : null
              )}
              {yLabel && (
                <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  {yLabel}
                </text>
              )}
              {xLabel && (
                <text x={PAD.l + side + 10} y={PAD.t + side + 18} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  {xLabel}
                </text>
              )}
            </svg>
          </>
        )}
      </div>
    </div>
  )
}

export { FlowPlot, type FlowPlotProps }
