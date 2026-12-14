"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Kymograph
 *
 * Position along a line against time: each row is the line in one frame,
 * stacked down the page, so anything moving along it draws a path (straight
 * for steady motion, a wander for diffusion, a vertical for nothing moving),
 * in the chart family's language:
 *
 * - The kymograph itself, an image `samples` wide and `frames` tall, drawn
 *   at the plot's size, the distance axis along the top and time down the
 *   right, no grid.
 * - When given, the frame the line was drawn on beside it, with the line.
 * - Tracked particles that sit on the line traced over it in a hue, so the
 *   wanders in the image can be matched to the tracks; pointing at one lifts
 *   it, and pointing anywhere marks the position and time, and that place
 *   on the line in the frame.
 *
 *   <Kymograph image={{ src: "/kymo.png", samples: 640, frames: 300 }} spacing={0.35} interval={1 / 24} />
 *
 * Helpers: `kymograph` (frames' pixels along a line to rows).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type KymoTrace = { id: number; /** [position along the line in samples, frame] */ points: [number, number][] }
export type KymoFocus = { position: number; time: number; trace: number | null } | null

/** Rows of a kymograph: for each frame (row-major `width` × `height`), its pixels along the horizontal row `y`, averaged over `band` rows. */
export function kymograph(frames: ArrayLike<number>[], width: number, y: number, band = 1) {
  const half = Math.floor(band / 2)
  return frames.map((f) => {
    const row = new Array(width).fill(0)
    let n = 0
    for (let r = y - half; r <= y + half; r++) {
      for (let x = 0; x < width; x++) row[x] += f[r * width + x]
      n++
    }
    return row.map((v) => v / n)
  })
}

type KymographProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The kymograph as an image: `samples` wide, one row per frame. */
  image: { src: string; samples: number; frames: number; alt?: string }
  /** Distance between samples, in `unit`. */
  spacing?: number
  unit?: string
  /** Seconds between frames. */
  interval?: number
  traces?: KymoTrace[]
  /** The frame the line was drawn on, and the line, in its pixels. */
  frame?: { src: string; width: number; height: number; from: [number, number]; to: [number, number]; /** Rows of the frame shown around the line (all by default). */ band?: number }
  color?: Color
  height?: number
  onActiveChange?: (focus: KymoFocus) => void
}

