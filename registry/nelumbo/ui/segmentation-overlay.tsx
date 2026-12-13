"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Segmentation Overlay
 *
 * Objects found in an image, outlined over it, beside a plot of what was
 * measured on each, the two linked, in the chart family's language:
 *
 * - The image with every object's outline in one hue and a pale fill;
 *   objects cut by the image's edge are dashed and their dots hollow, since
 *   their measurements are of a part.
 * - Beside it each object as a dot of one measurement against another, the
 *   value axis on the right, no grid.
 * - Pointing at an outline or a dot lights both and lists the object's
 *   measurements; `selectable` walks the objects with the arrows and
 *   `onActiveChange` gets the one in focus. `highlight` picks objects out
 *   in a second hue, with a chip naming them.
 *
 *   <SegmentationOverlay image={{ src: "/cells.png", width: 256, height: 256 }} objects={nuclei} x="area" y="intensity" />
 *
 * Helpers: `measureOutline` (area, perimeter and circularity of a polygon).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SegmentedObject = {
  id: number
  /** Polygon in the image's pixels, [x, y] each. */
  outline: [number, number][]
  /** Measurements by name. */
  values: Record<string, number>
  /** Cut by the image's edge. */
  edge?: boolean
}
export type Measure = { key: string; label: string; unit?: string; digits?: number }
export type SegmentationFocus = { id: number; values: Record<string, number>; edge: boolean } | null

/** Area (shoelace), perimeter and circularity (4πA/P², 1 for a circle) of a polygon, scaled by `pixelSize`. */
export function measureOutline(outline: [number, number][], pixelSize = 1) {
  let a = 0
  let p = 0
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i]
    const [x1, y1] = outline[(i + 1) % outline.length]
    a += x0 * y1 - x1 * y0
    p += Math.hypot(x1 - x0, y1 - y0)
  }
  const area = (Math.abs(a) / 2) * pixelSize * pixelSize
  const perimeter = p * pixelSize
  return { area, perimeter, circularity: perimeter ? Math.min(1, (4 * Math.PI * area) / (perimeter * perimeter)) : 0 }
}

type SegmentationOverlayProps = Omit<React.ComponentProps<"div">, "children"> & {
  image: { src: string; width: number; height: number; alt?: string }
  objects: SegmentedObject[]
  x: Measure
  y: Measure
  /** Further measurements listed when an object is in focus. */
  more?: Measure[]
  color?: Color
  highlight?: { ids: number[]; label: string; color?: Color }
  /** Draw each object's number at its centre. */
  numbers?: boolean
  imageSize?: number
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: SegmentationFocus) => void
}

