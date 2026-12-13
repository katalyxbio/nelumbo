"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Plate Heatmap
 *
 * A microplate (96, 384 or any rows × columns) with a reading in every
 * well, laid out as it sits on the bench:
 *
 * - Wells are round, filled on a ramp from the surface through the hue's
 *   container tone to the hue itself, so a high reading is dark in light
 *   mode and saturated in dark mode; the value is written in the well when
 *   it fits. Rows are lettered and columns numbered around the plate.
 * - `layout` adds what each well holds (drug, organism, concentration);
 *   chips list each layer's values, and pointing at a chip lights the wells
 *   that hold it.
 * - Pointing at a well names it (`B7`) with its reading and its layout;
 *   `selectable` makes the plate one keyboard stop where the arrows move
 *   across rows and columns and `onActiveChange` gets the well.
 *
 *   <PlateHeatmap values={readings} layout={{ Drug: drugs, Bacteria: bacteria }} label="Killing (%)" />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type PlateFocus = { well: string; row: number; column: number; value: number | null; layout: Record<string, string | number> } | null

type PlateHeatmapProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Readings by row then column; null for an empty well. */
  values: (number | null)[][]
  /** What the wells hold, by layer name, laid out as values. */
  layout?: Record<string, (string | number)[][]>
  /** The reading's name, for the ramp. */
  label?: string
  color?: Color
  /** The ramp's ends. Default: the readings' extent. */
  domain?: [number, number]
  /** Write values in wells when they fit. Default true. */
  showValues?: boolean
  /** Layers whose values become chips. Default: every layer with at most 8 values. */
  chips?: string[]
  selectable?: boolean
  onActiveChange?: (focus: PlateFocus) => void
}

const fmtV = (v: number) => (Math.abs(v) >= 100 ? `${Math.round(v)}` : Math.abs(v) >= 10 ? `${Math.round(v)}` : `${+v.toFixed(1)}`)