function Kymograph({
  image,
  spacing = 1,
  unit = "µm",
  interval = 1,
  traces = [],
  frame,
  color = "amber",
  height = 300,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: KymographProps) {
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

  const hue = `var(--${color})`
  // the frame, when given, above the kymograph at the same width, so the line and the distance axis align
  const PAD = { l: 0, r: 52, t: 28, b: 8 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const fs = frame ? iw / frame.width : 1
  // a horizontal band of the frame around the line, so the frame does not dwarf the kymograph
  const midY = frame ? (frame.from[1] + frame.to[1]) / 2 : 0
  const bandRows = frame ? Math.min(frame.height, frame.band ?? frame.height) : 0
  const cropTop = frame ? Math.max(0, Math.min(frame.height - bandRows, midY - bandRows / 2)) : 0
  const fh = bandRows * fs
  const top = frame ? fh + 20 : 0
  const ky = top + PAD.t
  const total = ky + height + PAD.b
  const x = (s: number) => PAD.l + (s / Math.max(1, image.samples - 1)) * iw
  const y = (f: number) => ky + (f / Math.max(1, image.frames - 1)) * height

  const [hover, setHover] = React.useState<{ s: number; f: number; trace: number | null } | null>(null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(hover ? { position: hover.s * spacing, time: hover.f * interval, trace: hover.trace != null ? traces[hover.trace].id : null } : null)
  }, [hover, spacing, interval, traces])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < ky || my > ky + height) return null
    const s = ((mx - PAD.l) / iw) * (image.samples - 1)
    const f = ((my - ky) / height) * (image.frames - 1)
    let trace: number | null = null
    let bd = 8
    traces.forEach((t, i) => {
      for (const [ps, pf] of t.points) {
        const d = Math.hypot(x(ps) - mx, y(pf) - my)
        if (d < bd) {
          bd = d
          trace = i
        }
      }
    })
    return { s, f, trace }
  }

  const len = (image.samples - 1) * spacing
  const dur = (image.frames - 1) * interval
  const stepOf = (span: number) => [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200].find((v) => span / v <= 7) ?? 500
  const dStep = stepOf(len)
  const tStep = stepOf(dur)
  const ticks = (span: number, step: number) => Array.from({ length: Math.floor(span / step + 1e-9) + 1 }, (_, i) => +(i * step).toFixed(3))
  const label =
    ariaLabel ?? `Kymograph along a ${len.toFixed(0)} ${unit} line over ${dur.toFixed(1)} s${traces.length ? `, ${traces.length} tracked particles on the line` : ""}`
  const lineAt = (s: number) => {
    if (!frame) return [0, 0]
    const t = s / Math.max(1, image.samples - 1)
    return [(frame.from[0] + t * (frame.to[0] - frame.from[0])) * fs, (frame.from[1] + t * (frame.to[1] - frame.from[1]) - cropTop) * fs]
  }

  return (
    <div data-slot="kymograph" className={cn("grid w-full gap-3", className)} {...props}>
      <div ref={wrap} role="img" aria-label={label} className="relative w-full select-none" style={{ height: total }} onPointerMove={(ev) => setHover(at(ev))} onPointerLeave={() => setHover(null)}>
        {width > 0 && frame && (
          <div className="absolute left-0 top-0 overflow-hidden rounded-2xl" style={{ width: iw, height: fh }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={frame.src} alt="" draggable={false} className="absolute left-0 max-w-none" style={{ top: -cropTop * fs, width: iw, height: frame.height * fs }} />
          </div>
        )}
        {width > 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image.src}
            alt={image.alt ?? ""}
            draggable={false}
            className="absolute rounded-2xl"
            style={{ left: PAD.l, top: ky, width: iw, height, imageRendering: height / image.frames >= 2 ? "pixelated" : "auto" }}
          />
        )}
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {frame && (
              <g>
                <line x1={frame.from[0] * fs} y1={(frame.from[1] - cropTop) * fs} x2={frame.to[0] * fs} y2={(frame.to[1] - cropTop) * fs} stroke="black" strokeOpacity={0.5} strokeWidth={5} strokeLinecap="round" />
                <line x1={frame.from[0] * fs} y1={(frame.from[1] - cropTop) * fs} x2={frame.to[0] * fs} y2={(frame.to[1] - cropTop) * fs} stroke={hue} strokeWidth={2} strokeLinecap="round" />
                {hover && (
                  <circle cx={lineAt(hover.s)[0]} cy={lineAt(hover.s)[1]} r={7} fill="none" stroke="white" strokeWidth={2.25} />
                )}
              </g>
            )}
            {ticks(len, dStep).map((d) => (
              <g key={d}>
                <line x1={x(d / spacing)} x2={x(d / spacing)} y1={ky - 6} y2={ky - 1} stroke="var(--outline)" />
                <text x={x(d / spacing)} y={ky - 12} textAnchor={d === 0 ? "start" : "middle"} className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {d === 0 ? `0 ${unit}` : d}
                </text>
              </g>
            ))}
            {ticks(dur, tStep).map((t) => (
              <text key={t} x={PAD.l + iw + 10} y={y(t / interval)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {t === 0 ? "0 s" : t}
              </text>
            ))}
            {traces.map((t, i) => {
              const on = hover?.trace === i
              const d = t.points.map(([s, f], k) => `${k ? "L" : "M"}${x(s).toFixed(1)} ${y(f).toFixed(1)}`).join("")
              return (
                <g key={t.id} opacity={hover?.trace != null && !on ? 0.35 : 1}>
                  <path d={d} fill="none" stroke="black" strokeOpacity={0.45} strokeWidth={on ? 5 : 3.5} strokeLinejoin="round" />
                  <path d={d} fill="none" stroke={hue} strokeWidth={on ? 2.5 : 1.5} strokeLinejoin="round" />
                </g>
              )
            })}
            {hover &&
              (() => {
                const cx = x(hover.s)
                const cy = y(hover.f)
                const text = `${(hover.s * spacing).toFixed(1)} ${unit}, ${(hover.f * interval).toFixed(2)} s${hover.trace != null ? `, particle ${traces[hover.trace].id}` : ""}`
                const tw = text.length * 6.8 + 24
                const tx = cx + 14 + tw > PAD.l + iw ? cx - 14 - tw : cx + 14
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={ky} y2={ky + height} stroke="white" strokeOpacity={0.5} />
                    <line x1={PAD.l} x2={PAD.l + iw} y1={cy} y2={cy} stroke="white" strokeOpacity={0.5} />
                    <rect x={tx} y={cy - 12} width={tw} height={24} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + tw / 2} y={cy} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: "var(--surface-container)" }}>
          {`Distance →, time ↓, ${image.frames} frames`}
        </span>
        {traces.length > 0 && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 14%, transparent)` }}>
            <span className="h-0.5 w-3 rounded-full" style={{ background: hue }} />
            {`${traces.length} tracked on the line`}
          </span>
        )}
      </div>
    </div>
  )
}

export { Kymograph, type KymographProps }
