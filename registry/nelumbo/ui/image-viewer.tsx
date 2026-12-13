"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Icon } from "@/registry/nelumbo/ui/icon"
import { Slider } from "@/registry/nelumbo/ui/slider"

/**
 * Nelumbo Image Viewer
 *
 * A multichannel fluorescence image, the view the other imaging plots hang
 * off, in the family's language:
 *
 * - Each channel in its own hue (brightened to a light on black), added together on black, each stretched
 *   between its own display range (the contrast), drawn from the raw values
 *   so nothing is lost to an 8-bit copy.
 * - A scale bar in a pill at the foot, sized to a round length; zoom with the
 *   wheel, a pinch or the buttons, pan by dragging, double-click to fit.
 * - Pointing at a pixel says where it is and every channel's value there.
 * - Below, a row per channel: a chip that shows or hides it and a range
 *   slider for its contrast, with "Auto" (0.35% saturated, as ImageJ does).
 *   `ranges` and `onRangesChange` make the contrast controlled, so an
 *   Intensity Histogram can drive it.
 *
 *   <ImageViewer width={256} height={256} pixelSize={0.26} channels={[{ name: "Nuclei", data: nuclei, color: "pink" }]} />
 *
 * Helpers: `autoRange` (a channel's display range with a share of pixels
 * saturated at each end).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["pink", "green", "blue", "amber"]

export type ImageChannel = {
  name: string
  /** Row-major, width × height values. */
  data: ArrayLike<number>
  color?: Color
  /** Largest value the detector can give (4095 for 12-bit, 65535 for 16-bit); the slider's end. Defaults to the data's maximum. */
  max?: number
}
export type ImageFocus = { x: number; y: number; values: { name: string; value: number }[] } | null

/** The display range that leaves `saturated` of the pixels (split between both ends) clipped. */
export function autoRange(data: ArrayLike<number>, saturated = 0.0035): [number, number] {
  const n = data.length
  let max = 0
  for (let i = 0; i < n; i++) if (data[i] > max) max = data[i]
  const bins = 4096
  const counts = new Uint32Array(bins)
  for (let i = 0; i < n; i++) counts[Math.min(bins - 1, Math.floor((data[i] / (max || 1)) * bins))]++
  const cut = (n * saturated) / 2
  let lo = 0
  let s = 0
  while (lo < bins - 1 && s + counts[lo] <= cut) s += counts[lo++]
  let hi = bins - 1
  s = 0
  while (hi > lo && s + counts[hi] <= cut) s += counts[hi--]
  return [Math.round((lo / bins) * max), Math.round(((hi + 1) / bins) * max)]
}

// a CSS colour as RGB, by painting one pixel (fillStyle can hand back oklab strings)
function rgbOf(css: string, el: HTMLElement): [number, number, number] {
  const probe = document.createElement("span")
  probe.style.color = css
  el.appendChild(probe)
  const value = getComputedStyle(probe).color
  probe.remove()
  const c = document.createElement("canvas")
  c.width = c.height = 1
  const g = c.getContext("2d")!
  g.fillStyle = value
  g.fillRect(0, 0, 1, 1)
  const d = g.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

// a light on black wants its hue at full brightness and nearly full
// saturation; the theme's soft tones (pale in dark mode) would look washed out
function asLight([r, g, b]: [number, number, number]): [number, number, number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max === 0) return [255, 255, 255]
  const sat = Math.max((max - min) / max, 0.85)
  return [r, g, b].map((c) => {
    const t = max === min ? 1 : (c - min) / (max - min)
    return Math.round(255 * (1 - sat + sat * t))
  }) as [number, number, number]
}

const niceLength = (target: number) => {
  const p = 10 ** Math.floor(Math.log10(target))
  return [1, 2, 5, 10].map((m) => m * p).reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a))
}

type ImageViewerProps = Omit<React.ComponentProps<"div">, "children"> & {
  width: number
  height: number
  channels: ImageChannel[]
  /** Size of a pixel in `unit`; without it there is no scale bar. */
  pixelSize?: number
  unit?: string
  /** Display ranges, one per channel. Uncontrolled, they start at autoRange. */
  ranges?: [number, number][]
  onRangesChange?: (ranges: [number, number][]) => void
  /** Channels shown. Uncontrolled, all. */
  visible?: boolean[]
  onVisibleChange?: (visible: boolean[]) => void
  /** Most height the image takes, px. */
  maxHeight?: number
  /** The channel rows beneath. */
  controls?: boolean
  onActiveChange?: (focus: ImageFocus) => void
  alt?: string
}

