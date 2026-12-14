"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo PSF Plot
 *
 * A sub-resolution bead imaged as a z-stack, the point spread function a
 * microscope's resolution is read from, in the chart family's language:
 *
 * - The bead's XY plane at focus and its XZ section, at their true
 *   proportions, on black in one hue (square-root scale, so the dim rings
 *   and the axial spread show).
 * - Its profiles through the brightest voxel along x, y and z, each scaled to
 *   its own fit, as dots, with the Gaussian fitted to each as a line, the
 *   distance from the peak along the bottom and no grid.
 * - The full width at half maximum of each in a pill; given `beads` (the
 *   same fit on many beads), each pill also says their median and spread.
 * - Pointing at the profiles reads off the distance and each axis's value.
 *
 *   <PsfPlot stack={{ width: 21, height: 21, depth: 18, data }} pixelSize={0.065} zStep={0.25} />
 *
 * Helpers: `fitGaussian` (a + b e^(−(x−c)²/2σ²) by least squares, with
 * the FWHM) and `psfProfiles` (the three profiles through a stack's peak).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type PsfStack = { width: number; height: number; depth: number; /** z-major: (z × height + y) × width + x */ data: ArrayLike<number> }
export type GaussianFit = { amplitude: number; center: number; sigma: number; offset: number; fwhm: number }
export type Profile = { position: number[]; value: number[] }

/** Least-squares fit of offset + amplitude × e^(−(x−center)²/2σ²): for each center and σ the other two are linear; both are searched on a grid, then refined. */
export function fitGaussian(xs: number[], ys: number[]): GaussianFit {
  const n = xs.length
  const solve = (c: number, s: number) => {
    let su = 0, suu = 0, sy = 0, suy = 0
    for (let i = 0; i < n; i++) {
      const u = Math.exp(-((xs[i] - c) ** 2) / (2 * s * s))
      su += u
      suu += u * u
      sy += ys[i]
      suy += u * ys[i]
    }
    const det = n * suu - su * su
    const a = det ? (n * suy - su * sy) / det : 0
    const b = (sy - a * su) / n
    let e = 0
    for (let i = 0; i < n; i++) e += (ys[i] - b - a * Math.exp(-((xs[i] - c) ** 2) / (2 * s * s))) ** 2
    return { a, b, e }
  }
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const span = hi - lo || 1
  let best = { c: xs[ys.indexOf(Math.max(...ys))], s: span / 8, e: Infinity }
  for (let i = 0; i <= 40; i++)
    for (let j = 1; j <= 40; j++) {
      const c = lo + (span * i) / 40
      const s = (span / 2) * (j / 40)
      const e = solve(c, s).e
      if (e < best.e) best = { c, s, e }
    }
  let dc = span / 40
  let ds = span / 80
  for (let it = 0; it < 60; it++) {
    let moved = false
    for (const [c, s] of [
      [best.c + dc, best.s],
      [best.c - dc, best.s],
      [best.c, best.s + ds],
      [best.c, Math.max(1e-6, best.s - ds)],
    ]) {
      const e = solve(c, s).e
      if (e < best.e) {
        best = { c, s, e }
        moved = true
      }
    }
    if (!moved) {
      dc /= 2
      ds /= 2
    }
  }
  const { a, b } = solve(best.c, best.s)
  return { amplitude: a, center: best.c, sigma: best.s, offset: b, fwhm: 2 * Math.sqrt(2 * Math.LN2) * best.s }
}

/** The x, y and z profiles through a stack's brightest voxel, positions in units from that voxel. */
export function psfProfiles(stack: PsfStack, pixelSize: number, zStep: number) {
  const { width: w, height: h, depth: d, data } = stack
  let peak = 0
  for (let i = 1; i < data.length; i++) if (data[i] > data[peak]) peak = i
  const z0 = Math.floor(peak / (w * h))
  const y0 = Math.floor((peak % (w * h)) / w)
  const x0 = peak % w
  const at = (x: number, y: number, z: number) => data[(z * h + y) * w + x]
  const line = (n: number, step: number, c: number, f: (i: number) => number): Profile => ({
    position: Array.from({ length: n }, (_, i) => (i - c) * step),
    value: Array.from({ length: n }, (_, i) => f(i)),
  })
  return {
    peak: { x: x0, y: y0, z: z0 },
    x: line(w, pixelSize, x0, (i) => at(i, y0, z0)),
    y: line(h, pixelSize, y0, (i) => at(x0, i, z0)),
    z: line(d, zStep, z0, (i) => at(x0, y0, i)),
  }
}

type PsfPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  stack: PsfStack
  pixelSize: number
  zStep: number
  unit?: string
  /** Hues for x, y, z. */
  colors?: [Color, Color, Color]
  /** The image's hue. */
  color?: Color
  /** FWHMs of the same fit on many beads, in `unit`. */
  beads?: { x: number[]; y: number[]; z: number[] }
  height?: number
}

