"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { fitPowerLaw, msd, type TrackPoints } from "@/registry/nelumbo/ui/msd-plot"

/**
 * Nelumbo Track Plot
 *
 * Particle trajectories drawn over the image they were found in, in the
 * chart family's language:
 *
 * - Every track as a line whose colour deepens with time, from pale at the
 *   first frame to the full hue at the last, so where a particle went and
 *   when read together; its last position a dot.
 * - Pointing at a track lifts it (the rest pale) and says how long it was
 *   followed, how far it got and its own diffusion coefficient from the
 *   first lags of its MSD. `selectable` walks the tracks with the arrows
 *   and `onActiveChange` gets the one in focus.
 * - A scale bar and a time ramp in pills; tracks shorter than `minLength`
 *   are left out.
 *
 *   <TrackPlot image={{ src: "/frame.png", width: 640, height: 424 }} tracks={tracks} pixelSize={0.35} fps={24} />
 *
 * Pairs with MSD Plot, whose helpers it uses.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type Track = { id: number; points: TrackPoints }
export type TrackFocus = { id: number; frames: number; seconds: number; displacement: number; D: number } | null

type TrackPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  image: { src: string; width: number; height: number; alt?: string }
  tracks: Track[]
  /** Size of an image pixel, in `unit`. */
  pixelSize?: number
  unit?: string
  /** Frames per second. */
  fps?: number
  minLength?: number
  color?: Color
  maxWidth?: number
  selectable?: boolean
  onActiveChange?: (focus: TrackFocus) => void
}

const BANDS = 8