function SegmentationOverlay({
  image,
  objects,
  x: mx,
  y: my,
  more = [],
  color = "cyan",
  highlight,
  numbers = false,
  imageSize = 340,
  height = 300,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SegmentationOverlayProps) {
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
  const hiHue = `var(--${highlight?.color ?? "amber"})`
  const isHi = (id: number) => highlight?.ids.includes(id) ?? false
  const hueOf = (id: number) => (isHi(id) ? hiHue : hue)

  // image left when there is room for the plot beside it, else above
  const sideBySide = width >= imageSize + 320
  const imgW = Math.min(imageSize, width)
  const imgH = (imgW * image.height) / image.width
  const s = imgW / image.width
  const plotX = sideBySide ? imgW + 32 : 0
  const plotY = sideBySide ? 0 : imgH + 24
  const PAD = { l: 8, r: 56, t: 26, b: 44 }
  const pw = Math.max(80, width - plotX - PAD.l - PAD.r)
  const ph = sideBySide ? Math.max(height, imgH) - PAD.t - PAD.b : height
  const total = sideBySide ? Math.max(imgH, PAD.t + ph + PAD.b) : plotY + PAD.t + ph + PAD.b

  const nice = (lo: number, hi: number) => {
    const span = hi - lo || 1
    const step = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(span / 4))).find((st) => span / st <= 5) ?? span / 4
    const a = Math.floor(lo / step) * step
    const b = Math.ceil(hi / step) * step
    const ticks: number[] = []
    for (let v = a; v <= b + step * 1e-6; v += step) ticks.push(+v.toPrecision(8))
    return { a, b, ticks }
  }
  const xs = objects.map((o) => o.values[mx.key])
  const ys = objects.map((o) => o.values[my.key])
  const X = nice(Math.min(0, ...xs), Math.max(...xs))
  const Y = nice(Math.min(...ys) * 0.9, Math.max(...ys))
  const px = (v: number) => plotX + PAD.l + ((v - X.a) / (X.b - X.a || 1)) * pw
  const py = (v: number) => plotY + PAD.t + ph - ((v - Y.a) / (Y.b - Y.a || 1)) * ph

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const order = React.useMemo(() => objects.map((_, i) => i).sort((a, b) => objects[a].values[mx.key] - objects[b].values[mx.key]), [objects, mx.key])
  const active = hover ?? (focused && selectable ? order[cursor] : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    const o = objects[active]
    cb.current?.({ id: o.id, values: o.values, edge: !!o.edge })
  }, [active, objects])

  const centroid = (o: SegmentedObject) => {
    let cx = 0
    let cy = 0
    for (const [a, b] of o.outline) {
      cx += a
      cy += b
    }
    return [cx / o.outline.length, cy / o.outline.length] as const
  }
  const inside = (o: SegmentedObject, ix: number, iy: number) => {
    let c = false
    const p = o.outline
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if (p[i][1] > iy !== p[j][1] > iy && ix < ((p[j][0] - p[i][0]) * (iy - p[i][1])) / (p[j][1] - p[i][1] || 1e-9) + p[i][0]) c = !c
    }
    return c
  }
  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const ex = ev.clientX - r.left
    const ey = ev.clientY - r.top
    if (ex < imgW && ey < imgH) {
      const hit = objects.findIndex((o) => inside(o, ex / s, ey / s))
      return hit < 0 ? null : hit
    }
    let best = -1
    let bd = 18
    objects.forEach((o, i) => {
      const d = Math.hypot(px(o.values[mx.key]) - ex, py(o.values[my.key]) - ey)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best < 0 ? null : best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") j = Math.min(objects.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(order[j])
  }

  const fmtM = (m: Measure, v: number) => `${v.toFixed(m.digits ?? (Math.abs(v) >= 100 ? 0 : 1))}${m.unit ? ` ${m.unit}` : ""}`
  const fmtTick = (v: number) => (Math.abs(v) >= 10000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toPrecision(4)}`)
  const whole = objects.filter((o) => !o.edge)
  const label =
    ariaLabel ??
    `${objects.length} objects (${whole.length} whole) outlined over the image, ${mx.label} against ${my.label}${highlight ? `; ${highlight.label}: ${highlight.ids.length}` : ""}`

  return (
    <div data-slot="segmentation-overlay" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, objects.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                active != null
                  ? `Object ${objects[active].id}: ${[mx, my, ...more].map((m) => `${m.label} ${fmtM(m, objects[active].values[m.key])}`).join(", ")}${objects[active].edge ? ", cut by the edge" : ""}`
                  : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h)
                if (h != null) setCursor(order.indexOf(h))
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image.src}
            alt={image.alt ?? ""}
            draggable={false}
            className="absolute left-0 top-0 rounded-2xl"
            style={{ width: imgW, height: imgH, imageRendering: s >= 2 ? "pixelated" : "auto" }}
          />
        )}
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              <clipPath id="seg-image">
                <rect x={0} y={0} width={imgW} height={imgH} rx={16} />
              </clipPath>
            </defs>
            <g clipPath="url(#seg-image)">
              {active != null && <rect x={0} y={0} width={imgW} height={imgH} fill="black" opacity={0.35} />}
              {objects.map((o, i) => {
                const on = active === i
                const d = o.outline.map(([a, b], k) => `${k ? "L" : "M"}${(a * s).toFixed(1)} ${(b * s).toFixed(1)}`).join("") + "Z"
                return (
                  <path
                    key={o.id}
                    d={d}
                    fill={`color-mix(in oklab, ${hueOf(o.id)} ${on ? 38 : 14}%, transparent)`}
                    stroke={hueOf(o.id)}
                    strokeWidth={on ? 2.5 : 1.5}
                    strokeDasharray={o.edge ? "4 3" : undefined}
                    strokeLinejoin="round"
                    opacity={active != null && !on ? 0.55 : 1}
                  />
                )
              })}
              {numbers &&
                objects.map((o) => {
                  const [cx, cy] = centroid(o)
                  return (
                    <text key={o.id} x={cx * s} y={cy * s} dy="0.35em" textAnchor="middle" className="text-[0.6875rem] font-[700] tabular-nums" fill="white" stroke="black" strokeOpacity={0.5} strokeWidth={2.5} paintOrder="stroke">
                      {o.id}
                    </text>
                  )
                })}
            </g>
            <text x={plotX + PAD.l} y={plotY + PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
              {`${my.label}${my.unit ? ` (${my.unit})` : ""}`}
            </text>
            {Y.ticks.map((v) => (
              <text key={v} x={plotX + PAD.l + pw + 10} y={py(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmtTick(v)}
              </text>
            ))}
            <line x1={plotX + PAD.l} x2={plotX + PAD.l + pw} y1={py(Y.a)} y2={py(Y.a)} stroke="var(--outline)" />
            {X.ticks.map((v) => (
              <g key={v}>
                <line x1={px(v)} x2={px(v)} y1={py(Y.a)} y2={py(Y.a) + 5} stroke="var(--outline)" />
                <text x={px(v)} y={py(Y.a) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {fmtTick(v)}
                </text>
              </g>
            ))}
            <text x={plotX + PAD.l + pw} y={py(Y.a) + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`${mx.label}${mx.unit ? ` (${mx.unit})` : ""}`}
            </text>
            {objects.map((o, i) => {
              const on = active === i
              const cx = px(o.values[mx.key])
              const cy = py(o.values[my.key])
              return (
                <circle
                  key={o.id}
                  cx={cx}
                  cy={cy}
                  r={on ? 8 : 6}
                  fill={o.edge ? "var(--background)" : hueOf(o.id)}
                  stroke={hueOf(o.id)}
                  strokeWidth={o.edge ? 2 : 1.5}
                  opacity={active != null && !on ? 0.4 : 1}
                />
              )
            })}
            {active != null &&
              (() => {
                const o = objects[active]
                const rows = [mx, my, ...more]
                const tw = 196
                const th = 30 + rows.length * 20 + (o.edge ? 20 : 0)
                const cx = px(o.values[mx.key])
                const cy = py(o.values[my.key])
                const tx = cx + 14 + tw > plotX + PAD.l + pw ? cx - 14 - tw : cx + 14
                const ty = Math.max(0, Math.min(total - th, cy - th / 2))
                return (
                  <g>
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {`Object ${o.id}${isHi(o.id) && highlight ? `, ${highlight.label.toLowerCase()}` : ""}`}
                    </text>
                    {rows.map((m, k) => (
                      <g key={m.key}>
                        <text x={tx + 12} y={ty + 38 + k * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {m.label}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + k * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {fmtM(m, o.values[m.key])}
                        </text>
                      </g>
                    ))}
                    {o.edge && (
                      <text x={tx + 12} y={ty + 38 + rows.length * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)" opacity={0.7}>
                        Cut by the edge
                      </text>
                    )}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 14%, transparent)` }}>
          <span className="size-2.5 rounded-full" style={{ background: hue }} />
          {`${whole.length} whole`}
        </span>
        {objects.length > whole.length && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hue} 7%, transparent)` }}>
            <span className="size-2.5 rounded-full" style={{ boxShadow: `inset 0 0 0 2px ${hue}` }} />
            {`${objects.length - whole.length} cut by the edge`}
          </span>
        )}
        {highlight && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${hiHue} 16%, transparent)` }}>
            <span className="size-2.5 rounded-full" style={{ background: hiHue }} />
            {`${highlight.label} ${highlight.ids.length}`}
          </span>
        )}
      </div>
    </div>
  )
}

export { SegmentationOverlay, type SegmentationOverlayProps }
