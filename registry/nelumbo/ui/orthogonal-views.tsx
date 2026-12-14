"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Orthogonal Views
 *
 * A z-stack cut three ways through one point: the XY plane large, the YZ
 * plane to its right and the XZ plane beneath, each at its true physical
 * proportions, the crosshair shared, in the family's language:
 *
 * - Channels in their hues (brightened to lights on black), added together.
 * - Clicking or dragging in any view moves the point the three cut through;
 *   the arrows move it in x and y and Page Up and Down change the plane.
 * - The crosshair's position in pills (x, y in the unit, plane and z), a
 *   scale bar on the XY view; `onActiveChange` gets the point.
 *
 *   <OrthogonalViews width={128} height={128} depth={30} pixelSize={0.52} zStep={0.58} channels={[{ name: "Nuclei", data, color: "pink" }]} />
 *
 * Channel data are z-major: index = (z × height + y) × width + x.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["pink", "green", "blue", "amber"]

export type StackChannel = { name: string; data: ArrayLike<number>; color?: Color; /** Display range; defaults to the data's 0 to max. */ range?: [number, number] }
export type OrthoPoint = { x: number; y: number; z: number }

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
  const r = [d[0], d[1], d[2]]
  const max = Math.max(...r)
  const min = Math.min(...r)
  if (!max) return [255, 255, 255]
  const sat = Math.max((max - min) / max, 0.85)
  return r.map((v) => Math.round(255 * (1 - sat + sat * (max === min ? 1 : (v - min) / (max - min))))) as [number, number, number]
}

type OrthogonalViewsProps = Omit<React.ComponentProps<"div">, "children"> & {
  width: number
  height: number
  depth: number
  channels: StackChannel[]
  /** Lateral pixel size and z step, in `unit`. */
  pixelSize?: number
  zStep?: number
  unit?: string
  point?: OrthoPoint
  onPointChange?: (point: OrthoPoint) => void
  /** Most width the three views take, px. */
  maxWidth?: number
}

