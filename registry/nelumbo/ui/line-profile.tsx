"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Line Profile
 *
 * Intensity along a line drawn across an image, channel by channel, the
 * plot that shows whether two signals peak in the same place, in the chart
 * family's language:
 *
 * - Each channel's profile as a soft area and line in its own hue against
 *   distance along the line, normalised to its own range or in raw counts.
 * - Beside it, when an image is given, the image itself with the line drawn
 *   over it as a pill-ended stroke; pointing along the profile moves a ring
 *   along the line, so a peak is found in the picture at once.
 * - The value axis on the right, distance in µm (or px), no grid.
 * - Pointing at the profile lists every channel's value there; a channel's
 *   chip lights it and pales the others. `selectable` walks the samples with
 *   the arrows and `onActiveChange` gets the position in focus.
 *
 *   <LineProfile channels={[{ name: "Nuclei", values: [12, 40, 220] }]} spacing={0.26} image={{ src: "/cells.png", width: 256, height: 256, from: [8, 196], to: [248, 150] }} />
 *
 * Helpers: `sampleLine` (an image's pixels along a line, bilinear, averaged
 * over a width).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["pink", "green", "blue", "amber"]

export type ProfileChannel = { name: string; values: number[]; color?: Color }
export type ProfileImage = { src: string; /** Pixel size of the image the line is given in. */ width: number; height: number; from: [number, number]; to: [number, number]; alt?: string }
export type ProfileFocus = { index: number; distance: number; values: { name: string; value: number }[] } | null

/**
 * An image's values along the line from `from` to `to` (x, y in pixels), one
 * sample per pixel of length, bilinear, averaged over `width` pixels across
 * the line. `pixels` is row-major, `w` by `h`.
 */
export function sampleLine(pixels: ArrayLike<number>, w: number, h: number, from: [number, number], to: [number, number], width = 1) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const len = Math.hypot(dx, dy)
  const n = Math.max(2, Math.floor(len) + 1)
  const nx = -dy / (len || 1)
  const ny = dx / (len || 1)
  const at = (x: number, y: number) => {
    const x0 = Math.max(0, Math.min(w - 1, Math.floor(x)))
    const y0 = Math.max(0, Math.min(h - 1, Math.floor(y)))
    const x1 = Math.min(w - 1, x0 + 1)
    const y1 = Math.min(h - 1, y0 + 1)
    const fx = x - x0
    const fy = y - y0
    return (
      pixels[y0 * w + x0] * (1 - fx) * (1 - fy) + pixels[y0 * w + x1] * fx * (1 - fy) + pixels[y1 * w + x0] * (1 - fx) * fy + pixels[y1 * w + x1] * fx * fy
    )
  }
  const out: number[] = []
  const half = (width - 1) / 2
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    let s = 0
    let k = 0
    for (let o = -half; o <= half + 1e-9; o++) {
      s += at(from[0] + t * dx + o * nx, from[1] + t * dy + o * ny)
      k++
    }
    out.push(s / k)
  }
  return out
}

type LineProfileProps = Omit<React.ComponentProps<"div">, "children"> & {
  channels: ProfileChannel[]
  /** Distance between samples, in `unit`. */
  spacing?: number
  unit?: string
  /** Each channel to its own 0–1 range. */
  normalize?: boolean
  image?: ProfileImage
  /** Side of the image, px. */
  imageSize?: number
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: ProfileFocus) => void
}

