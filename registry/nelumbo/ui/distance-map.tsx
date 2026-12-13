"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Distance Map
 *
 * A protein fold as the distance between every pair of residues' alpha
 * carbons, the way a structure predictor's distogram or a design's contact
 * map is read:
 *
 * - Near pairs in the plot's color fading to the surface by `max` Å, on a
 *   canvas, in a rounded square; residue numbers along the top and down the
 *   right.
 * - `compare` puts a second structure (a refold, another copy, another
 *   model) below the diagonal, each half named in a pill; `mode="difference"`
 *   colors each pair by how far the two disagree instead.
 * - Chips give the contacts kept (pairs under `cutoff` Å, six or more
 *   residues apart) and the largest difference. Pointing at a cell names the
 *   pair and its distances; `selectable` walks the cells with the arrows and
 *   `onActiveChange` gets them.
 *
 *   <DistanceMap coords={design} compare={refold} numbers={numbers} />
 *
 * Helpers: `distanceMatrix` (from positions), `contactsKept` (the share of
 * one map's contacts present in another).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
type Vec = [number, number, number]

export type DistanceFocus = { i: number; j: number; a: string; b: string; distance: number; compare?: number } | null

/** Every pairwise distance between positions, in their units. */
export function distanceMatrix(coords: Vec[]) {
  const n = coords.length
  const m = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(coords[i][0] - coords[j][0], coords[i][1] - coords[j][1], coords[i][2] - coords[j][2])
      m[i][j] = m[j][i] = d
    }
  return m
}

/** The share of `a`'s contacts (under `cutoff`, at least `separation` apart in sequence) that `b` also has. */
export function contactsKept(a: number[][], b: number[][], cutoff = 8, separation = 6) {
  let n = 0
  let kept = 0
  for (let i = 0; i < a.length; i++)
    for (let j = i + separation; j < a.length; j++)
      if (a[i][j] < cutoff) {
        n++
        if ((b[i]?.[j] ?? Infinity) < cutoff) kept++
      }
  return n ? kept / n : NaN
}

function useResolved(ref: React.RefObject<HTMLElement | null>, specs: string[]) {
  // canvas does not read CSS variables: paint each color through a probe and read the pixel back, again when the theme changes
  const [colors, setColors] = React.useState<number[][]>([])
  const key = specs.join("|")
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const probe = document.createElement("span")
    probe.style.display = "none"
    el.appendChild(probe)
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    const run = () =>
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
        }),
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

type DistanceMapProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Alpha-carbon positions in Å, one per residue. Or give `matrix`. */
  coords?: Vec[]
  matrix?: number[][]
  /** A second structure for the lower half, the same residues in the same order. */
  compare?: Vec[]
  compareMatrix?: number[][]
  /** Names for the two halves. Default "Design" and "Refold". */
  names?: [string, string]
  /** Residue numbers, for the axis and the pill. Default 1, 2, … */
  numbers?: number[]
  /** One letter per residue, for the pill. */
  sequence?: string
  /** "distance" (default) or "difference", how far the two structures disagree. */
  mode?: "distance" | "difference"
  /** The far end of the ramp, in Å. Default 32 (difference: 6). */
  max?: number
  /** A contact's cutoff, in Å. Default 8. */
  cutoff?: number
  color?: Color
  legend?: boolean
  /** The map's side at most, in px. Default 460. */
  size?: number
  selectable?: boolean
  onActiveChange?: (focus: DistanceFocus) => void
}

const AX = { t: 30, r: 40 }