function ImageViewer({
  width,
  height,
  channels,
  pixelSize,
  unit = "µm",
  ranges: rangesProp,
  onRangesChange,
  visible: visibleProp,
  onVisibleChange,
  maxHeight = 520,
  controls = true,
  onActiveChange,
  alt,
  className,
  ...props
}: ImageViewerProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [boxW, setBoxW] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBoxW(Math.round(e.contentRect.width)))
    ro.observe(el)
    setBoxW(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const autos = React.useMemo(() => channels.map((c) => autoRange(c.data)), [channels])
  const tops = React.useMemo(
    () =>
      channels.map((c) => {
        if (c.max) return c.max
        let m = 0
        for (let i = 0; i < c.data.length; i++) if (c.data[i] > m) m = c.data[i]
        return m
      }),
    [channels]
  )
  const [ownRanges, setOwnRanges] = React.useState<[number, number][] | null>(null)
  const ranges = rangesProp ?? ownRanges ?? autos
  const setRanges = (r: [number, number][]) => {
    if (!rangesProp) setOwnRanges(r)
    onRangesChange?.(r)
  }
  const [ownVisible, setOwnVisible] = React.useState<boolean[] | null>(null)
  const visible = visibleProp ?? ownVisible ?? channels.map(() => true)
  const setVisible = (v: boolean[]) => {
    if (!visibleProp) setOwnVisible(v)
    onVisibleChange?.(v)
  }

  // paint the composite at the image's own resolution
  React.useEffect(() => {
    const cv = canvas.current
    if (!cv || !wrap.current) return
    const g = cv.getContext("2d")!
    const img = g.createImageData(width, height)
    const out = img.data
    const acc = new Float32Array(width * height * 3)
    channels.forEach((c, k) => {
      if (!visible[k]) return
      const [r, gg, b] = asLight(rgbOf(`var(--${c.color ?? HUES[k % HUES.length]})`, wrap.current!))
      const [lo, hi] = ranges[k] ?? autos[k]
      const span = hi - lo || 1
      for (let i = 0; i < width * height; i++) {
        const t = Math.max(0, Math.min(1, (c.data[i] - lo) / span))
        acc[i * 3] += r * t
        acc[i * 3 + 1] += gg * t
        acc[i * 3 + 2] += b * t
      }
    })
    for (let i = 0; i < width * height; i++) {
      out[i * 4] = Math.min(255, acc[i * 3])
      out[i * 4 + 1] = Math.min(255, acc[i * 3 + 1])
      out[i * 4 + 2] = Math.min(255, acc[i * 3 + 2])
      out[i * 4 + 3] = 255
    }
    g.putImageData(img, 0, 0)
  }, [channels, ranges, visible, width, height, autos])

  // the image fits the box; zoom and pan on top of that
  const fit = Math.min(boxW / width, maxHeight / height) || 1
  const viewW = Math.round(width * fit)
  const viewH = Math.round(height * fit)
  const [view, setView] = React.useState({ k: 1, x: 0, y: 0 })
  const clamp = (v: { k: number; x: number; y: number }) => {
    const k = Math.max(1, Math.min(32, v.k))
    return { k, x: Math.min(0, Math.max(viewW - viewW * k, v.x)), y: Math.min(0, Math.max(viewH - viewH * k, v.y)) }
  }
  const zoomAt = (factor: number, cx = viewW / 2, cy = viewH / 2) =>
    setView((v) => {
      const k = Math.max(1, Math.min(32, v.k * factor))
      return clamp({ k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k })
    })
  const stage = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = stage.current
    if (!el) return
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-ev.deltaY * 0.0025), ev.clientX - r.left, ev.clientY - r.top)
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewW, viewH])

  const drag = React.useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null)
  const pointers = React.useRef(new Map<number, { x: number; y: number }>())
  const pinch = React.useRef<number | null>(null)
  const [hover, setHover] = React.useState<{ x: number; y: number; sx: number; sy: number } | null>(null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (!hover) return cb.current?.(null)
    const i = hover.y * width + hover.x
    cb.current?.({ x: hover.x, y: hover.y, values: channels.map((c) => ({ name: c.name, value: c.data[i] })) })
  }, [hover, channels, width])

  const pixelAt = (sx: number, sy: number) => {
    const x = Math.floor(((sx - view.x) / (viewW * view.k)) * width)
    const y = Math.floor(((sy - view.y) / (viewH * view.k)) * height)
    return x >= 0 && y >= 0 && x < width && y < height ? { x, y } : null
  }

  const shownPx = (viewW * view.k) / width // screen px per image pixel
  const bar = pixelSize ? niceLength((viewW / 5 / shownPx) * pixelSize) : 0
  const barPx = pixelSize ? (bar / pixelSize) * shownPx : 0
  const label =
    alt ??
    `${width} by ${height} image, ${channels.length} channel${channels.length === 1 ? "" : "s"}: ${channels.map((c) => c.name).join(", ")}${pixelSize ? `, ${(width * pixelSize).toFixed(0)} ${unit} across` : ""}`
  const fmt = (v: number) => (v >= 10000 ? `${+(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString("en-US"))

  return (
    <div data-slot="image-viewer" className={cn("grid w-full gap-4", className)} {...props}>
      <div ref={wrap} className="w-full">
        <div
          ref={stage}
          role="img"
          aria-label={label}
          className="relative touch-none select-none overflow-hidden rounded-2xl bg-black"
          style={{ width: viewW || "100%", height: viewH || 240, cursor: view.k > 1 ? (drag.current ? "grabbing" : "grab") : "crosshair" }}
          onPointerDown={(ev) => {
            ;(ev.target as HTMLElement).setPointerCapture?.(ev.pointerId)
            pointers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
            drag.current = { x: ev.clientX, y: ev.clientY, vx: view.x, vy: view.y, moved: false }
            if (pointers.current.size === 2) {
              const [a, b] = [...pointers.current.values()]
              pinch.current = Math.hypot(a.x - b.x, a.y - b.y)
            }
          }}
          onPointerMove={(ev) => {
            const r = stage.current!.getBoundingClientRect()
            const sx = ev.clientX - r.left
            const sy = ev.clientY - r.top
            if (pointers.current.has(ev.pointerId)) pointers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
            if (pointers.current.size === 2 && pinch.current) {
              const [a, b] = [...pointers.current.values()]
              const d = Math.hypot(a.x - b.x, a.y - b.y)
              zoomAt(d / pinch.current, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
              pinch.current = d
              return
            }
            const d = drag.current
            if (d && ev.buttons) {
              if (Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) > 3) d.moved = true
              setView((v) => clamp({ k: v.k, x: d.vx + ev.clientX - d.x, y: d.vy + ev.clientY - d.y }))
              setHover(null)
              return
            }
            const p = pixelAt(sx, sy)
            setHover(p ? { ...p, sx, sy } : null)
          }}
          onPointerUp={(ev) => {
            pointers.current.delete(ev.pointerId)
            if (pointers.current.size < 2) pinch.current = null
            drag.current = null
          }}
          onPointerLeave={() => setHover(null)}
          onDoubleClick={() => setView({ k: 1, x: 0, y: 0 })}
        >
          <canvas
            ref={canvas}
            width={width}
            height={height}
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: viewW,
              height: viewH,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
              imageRendering: shownPx >= 3 ? "pixelated" : "auto",
            }}
          />
          {hover &&
            shownPx >= 6 &&
            (() => {
              const s = shownPx
              return (
                <div
                  aria-hidden
                  className="pointer-events-none absolute rounded-[3px] ring-2 ring-white"
                  style={{ left: view.x + hover.x * s, top: view.y + hover.y * s, width: s, height: s }}
                />
              )
            })()}
          {pixelSize && barPx > 0 && (
            <div aria-hidden className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/55 py-1.5 pl-3 pr-3 backdrop-blur">
              <span className="h-1 rounded-full bg-white" style={{ width: barPx }} />
              <span className="text-[0.75rem] font-[600] tabular-nums text-white">{`${bar} ${unit}`}</span>
            </div>
          )}
          <div className="absolute right-3 top-3 flex flex-col gap-1 rounded-full bg-black/55 p-1 backdrop-blur">
            {(
              [
                ["add", "Zoom in", () => zoomAt(1.6)],
                ["remove", "Zoom out", () => zoomAt(1 / 1.6)],
                ["fit_screen", "Fit", () => setView({ k: 1, x: 0, y: 0 })],
              ] as const
            ).map(([icon, name, run]) => (
              <button
                key={icon}
                type="button"
                aria-label={name}
                title={name}
                onPointerDown={(ev) => ev.stopPropagation()}
                onDoubleClick={(ev) => ev.stopPropagation()}
                onClick={run}
                disabled={(icon === "remove" || icon === "fit_screen") && view.k === 1}
                className="grid size-8 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-35"
              >
                <Icon name={icon} className="[--icon-size:18px]" />
              </button>
            ))}
          </div>
          {view.k > 1 && (
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[0.75rem] font-[600] tabular-nums text-white backdrop-blur">
              {`${view.k.toFixed(view.k < 10 ? 1 : 0)}×`}
            </span>
          )}
          {hover &&
            (() => {
              const tw = 172
              const th = 30 + channels.length * 20
              const left = hover.sx + 16 + tw > viewW ? hover.sx - 16 - tw : hover.sx + 16
              const top = Math.max(8, Math.min(viewH - th - 8, hover.sy - th / 2))
              return (
                <div aria-hidden className="pointer-events-none absolute rounded-xl bg-inverse-surface px-3 py-2 text-inverse-foreground shadow-sm" style={{ left, top, width: tw }}>
                  <div className="text-[0.75rem] font-[600] tabular-nums">
                    {pixelSize ? `${(hover.x * pixelSize).toFixed(1)}, ${(hover.y * pixelSize).toFixed(1)} ${unit}` : `${hover.x}, ${hover.y}`}
                  </div>
                  {channels.map((c, k) => (
                    <div key={c.name} className={cn("mt-1 flex items-center gap-2 text-[0.75rem]", !visible[k] && "opacity-50")}>
                      <span className="size-2 rounded-full" style={{ background: `var(--${c.color ?? HUES[k % HUES.length]})` }} />
                      <span className="flex-1">{c.name}</span>
                      <span className="font-[600] tabular-nums">{fmt(c.data[hover.y * width + hover.x])}</span>
                    </div>
                  ))}
                </div>
              )
            })()}
        </div>
      </div>
      {controls && (
        <div className="grid gap-1.5" style={{ maxWidth: Math.max(viewW, 320) }}>
          {channels.map((c, k) => {
            const hue = `var(--${c.color ?? HUES[k % HUES.length]})`
            const [lo, hi] = ranges[k] ?? autos[k]
            return (
              <div key={c.name} className="flex items-center gap-3" data-color="dynamic" style={{ ["--tone" as string]: hue, ["--tone-foreground" as string]: "var(--background)" }}>
                <button
                  type="button"
                  aria-pressed={visible[k]}
                  onClick={() => setVisible(visible.map((v, j) => (j === k ? !v : v)))}
                  className={cn(
                    "inline-flex h-7 w-32 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity focus-visible:outline-2 focus-visible:outline-ring",
                    !visible[k] && "opacity-50"
                  )}
                  style={{ background: `color-mix(in oklab, ${hue} ${visible[k] ? 18 : 6}%, transparent)` }}
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: visible[k] ? hue : "transparent", boxShadow: `inset 0 0 0 1.5px ${hue}` }} />
                  <span className="truncate">{c.name}</span>
                </button>
                <Slider
                  aria-label={`${c.name} display range`}
                  className="min-w-0 flex-1"
                  min={0}
                  max={tops[k]}
                  step={1}
                  value={[lo, hi]}
                  minStepsBetweenThumbs={1}
                  onValueChange={(v) => setRanges(channels.map((_, j) => (j === k ? [v[0], v[1]] : (ranges[j] ?? autos[j]))))}
                  valueLabel
                  formatValue={fmt}
                />
                <span className="w-24 shrink-0 text-right text-[0.75rem] tabular-nums text-muted-foreground">{`${fmt(lo)} to ${fmt(hi)}`}</span>
                <button
                  type="button"
                  onClick={() => setRanges(channels.map((_, j) => (j === k ? autos[k] : (ranges[j] ?? autos[j]))))}
                  className="h-7 shrink-0 rounded-full px-2.5 text-[0.75rem] font-[500] text-foreground transition-colors hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Auto
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export { ImageViewer, type ImageViewerProps }