function OrthogonalViews({
  width,
  height,
  depth,
  channels,
  pixelSize = 1,
  zStep = 1,
  unit = "µm",
  point: pointProp,
  onPointChange,
  maxWidth = 640,
  className,
  "aria-label": ariaLabel,
  ...props
}: OrthogonalViewsProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const [boxW, setBoxW] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBoxW(Math.round(e.contentRect.width)))
    ro.observe(el)
    setBoxW(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const [own, setOwn] = React.useState<OrthoPoint>({ x: Math.floor(width / 2), y: Math.floor(height / 2), z: Math.floor(depth / 2) })
  const p = pointProp ?? own
  const setP = (q: OrthoPoint) => {
    const c = { x: Math.max(0, Math.min(width - 1, q.x)), y: Math.max(0, Math.min(height - 1, q.y)), z: Math.max(0, Math.min(depth - 1, q.z)) }
    if (!pointProp) setOwn(c)
    onPointChange?.(c)
  }

  // physical sizes: x and y in pixelSize, z in zStep; the three views share one scale
  const GAP = 10
  const W = Math.min(boxW, maxWidth)
  const physW = width * pixelSize
  const physH = height * pixelSize
  const physD = depth * zStep
  const k = (W - GAP) / (physW + physD) // px per unit
  const xyW = physW * k
  const xyH = physH * k
  const dz = physD * k
  const total = xyH + GAP + dz

  const xy = React.useRef<HTMLCanvasElement>(null)
  const yz = React.useRef<HTMLCanvasElement>(null)
  const xz = React.useRef<HTMLCanvasElement>(null)
  const colors = React.useRef<[number, number, number][]>([])
  const ranges = React.useMemo(
    () =>
      channels.map((c) => {
        if (c.range) return c.range
        let m = 0
        for (let i = 0; i < c.data.length; i++) if (c.data[i] > m) m = c.data[i]
        return [0, m] as [number, number]
      }),
    [channels]
  )
  React.useEffect(() => {
    if (!wrap.current || !W) return
    colors.current = channels.map((c, i) => rgbOf(`var(--${c.color ?? HUES[i % HUES.length]})`, wrap.current!))
    const paint = (cv: HTMLCanvasElement | null, w: number, h: number, index: (i: number, j: number) => number) => {
      if (!cv) return
      cv.width = w
      cv.height = h
      const g = cv.getContext("2d")!
      const img = g.createImageData(w, h)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const at = index(i, j)
          let r = 0
          let gg = 0
          let b = 0
          channels.forEach((c, ci) => {
            const [lo, hi] = ranges[ci]
            const t = Math.max(0, Math.min(1, (c.data[at] - lo) / (hi - lo || 1)))
            const col = colors.current[ci]
            r += col[0] * t
            gg += col[1] * t
            b += col[2] * t
          })
          const o = (j * w + i) * 4
          img.data[o] = Math.min(255, r)
          img.data[o + 1] = Math.min(255, gg)
          img.data[o + 2] = Math.min(255, b)
          img.data[o + 3] = 255
        }
      g.putImageData(img, 0, 0)
    }
    paint(xy.current, width, height, (i, j) => (p.z * height + j) * width + i)
    paint(yz.current, depth, height, (i, j) => (i * height + j) * width + p.x) // z across, y down
    paint(xz.current, width, depth, (i, j) => (j * height + p.y) * width + i) // x across, z down
  }, [channels, ranges, p.x, p.y, p.z, width, height, depth, W])

  const drag = React.useRef<"xy" | "yz" | "xz" | null>(null)
  const pick = (view: "xy" | "yz" | "xz", ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (view === "xy") setP({ ...p, x: Math.floor((mx / xyW) * width), y: Math.floor((my / xyH) * height) })
    if (view === "yz") setP({ ...p, z: Math.floor(((mx - xyW - GAP) / dz) * depth), y: Math.floor((my / xyH) * height) })
    if (view === "xz") setP({ ...p, x: Math.floor((mx / xyW) * width), z: Math.floor(((my - xyH - GAP) / dz) * depth) })
  }
  const viewAt = (ev: React.PointerEvent): "xy" | "yz" | "xz" | null => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx <= xyW && my <= xyH) return "xy"
    if (mx >= xyW + GAP && my <= xyH) return "yz"
    if (mx <= xyW && my >= xyH + GAP) return "xz"
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const d = ev.shiftKey ? 10 : 1
    const moves: Record<string, Partial<OrthoPoint>> = {
      ArrowLeft: { x: p.x - d },
      ArrowRight: { x: p.x + d },
      ArrowUp: { y: p.y - d },
      ArrowDown: { y: p.y + d },
      PageUp: { z: p.z - 1 },
      PageDown: { z: p.z + 1 },
    }
    const m = moves[ev.key]
    if (!m) return
    ev.preventDefault()
    setP({ ...p, ...m })
  }

  const cx = ((p.x + 0.5) / width) * xyW
  const cy = ((p.y + 0.5) / height) * xyH
  const cz = ((p.z + 0.5) / depth) * dz
  const barTarget = physW / 5
  const p10 = 10 ** Math.floor(Math.log10(barTarget))
  const bar = [1, 2, 5, 10].map((m) => m * p10).reduce((a, b) => (Math.abs(b - barTarget) < Math.abs(a - barTarget) ? b : a))
  const label =
    ariaLabel ??
    `Orthogonal views of a ${width} by ${height} by ${depth} stack, ${channels.map((c) => c.name).join(" and ")}, cut through x ${(p.x * pixelSize).toFixed(1)}, y ${(p.y * pixelSize).toFixed(1)}, z ${(p.z * zStep).toFixed(1)} ${unit}`
  const view = (ref: React.RefObject<HTMLCanvasElement | null>, left: number, top: number, w: number, h: number, name: string) => (
    <div className="absolute overflow-hidden rounded-xl bg-black" style={{ left, top, width: w, height: h }}>
      <canvas ref={ref} className="h-full w-full" style={{ imageRendering: "pixelated" }} />
      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[0.6875rem] font-[600] text-white backdrop-blur">{name}</span>
    </div>
  )
  const line = "pointer-events-none absolute bg-white/70"

  return (
    <div data-slot="orthogonal-views" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuetext={`x ${(p.x * pixelSize).toFixed(1)}, y ${(p.y * pixelSize).toFixed(1)}, z ${(p.z * zStep).toFixed(1)} ${unit}`}
        aria-valuenow={p.z}
        aria-valuemin={0}
        aria-valuemax={depth - 1}
        className="relative w-full cursor-crosshair touch-none select-none rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        style={{ height: total || 200 }}
        onKeyDown={onKeyDown}
        onPointerDown={(ev) => {
          const v = viewAt(ev)
          if (!v) return
          ;(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId)
          drag.current = v
          pick(v, ev)
        }}
        onPointerMove={(ev) => drag.current && pick(drag.current, ev)}
        onPointerUp={() => (drag.current = null)}
      >
        {W > 0 && (
          <>
            {view(xy, 0, 0, xyW, xyH, `XY, z ${(p.z * zStep).toFixed(1)}`)}
            {view(yz, xyW + GAP, 0, dz, xyH, "YZ")}
            {view(xz, 0, xyH + GAP, xyW, dz, "XZ")}
            <span className={line} style={{ left: cx, top: 0, width: 1, height: xyH }} />
            <span className={line} style={{ left: 0, top: cy, width: xyW, height: 1 }} />
            <span className={line} style={{ left: xyW + GAP, top: cy, width: dz, height: 1 }} />
            <span className={line} style={{ left: xyW + GAP + cz, top: 0, width: 1, height: xyH }} />
            <span className={line} style={{ left: cx, top: xyH + GAP, width: 1, height: dz }} />
            <span className={line} style={{ left: 0, top: xyH + GAP + cz, width: xyW, height: 1 }} />
            <div className="pointer-events-none absolute flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 backdrop-blur" style={{ left: 10, top: xyH - 40 }}>
              <span className="h-1 rounded-full bg-white" style={{ width: bar * k }} />
              <span className="text-[0.75rem] font-[600] tabular-nums text-white">{`${bar} ${unit}`}</span>
            </div>
            <div className="absolute flex flex-col gap-1.5 text-[0.75rem]" style={{ left: xyW + GAP + 4, top: xyH + GAP + 2 }}>
              {[
                ["x", (p.x * pixelSize).toFixed(1)],
                ["y", (p.y * pixelSize).toFixed(1)],
                ["z", (p.z * zStep).toFixed(1)],
              ].map(([k2, v]) => (
                <span key={k2} className="inline-flex h-6 w-fit items-center gap-1.5 rounded-full bg-surface-container px-2.5 tabular-nums text-foreground">
                  <span className="text-muted-foreground">{k2}</span>
                  {`${v} ${unit}`}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {channels.map((c, i) => {
          const hue = `var(--${c.color ?? HUES[i % HUES.length]})`
          return (
            <span key={c.name} className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 14%, transparent)` }}>
              <span className="size-2.5 rounded-full" style={{ background: hue }} />
              {c.name}
            </span>
          )
        })}
        <span className="inline-flex h-7 items-center rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
          {`Plane ${p.z + 1} of ${depth}, Page Up and Down to move`}
        </span>
      </div>
    </div>
  )
}

export { OrthogonalViews, type OrthogonalViewsProps }