function PlateHeatmap({
  values,
  layout = {},
  label = "Reading",
  color = "blue",
  domain,
  showValues = true,
  chips,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: PlateHeatmapProps) {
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

  const R = values.length
  const C = Math.max(...values.map((r) => r.length))
  const flat = values.flat().filter((v): v is number => v != null && Number.isFinite(v))
  const [v0, v1] = domain ?? [Math.min(...flat), Math.max(...flat)]
  const hue = `var(--${color})`
  const ramp = (v: number) => {
    const t = Math.max(0, Math.min(1, (v - v0) / (v1 - v0 || 1)))
    // surface → container tone → hue, so both themes keep their contrast
    return t < 0.5
      ? `color-mix(in oklab, color-mix(in oklab, ${hue} 35%, var(--${color}-container)) ${Math.round(t * 200)}%, var(--surface-container))`
      : `color-mix(in oklab, ${hue} ${Math.round((t - 0.5) * 200)}%, color-mix(in oklab, ${hue} 35%, var(--${color}-container)))`
  }

  const LEFT = 26
  const TOP = 22
  const cell = Math.max(14, Math.min(56, Math.floor((width - LEFT - 6) / C)))
  const r = cell / 2 - 2.5
  const height = TOP + R * cell + 8
  const rowName = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `A${String.fromCharCode(65 + i - 26)}`)
  const layers = Object.keys(layout)
  const chipLayers = chips ?? layers.filter((k) => new Set(layout[k].flat()).size <= 8)

  type Id = [number, number]
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverChip, setHoverChip] = React.useState<[string, string | number] | null>(null)
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [cursor, setCursor] = React.useState<Id>([0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (a: Id | null): PlateFocus => {
    if (!a) return null
    const [i, j] = a
    return { well: `${rowName(i)}${j + 1}`, row: i, column: j, value: values[i]?.[j] ?? null, layout: Object.fromEntries(layers.map((k) => [k, layout[k][i]?.[j]])) }
  }
  const key = active ? active.join(".") : ""
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const lit = (i: number, j: number) => (hoverChip ? layout[hoverChip[0]]?.[i]?.[j] === hoverChip[1] : true)

  const at = (ev: React.PointerEvent): Id | null => {
    const b = wrap.current!.getBoundingClientRect()
    const j = Math.floor((ev.clientX - b.left - LEFT) / cell)
    const i = Math.floor((ev.clientY - b.top - TOP) / cell)
    return i >= 0 && i < R && j >= 0 && j < C ? [i, j] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(C - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "ArrowDown") i = Math.min(R - 1, i + 1)
    else if (ev.key === "ArrowUp") i = Math.max(0, i - 1)
    else if (ev.key === "Home") [i, j] = [0, 0]
    else if (ev.key === "End") [i, j] = [R - 1, C - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([i, j])
    setSelected([i, j])
  }

  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `Plate of ${R} by ${C} wells, ${label} from ${fmtV(v0)} to ${fmtV(v1)}`
  const say = (fo: NonNullable<PlateFocus>) => [fo.well, fo.value != null ? fmtV(fo.value) : "empty", ...layers.map((k) => `${fo.layout[k]}`)].join("  ")

  return (
    <div data-slot="plate-heatmap" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": R * C,
              "aria-valuenow": cursor[0] * C + cursor[1] + 1,
              "aria-valuetext": f ? say(f) : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a) setCursor(a)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {Array.from({ length: C }, (_, j) => (
              <text
                key={j}
                x={LEFT + j * cell + cell / 2}
                y={12}
                textAnchor="middle"
                className={cn("text-[0.6875rem] font-[560] tabular-nums", active?.[1] === j ? "fill-foreground" : "fill-muted-foreground")}
              >
                {j + 1}
              </text>
            ))}
            {Array.from({ length: R }, (_, i) => (
              <text
                key={i}
                x={LEFT - 10}
                y={TOP + i * cell + cell / 2}
                dy="0.35em"
                textAnchor="middle"
                className={cn("text-[0.6875rem] font-[560]", active?.[0] === i ? "fill-foreground" : "fill-muted-foreground")}
              >
                {rowName(i)}
              </text>
            ))}
            {values.map((row, i) =>
              Array.from({ length: C }, (_, j) => {
                const v = row[j]
                const cx = LEFT + j * cell + cell / 2
                const cy = TOP + i * cell + cell / 2
                const on = lit(i, j)
                const isActive = active?.[0] === i && active[1] === j
                const t = v == null ? 0 : (v - v0) / (v1 - v0 || 1)
                return (
                  <g key={`${i}-${j}`} opacity={on ? 1 : 0.25}>
                    {v == null ? (
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--outline-variant)" strokeWidth={1.5} strokeDasharray="2 3" />
                    ) : (
                      <circle cx={cx} cy={cy} r={r} fill={ramp(v)} />
                    )}
                    {isActive && <circle cx={cx} cy={cy} r={r + 2} fill="none" stroke="var(--foreground)" strokeWidth={2} />}
                    {showValues && v != null && r >= 13 && (
                      <text
                        x={cx}
                        y={cy}
                        dy="0.35em"
                        textAnchor="middle"
                        className={cn("text-[0.625rem] font-[600] tabular-nums", t > 0.62 ? "fill-background" : "fill-foreground")}
                      >
                        {fmtV(v)}
                      </text>
                    )}
                  </g>
                )
              }),
            )}
            {active &&
              (() => {
                const fo = focusOf(active)!
                const text = say(fo)
                const w = text.length * 6.4 + 20
                const cx = LEFT + active[1] * cell + cell / 2
                const cy = TOP + active[0] * cell + cell / 2
                const lx = Math.max(2, Math.min(width - w - 2, cx - w / 2))
                const ly = active[0] < R / 2 ? cy + r + 16 : cy - r - 16
                return (
                  <g>
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label="Key">
        <span role="listitem" className="inline-flex h-7 items-center gap-2 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground tabular-nums">
          {label}
          <span className="text-muted-foreground">{fmtV(v0)}</span>
          <span className="h-2.5 w-20 rounded-full" style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((t) => ramp(v0 + t * (v1 - v0))).join(", ")})` }} />
          <span className="text-muted-foreground">{fmtV(v1)}</span>
        </span>
        {chipLayers.flatMap((k) =>
          [...new Set(layout[k].flat())].map((val) => (
            <span
              key={`${k}-${val}`}
              role="listitem"
              onPointerEnter={() => setHoverChip([k, val])}
              onPointerLeave={() => setHoverChip(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                hoverChip?.[0] === k && hoverChip[1] === val ? "bg-inverse-surface text-inverse-foreground" : "bg-surface-container",
              )}
            >
              <span className="opacity-60">{k}</span>
              {String(val)}
            </span>
          )),
        )}
      </div>
    </div>
  )
}

export { PlateHeatmap, type PlateHeatmapProps }