function PsfPlot({
  stack,
  pixelSize,
  zStep,
  unit = "µm",
  colors = ["blue", "purple", "orange"],
  color = "green",
  beads,
  height = 300,
  className,
  "aria-label": ariaLabel,
  ...props
}: PsfPlotProps) {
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

  const prof = React.useMemo(() => psfProfiles(stack, pixelSize, zStep), [stack, pixelSize, zStep])
  const fits = React.useMemo(() => ({ x: fitGaussian(prof.x.position, prof.x.value), y: fitGaussian(prof.y.position, prof.y.value), z: fitGaussian(prof.z.position, prof.z.value) }), [prof])
  const axes = ["x", "y", "z"] as const
  const hueOf = (k: number) => `var(--${colors[k]})`

  // images: XY and XZ side by side at one scale, as tall as the plot
  const physW = stack.width * pixelSize
  const physD = stack.depth * zStep
  const k = height / physD
  const imgW = physW * k
  const imgCol = imgW * 2 + 12
  const PAD = { l: imgCol + 36, r: 52, t: 58, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const total = PAD.t + height + PAD.b
  const span = Math.max(...axes.map((a) => Math.max(...prof[a].position.map(Math.abs))))
  const x = (v: number) => PAD.l + ((v + span) / (2 * span)) * iw
  const y = (v: number) => PAD.t + height - ((v + 0.1) / 1.2) * height
  const norm = (a: (typeof axes)[number], v: number) => (v - fits[a].offset) / (fits[a].amplitude || 1)

  const xyRef = React.useRef<HTMLCanvasElement>(null)
  const xzRef = React.useRef<HTMLCanvasElement>(null)
  React.useEffect(() => {
    if (!wrap.current || !width) return
    const probe = document.createElement("span")
    probe.style.color = `var(--${color})`
    wrap.current.appendChild(probe)
    const css = getComputedStyle(probe).color
    probe.remove()
    const c1 = document.createElement("canvas")
    c1.width = c1.height = 1
    const g1 = c1.getContext("2d")!
    g1.fillStyle = css
    g1.fillRect(0, 0, 1, 1)
    const [r, g, b] = g1.getImageData(0, 0, 1, 1).data
    const max = stack.data[prof.peak.z * stack.width * stack.height + prof.peak.y * stack.width + prof.peak.x] || 1
    const ramp = (t: number) => {
      // black → hue → white over the square root of the value
      const s = Math.sqrt(Math.max(0, Math.min(1, t)))
      return s < 0.75 ? [r * (s / 0.75), g * (s / 0.75), b * (s / 0.75)] : [r + (255 - r) * ((s - 0.75) / 0.25), g + (255 - g) * ((s - 0.75) / 0.25), b + (255 - b) * ((s - 0.75) / 0.25)]
    }
    const paint = (cv: HTMLCanvasElement | null, w: number, h: number, at: (i: number, j: number) => number) => {
      if (!cv) return
      cv.width = w
      cv.height = h
      const ctx = cv.getContext("2d")!
      const img = ctx.createImageData(w, h)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const [rr, gg, bb] = ramp(at(i, j) / max)
          const o = (j * w + i) * 4
          img.data[o] = rr
          img.data[o + 1] = gg
          img.data[o + 2] = bb
          img.data[o + 3] = 255
        }
      ctx.putImageData(img, 0, 0)
    }
    const { width: w, height: h, data } = stack
    paint(xyRef.current, w, h, (i, j) => data[(prof.peak.z * h + j) * w + i])
    paint(xzRef.current, w, stack.depth, (i, j) => data[(j * h + prof.peak.y) * w + i])
  }, [stack, prof, color, width])

  const [hover, setHover] = React.useState<number | null>(null)
  const nm = (v: number) => (unit === "µm" ? `${Math.round(v * 1000)} nm` : `${v.toFixed(2)} ${unit}`)
  const median = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b)
    return s[Math.floor(s.length / 2)]
  }
  const q = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.floor((v.length - 1) * p)]
  const label =
    ariaLabel ?? `Point spread function: FWHM ${axes.map((a) => `${a} ${nm(fits[a].fwhm)}`).join(", ")}${beads ? `; over ${beads.x.length} beads, median x ${nm(median(beads.x))}, z ${nm(median(beads.z))}` : ""}`
  const ticks = (() => {
    const st = [0.25, 0.5, 1, 2].find((s) => span / s <= 4) ?? 5
    const out: number[] = []
    for (let v = -Math.floor(span / st) * st; v <= span + 1e-9; v += st) out.push(+v.toFixed(3))
    return out
  })()

  return (
    <div data-slot="psf-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        role="img"
        aria-label={label}
        className="relative w-full select-none"
        style={{ height: total }}
        onPointerMove={(ev) => {
          const r = wrap.current!.getBoundingClientRect()
          const mx = ev.clientX - r.left
          setHover(mx >= PAD.l && mx <= PAD.l + iw ? -span + ((mx - PAD.l) / iw) * 2 * span : null)
        }}
        onPointerLeave={() => setHover(null)}
      >
        {width > 0 && (
          <>
            <div className="absolute overflow-hidden rounded-xl bg-black" style={{ left: 0, top: PAD.t, width: imgW, height: imgW }}>
              <canvas ref={xyRef} className="h-full w-full" style={{ imageRendering: "pixelated" }} />
            </div>
            <div className="absolute overflow-hidden rounded-xl bg-black" style={{ left: imgW + 12, top: PAD.t, width: imgW, height }}>
              <canvas ref={xzRef} className="h-full w-full" style={{ imageRendering: "pixelated" }} />
            </div>
          </>
        )}
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={0} y={PAD.t - 10} className="fill-muted-foreground text-[0.75rem] font-[500]">
              XY
            </text>
            <text x={imgW + 12} y={PAD.t - 10} className="fill-muted-foreground text-[0.75rem] font-[500]">
              XZ
            </text>
            <line x1={0} x2={k * 0.5} y1={PAD.t + imgW + 14} y2={PAD.t + imgW + 14} stroke="var(--foreground)" strokeWidth={3} strokeLinecap="round" />
            <text x={0} y={PAD.t + imgW + 32} className="fill-muted-foreground text-[0.75rem] tabular-nums">
              {unit === "µm" ? "500 nm" : `0.5 ${unit}`}
            </text>
            {axes.map((a, i) => {
              const f = fits[a]
              const text = `${a} FWHM ${nm(f.fwhm)}`
              const w = text.length * 7 + 22
              const px = PAD.l + i * ((iw + 12) / 3)
              const b = beads?.[a]
              return (
                <g key={a}>
                  <rect x={px} y={0} width={w} height={24} rx={12} fill={`color-mix(in oklab, ${hueOf(i)} 18%, var(--background))`} />
                  <circle cx={px + 13} cy={12} r={4} fill={hueOf(i)} />
                  <text x={px + 23} y={12} dy="0.35em" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
                    {text}
                  </text>
                  {b && (
                    <text x={px + 4} y={40} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                      {`${b.length} beads: ${nm(median(b))} (${nm(q(b, 0.25)).replace(" nm", "")}–${nm(q(b, 0.75))})`}
                    </text>
                  )}
                </g>
              )
            })}
            {[0, 0.5, 1].map((v) => (
              <g key={v}>
                <text x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {v}
                </text>
                {v === 0.5 && <line x1={PAD.l} x2={PAD.l + iw} y1={y(v)} y2={y(v)} stroke="var(--outline-variant)" strokeDasharray="3 4" />}
              </g>
            ))}
            {axes.map((a, i) => {
              const f = fits[a]
              const d = Array.from({ length: 121 }, (_, j) => {
                const v = -span + (2 * span * j) / 120
                return `${j ? "L" : "M"}${x(v).toFixed(1)} ${y(Math.exp(-((v - f.center) ** 2) / (2 * f.sigma ** 2))).toFixed(1)}`
              }).join("")
              return (
                <g key={a}>
                  <path d={d} fill="none" stroke={hueOf(i)} strokeWidth={2} />
                  {prof[a].position.map((p, j) => (
                    <circle key={j} cx={x(p)} cy={y(norm(a, prof[a].value[j]))} r={3.5} fill={hueOf(i)} stroke="var(--background)" strokeWidth={1.25} />
                  ))}
                  <line x1={x(f.center - f.fwhm / 2)} x2={x(f.center + f.fwhm / 2)} y1={y(0.5)} y2={y(0.5)} stroke={hueOf(i)} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(-0.1)} y2={y(-0.1)} stroke="var(--outline)" />
            {ticks.map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={y(-0.1)} y2={y(-0.1) + 5} stroke="var(--outline)" />
                <text x={x(v)} y={y(-0.1) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {v}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(-0.1) + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`Distance from the peak (${unit})`}
            </text>
            {hover != null &&
              (() => {
                const cx = x(hover)
                const rows = axes.map((a) => {
                  const f = fits[a]
                  return Math.exp(-((hover - f.center) ** 2) / (2 * f.sigma ** 2))
                })
                const tw = 150
                const th = 30 + 3 * 20
                const tx = cx + 14 + tw > PAD.l + iw ? cx - 14 - tw : cx + 14
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(-0.1)} stroke="var(--outline)" />
                    <rect x={tx} y={PAD.t} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={PAD.t + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${hover >= 0 ? "+" : "−"}${nm(Math.abs(hover))}`}
                    </text>
                    {axes.map((a, i) => (
                      <g key={a}>
                        <circle cx={tx + 17} cy={PAD.t + 38 + i * 20} r={4} fill={hueOf(i)} />
                        <text x={tx + 28} y={PAD.t + 38 + i * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {`${a} fit`}
                        </text>
                        <text x={tx + tw - 12} y={PAD.t + 38 + i * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {rows[i].toFixed(2)}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
    </div>
  )
}

export { PsfPlot, type PsfPlotProps }