function LineProfile({
  channels,
  spacing = 1,
  unit = "px",
  normalize = true,
  image,
  imageSize = 240,
  height = 260,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: LineProfileProps) {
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

  const n = Math.max(...channels.map((c) => c.values.length))
  const colOf = (i: number) => `var(--${channels[i].color ?? HUES[i % HUES.length]})`
  const ranges = channels.map((c) => [Math.min(...c.values), Math.max(...c.values)] as const)
  const shown = (i: number, v: number) => (normalize ? (v - ranges[i][0]) / (ranges[i][1] - ranges[i][0] || 1) : v)
  const vMax = normalize ? 1 : Math.max(...ranges.map((r) => r[1]))
  const vStep = normalize ? 0.25 : [1, 2, 2.5, 5].map((m) => m * 10 ** Math.floor(Math.log10(vMax / 4))).find((s) => vMax / s <= 5) ?? vMax / 4
  const yTop = normalize ? 1 : Math.ceil(vMax / vStep) * vStep

  // the image sits left when there is room, else above
  const side = image ? (width >= imageSize + 360 ? "left" : "top") : null
  const imgW = image ? Math.min(imageSize, width) : 0
  const imgH = image ? (imgW * image.height) / image.width : 0
  const PAD = { l: side === "left" ? imgW + 28 : 4, r: 52, t: (side === "top" ? imgH + 20 : 0) + 24, b: 40 }
  const iw = Math.max(60, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const x = (i: number) => PAD.l + (i / Math.max(1, n - 1)) * iw
  const y = (v: number) => PAD.t + ih - (Math.max(0, Math.min(yTop, v)) / (yTop || 1)) * ih
  const imgX = 0
  const imgY = side === "left" ? PAD.t : 0
  const px = (p: [number, number]) => [imgX + (p[0] / image!.width) * imgW, imgY + (p[1] / image!.height) * imgH] as const

  const [hover, setHover] = React.useState<{ i: number | null; c: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(Math.floor(n / 2))
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeC = hover?.c ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ index: active, distance: active * spacing, values: channels.map((c) => ({ name: c.name, value: c.values[active] })) })
  }, [active, channels, spacing])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx >= PAD.l - 4 && mx <= PAD.l + iw + 4 && my >= PAD.t - 8 && my <= PAD.t + ih + 8) {
      return { i: Math.max(0, Math.min(n - 1, Math.round(((mx - PAD.l) / iw) * (n - 1)))), c: null }
    }
    if (image) {
      // on the picture: the nearest point of the line
      const [ax, ay] = px(image.from)
      const [bx, by] = px(image.to)
      const dx = bx - ax
      const dy = by - ay
      const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1)))
      if (Math.hypot(ax + t * dx - mx, ay + t * dy - my) < 14) return { i: Math.round(t * (n - 1)), c: null }
    }
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "PageUp") j = Math.min(n - 1, j + 10)
    else if (ev.key === "PageDown") j = Math.max(0, j - 10)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const len = (n - 1) * spacing
  const dStep = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200].find((s) => len / s <= 8) ?? 500
  const dTicks: number[] = []
  for (let d = 0; d <= len + 1e-9; d += dStep) dTicks.push(+d.toFixed(3))
  const yTicks: number[] = []
  for (let v = 0; v <= yTop + 1e-9; v += vStep) yTicks.push(+v.toPrecision(6))
  const fmtV = (v: number) => (normalize ? v.toFixed(2).replace(/\.?0+$/, "") || "0" : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toPrecision(3)}`)
  const peaks = channels.map((c) => c.values.indexOf(Math.max(...c.values)))
  const label =
    ariaLabel ??
    `Line profile of ${channels.length} channels over ${len.toFixed(1)} ${unit}: ${channels.map((c, i) => `${c.name} peaks at ${(peaks[i] * spacing).toFixed(1)} ${unit}`).join(", ")}`

  const paths = channels.map((c, i) => {
    const line = c.values.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(shown(i, v)).toFixed(1)}`).join("")
    return { line, area: `${line}L${x(c.values.length - 1).toFixed(1)} ${y(0)}L${x(0).toFixed(1)} ${y(0)}Z` }
  })

  return (
    <div data-slot="line-profile" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, n - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                active != null ? `${(active * spacing).toFixed(1)} ${unit}: ${channels.map((c) => `${c.name} ${c.values[active]?.toFixed(0)}`).join(", ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.i ?? null)
                if (h?.i != null) setCursor(h.i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {image && width > 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image.src}
            alt={image.alt ?? ""}
            width={imgW}
            height={imgH}
            className="absolute rounded-2xl object-cover"
            style={{ left: imgX, top: imgY, width: imgW, height: imgH, imageRendering: "pixelated" }}
            draggable={false}
          />
        )}
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {image &&
              (() => {
                const [ax, ay] = px(image.from)
                const [bx, by] = px(image.to)
                const t = active != null ? active / Math.max(1, n - 1) : null
                return (
                  <g>
                    <line x1={ax} y1={ay} x2={bx} y2={by} stroke="var(--background)" strokeOpacity={0.55} strokeWidth={6} strokeLinecap="round" />
                    <line x1={ax} y1={ay} x2={bx} y2={by} stroke="white" strokeWidth={2.5} strokeLinecap="round" />
                    <circle cx={ax} cy={ay} r={4} fill="white" />
                    {t != null && <circle cx={ax + t * (bx - ax)} cy={ay + t * (by - ay)} r={7} fill="none" stroke="white" strokeWidth={2.25} />}
                  </g>
                )
              })()}
            <text x={PAD.l} y={PAD.t - 10} className="fill-muted-foreground text-[0.75rem] font-[500]">
              {normalize ? "Intensity (normalised)" : "Intensity"}
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmtV(v)}
              </text>
            ))}
            {channels.map((c, i) => {
              const dim = activeC != null && activeC !== i
              return (
                <g key={c.name} opacity={dim ? 0.25 : 1}>
                  <path d={paths[i].area} fill={`color-mix(in oklab, ${colOf(i)} ${channels.length > 1 ? 12 : 18}%, transparent)`} />
                  <path d={paths[i].line} fill="none" stroke={colOf(i)} strokeWidth={1.75} strokeLinejoin="round" />
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {dTicks.map((d) => (
              <g key={d}>
                <line x1={x(d / spacing)} x2={x(d / spacing)} y1={y(0)} y2={y(0) + 5} stroke="var(--outline)" />
                <text x={x(d / spacing)} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {d}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(0) + 36} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`Distance (${unit})`}
            </text>
            {active != null &&
              (() => {
                const cx = x(active)
                const rows = channels.map((c, i) => ({ i, v: c.values[active] }))
                const tw = Math.max(150, Math.max(...channels.map((c) => c.name.length)) * 7 + 90)
                const th = 30 + rows.length * 20
                const tx = cx + 14 + tw > width ? cx - 14 - tw : cx + 14
                const ty = PAD.t + 4
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(0)} stroke="var(--outline)" />
                    {rows.map(({ i, v }) => (
                      <circle key={i} cx={cx} cy={y(shown(i, v))} r={4.5} fill={colOf(i)} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${(active * spacing).toFixed(1)} ${unit}`}
                    </text>
                    {rows.map(({ i, v }, k) => (
                      <g key={i}>
                        <circle cx={tx + 17} cy={ty + 38 + k * 20} r={4} fill={colOf(i)} />
                        <text x={tx + 28} y={ty + 38 + k * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {channels[i].name}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + k * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v.toFixed(0)}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {channels.map((c, i) => (
            <span
              key={c.name}
              onPointerEnter={() => setHover({ i: null, c: i })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeC != null && activeC !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeC === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {c.name}
              <span className="text-muted-foreground tabular-nums">{`${fmtV(ranges[i][0])} to ${fmtV(ranges[i][1])}`}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { LineProfile, type LineProfileProps }