function TrackPlot({
  image,
  tracks: allTracks,
  pixelSize = 1,
  unit = "µm",
  fps = 1,
  minLength = 0,
  color = "amber",
  maxWidth = 720,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: TrackPlotProps) {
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

  const tracks = React.useMemo(() => allTracks.filter((t) => t.points.length >= minLength), [allTracks, minLength])
  const w = Math.min(width, maxWidth)
  const s = w / image.width
  const h = image.height * s
  const hue = `var(--${color})`
  const f0 = Math.min(...tracks.map((t) => t.points[0][2]))
  const f1 = Math.max(...tracks.map((t) => t.points[t.points.length - 1][2]))
  const band = (f: number) => Math.min(BANDS - 1, Math.floor(((f - f0) / (f1 - f0 || 1)) * BANDS))
  const tone = (b: number) => `color-mix(in oklab, ${hue} ${Math.round(30 + (70 * b) / (BANDS - 1))}%, white)`

  const stats = React.useMemo(
    () =>
      tracks.map((t) => {
        const p = t.points
        const first = p[0]
        const last = p[p.length - 1]
        const frames = last[2] - first[2] + 1
        const curve = msd(p, Math.min(20, Math.max(1, Math.floor(frames / 4))), pixelSize, fps)
        return {
          id: t.id,
          frames,
          seconds: frames / fps,
          displacement: Math.hypot(last[0] - first[0], last[1] - first[1]) * pixelSize,
          D: curve.lag.length ? fitPowerLaw(curve.lag, curve.msd).D : NaN,
        }
      }),
    [tracks, pixelSize, fps]
  )

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : stats[active])
  }, [active, stats])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = (ev.clientX - r.left) / s
    const my = (ev.clientY - r.top) / s
    let best = -1
    let bd = 8 / s
    tracks.forEach((t, i) => {
      const p = t.points
      for (let k = 1; k < p.length; k++) {
        const [ax, ay] = p[k - 1]
        const [bx, by] = p[k]
        const dx = bx - ax
        const dy = by - ay
        const u = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1)))
        const d = Math.hypot(ax + u * dx - mx, ay + u * dy - my)
        if (d < bd) {
          bd = d
          best = i
        }
      }
    })
    return best < 0 ? null : best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(tracks.length - 1, j + 1)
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

  // each track split into time bands, one path per band so the colour steps with time
  const paths = React.useMemo(
    () =>
      tracks.map((t) => {
        const parts: { b: number; d: string }[] = []
        let cur = -1
        let d = ""
        t.points.forEach(([px, py, f], k) => {
          const b = band(f)
          if (b !== cur) {
            if (d) parts.push({ b: cur, d })
            const prev = t.points[k - 1]
            d = prev ? `M${(prev[0] * s).toFixed(1)} ${(prev[1] * s).toFixed(1)}L${(px * s).toFixed(1)} ${(py * s).toFixed(1)}` : `M${(px * s).toFixed(1)} ${(py * s).toFixed(1)}`
            cur = b
          } else d += `L${(px * s).toFixed(1)} ${(py * s).toFixed(1)}`
        })
        if (d) parts.push({ b: cur, d })
        return parts
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, s, f0, f1]
  )

  const barTarget = (w / 5 / s) * pixelSize
  const p10 = 10 ** Math.floor(Math.log10(barTarget || 1))
  const bar = [1, 2, 5, 10].map((m) => m * p10).reduce((a, b) => (Math.abs(b - barTarget) < Math.abs(a - barTarget) ? b : a))
  const barPx = (bar / pixelSize) * s
  const meanD = stats.map((x) => x.D).filter(Number.isFinite)
  const label =
    ariaLabel ??
    `${tracks.length} particle tracks over ${((f1 - f0 + 1) / fps).toFixed(1)} s${meanD.length ? `, median diffusion coefficient ${[...meanD].sort((a, b) => a - b)[Math.floor(meanD.length / 2)].toFixed(2)} ${unit}² per second` : ""}`

  return (
    <div data-slot="track-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: h || 200 }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, tracks.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                active != null
                  ? `Track ${stats[active].id}: ${stats[active].seconds.toFixed(1)} s, ${stats[active].displacement.toFixed(1)} ${unit} from start, D ${stats[active].D.toFixed(2)}`
                  : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const hit = at(ev)
                setSelected(hit)
                if (hit != null) setCursor(hit)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {w > 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.src} alt={image.alt ?? ""} draggable={false} className="absolute left-0 top-0 rounded-2xl" style={{ width: w, height: h }} />
        )}
        {w > 0 && (
          <svg width={w} height={h} aria-hidden className="absolute left-0 top-0 overflow-hidden rounded-2xl">
            {active != null && <rect width={w} height={h} fill="black" opacity={0.45} />}
            {tracks.map((t, i) => {
              const dim = active != null && active !== i
              const last = t.points[t.points.length - 1]
              return (
                <g key={t.id} opacity={dim ? 0.25 : 1}>
                  {paths[i].map((p, k) => (
                    <path key={k} d={p.d} fill="none" stroke={tone(p.b)} strokeWidth={active === i ? 2.5 : 1.5} strokeLinejoin="round" strokeLinecap="round" />
                  ))}
                  <circle cx={last[0] * s} cy={last[1] * s} r={active === i ? 4.5 : 2.5} fill={hue} stroke="black" strokeOpacity={0.4} strokeWidth={1} />
                </g>
              )
            })}
            {active != null &&
              (() => {
                const t = tracks[active]
                const st = stats[active]
                const [fx, fy] = t.points[0]
                const [lx, ly] = t.points[t.points.length - 1]
                const rows: [string, string][] = [
                  ["Followed", `${st.seconds.toFixed(1)} s`],
                  ["From start", `${st.displacement.toFixed(1)} ${unit}`],
                  ["D", Number.isFinite(st.D) ? `${st.D.toFixed(2)} ${unit}²/s` : "too short"],
                ]
                const tw = 180
                const th = 30 + rows.length * 20
                const cx = lx * s
                const cy = ly * s
                const tx = cx + 14 + tw > w ? cx - 14 - tw : cx + 14
                const ty = Math.max(8, Math.min(h - th - 8, cy - th / 2))
                return (
                  <g>
                    <circle cx={fx * s} cy={fy * s} r={4.5} fill="none" stroke="white" strokeWidth={2} />
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {`Track ${st.id}`}
                    </text>
                    {rows.map(([k, v], i) => (
                      <g key={k}>
                        <text x={tx + 12} y={ty + 38 + i * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {k}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + i * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {v}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
        {w > 0 && (
          <div aria-hidden className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 backdrop-blur">
            <span className="h-1 rounded-full bg-white" style={{ width: barPx }} />
            <span className="text-[0.75rem] font-[600] tabular-nums text-white">{`${bar} ${unit}`}</span>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex h-7 items-center gap-2 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 12%, transparent)` }}>
          <span className="tabular-nums text-muted-foreground">0 s</span>
          <span className="h-2 w-16 rounded-full" style={{ background: `linear-gradient(to right, ${tone(0)}, ${tone(BANDS - 1)})` }} />
          <span className="tabular-nums text-muted-foreground">{`${((f1 - f0 + 1) / fps).toFixed(1)} s`}</span>
        </span>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: "var(--surface-container)" }}>
          <span className="size-2.5 rounded-full" style={{ background: hue }} />
          {`${tracks.length} tracks, last position`}
        </span>
      </div>
    </div>
  )
}

export { TrackPlot, type TrackPlotProps }