function DistanceMap({
  coords,
  matrix,
  compare,
  compareMatrix,
  names = ["Design", "Refold"],
  numbers,
  sequence,
  mode = "distance",
  max,
  cutoff = 8,
  color = "purple",
  legend = true,
  size = 460,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: DistanceMapProps) {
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

  const A = React.useMemo(() => matrix ?? distanceMatrix(coords ?? []), [matrix, coords])
  const B = React.useMemo(() => compareMatrix ?? (compare ? distanceMatrix(compare) : null), [compareMatrix, compare])
  const n = A.length
  const diff = mode === "difference" && B != null
  const top = max ?? (diff ? 6 : 32)

  const S = Math.max(140, Math.min(size, width) - AX.r - 8)
  const cell = S / Math.max(1, n)
  const ox = Math.max(0, (width - S - AX.r) / 2)
  const oy = AX.t
  const height = oy + S + 8

  const hue = `var(--${color})`
  const specs = React.useMemo(
    () =>
      diff
        ? [
            "var(--surface-container)",
            "color-mix(in oklab, var(--orange-container) 70%, var(--surface-container))",
            "color-mix(in oklab, var(--orange) 50%, var(--orange-container))",
            "var(--orange)",
          ]
        : [
            hue,
            `color-mix(in oklab, ${hue} 45%, var(--${color}-container))`,
            `color-mix(in oklab, var(--${color}-container) 55%, var(--surface-container))`,
            "var(--surface-container)",
          ],
    [hue, color, diff],
  )
  const rgb = useResolved(wrap, specs)

  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || rgb.length !== specs.length) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(S * dpr)
    cv.height = Math.round(S * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, S, S)
    const lut = Array.from({ length: 65 }, (_, k) => {
      const t = (k / 64) * (rgb.length - 1)
      const a = Math.min(rgb.length - 2, Math.floor(t))
      const u = t - a
      const c = rgb[a].map((v, q) => Math.round(v + (rgb[a + 1][q] - v) * u))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    })
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(0, 0, S, S, 14)
    ctx.clip()
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        // above the diagonal the first structure; below, the second when there is one
        const v = diff ? Math.abs(A[i][j] - B![i][j]) : j >= i || !B ? A[i][j] : B[i][j]
        ctx.fillStyle = lut[Math.round(Math.max(0, Math.min(1, v / top)) * 64)]
        ctx.fillRect(j * cell, i * cell, cell + 0.6, cell + 0.6)
      }
    ctx.restore()
  }, [A, B, diff, rgb, specs.length, width, S, cell, n, top])

  const num = (i: number) => numbers?.[i] ?? i + 1
  const nameOf = (i: number) => `${sequence?.[i] ?? ""}${num(i)}`

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([Math.floor(n / 3), Math.floor((2 * n) / 3)])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (c: [number, number] | null): DistanceFocus => {
    if (!c || !A[c[0]]) return null
    const [i, j] = c[0] <= c[1] ? c : [c[1], c[0]]
    return { i, j, a: nameOf(i), b: nameOf(j), distance: A[i][j], compare: B ? B[i][j] : undefined }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], A, B])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const r = wrap.current!.getBoundingClientRect()
    const j = Math.floor((ev.clientX - r.left - ox) / cell)
    const i = Math.floor((ev.clientY - r.top - oy) / cell)
    return i >= 0 && j >= 0 && i < n && j < n ? [i, j] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "ArrowDown") i = Math.min(n - 1, i + 1)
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

  const ticks = React.useMemo(() => {
    const step = [10, 20, 25, 50, 100, 200, 500].find((s) => (n / s) * 44 < S) ?? 1000
    const out: number[] = []
    for (let i = 0; i < n; i++) if (num(i) % step === 0) out.push(i)
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, S, numbers])

  const kept = B ? contactsKept(A, B, cutoff) : NaN
  const worst = React.useMemo(() => {
    if (!B) return null
    let w = { i: 0, j: 0, d: 0 }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.abs(A[i][j] - B[i][j]) > w.d) w = { i, j, d: Math.abs(A[i][j] - B[i][j]) }
    return w
  }, [A, B, n])
  const contacts = React.useMemo(() => {
    let c = 0
    for (let i = 0; i < n; i++) for (let j = i + 6; j < n; j++) if (A[i][j] < cutoff) c++
    return c
  }, [A, n, cutoff])

  const f = focusOf(selected ?? (focused ? cursor : null))
  const fmt = (v: number) => `${v.toFixed(1)} Å`
  const label =
    ariaLabel ??
    `Distance map of ${n} residues, ${contacts} contacts under ${cutoff} Å${B ? `; ${names[1]} keeps ${Math.round(kept * 100)}% of them, largest difference ${fmt(worst!.d)}` : ""}${diff ? ", colored by difference" : ""}`
  const pill = (x: number, y: number, text: string, anchor: "start" | "end") => {
    const w = text.length * 6.6 + 18
    const x0 = anchor === "start" ? x : x - w
    return (
      <g>
        <rect x={x0} y={y - 10} width={w} height={20} rx={10} fill="var(--background)" fillOpacity={0.92} />
        <text x={x0 + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620]">
          {text}
        </text>
      </g>
    )
  }

  return (
    <div data-slot="distance-map" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": n * n - 1,
              "aria-valuenow": f ? f.i * n + f.j : 0,
              "aria-valuetext": f ? `${f.a} to ${f.b}: ${fmt(f.distance)}${f.compare != null ? `, ${names[1]} ${fmt(f.compare)}` : ""}` : label,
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
        {width > 0 && (
          <>
            <canvas ref={canvas} aria-hidden className="pointer-events-none absolute" style={{ left: ox, top: oy, width: S, height: S }} />
            <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
              {ticks.map((i) => (
                <g key={i}>
                  <text x={ox + (i + 0.5) * cell} y={18} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                    {num(i)}
                  </text>
                  <text x={ox + S + 10} y={oy + (i + 0.5) * cell} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                    {num(i)}
                  </text>
                </g>
              ))}
              {B && !diff && (
                <>
                  {pill(ox + S - 10, oy + 20, names[0], "end")}
                  {pill(ox + 10, oy + S - 20, names[1], "start")}
                </>
              )}
              {active &&
                (() => {
                  const [i, j] = active
                  const cx = ox + (j + 0.5) * cell
                  const cy = oy + (i + 0.5) * cell
                  const fo = focusOf(active)!
                  const text = `${fo.a} – ${fo.b}  ${fmt(fo.distance)}${fo.compare != null ? ` · ${fmt(fo.compare)}` : ""}`
                  const w = text.length * 6.5 + 18
                  let lx = cx + 12
                  if (lx + w > width - 4) lx = cx - 12 - w
                  const half = Math.max(4, cell / 2 + 2)
                  return (
                    <g>
                      <rect x={cx - half} y={cy - half} width={half * 2} height={half * 2} rx={3} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                      {B && !diff && (
                        <rect
                          x={ox + (i + 0.5) * cell - half}
                          y={oy + (j + 0.5) * cell - half}
                          width={half * 2}
                          height={half * 2}
                          rx={3}
                          fill="none"
                          stroke="var(--foreground)"
                          strokeOpacity={0.6}
                          strokeWidth={1.5}
                        />
                      )}
                      <rect x={lx} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                      <text x={lx + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                        {text}
                      </text>
                    </g>
                  )
                })()}
            </svg>
          </>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.75rem] text-muted-foreground">
          <div className="grid w-44 gap-1" aria-hidden>
            <div className="h-2.5 rounded-full" style={{ background: `linear-gradient(in oklab to right, ${specs.join(", ")})` }} />
            <div className="flex justify-between tabular-nums">
              <span>0</span>
              <span>{top} Å</span>
            </div>
          </div>
          <span className="text-foreground" aria-hidden>
            {diff ? `Difference, ${names[0]} against ${names[1]}` : "Alpha-carbon distance"}
          </span>
          <div className="flex flex-wrap gap-1.5" role="list" aria-label="Contacts">
            <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
              Contacts <span className="tabular-nums text-muted-foreground">{contacts}</span>
            </span>
            {B && (
              <>
                <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
                  Kept <span className="tabular-nums text-muted-foreground">{Math.round(kept * 100)}%</span>
                </span>
                {worst && (
                  <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
                    Largest difference{" "}
                    <span className="tabular-nums text-muted-foreground">
                      {fmt(worst.d)}, {nameOf(worst.i)}–{nameOf(worst.j)}
                    </span>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export { DistanceMap, type DistanceMapProps }
