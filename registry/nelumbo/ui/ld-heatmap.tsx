"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo LD Heatmap
 *
 * Linkage disequilibrium between every pair of variants in a region, as
 * Haploview draws it, in the chart family's language:
 *
 * - A triangle of diamonds, one per pair, on a ramp from the surface up one
 *   hue (r² or D′): the dark triangles along the top edge are haplotype
 *   blocks, inherited together.
 * - Over it, the region's span as a line in bp, each variant tied to its
 *   true position by a thin connector, since the triangle spaces variants
 *   evenly whatever their distance.
 * - `blocks` outline the blocks you called (Gabriel, four-gamete) as rounded
 *   triangles.
 * - Pointing at a diamond traces both of its diagonals to the two variants,
 *   names them and the value; `selectable` makes the triangle one keyboard
 *   stop where the arrows move a pair, and `onActiveChange` gets it.
 *
 *   <LDHeatmap variants={snps} values={r2} blocks={[[0, 7], [8, 15]]} />
 *
 * Helpers: `ldFromHaplotypes` (r² and D′ from phased 0/1 haplotypes).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type LDVariant = { id: string; pos: number }
export type LDFocus = { a: LDVariant; b: LDVariant; value: number; distance: number } | null

/** r² and D′ for every pair of variants, from phased haplotypes (one 0/1 array per variant, aligned). */
export function ldFromHaplotypes(haps: ArrayLike<number>[]) {
  const n = haps.length
  const r2: number[][] = Array.from({ length: n }, () => new Array(n).fill(1))
  const dprime: number[][] = Array.from({ length: n }, () => new Array(n).fill(1))
  const freq = haps.map((h) => {
    let s = 0
    for (let k = 0; k < h.length; k++) s += h[k]
    return s / (h.length || 1)
  })
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = haps[i]
      const b = haps[j]
      let both = 0
      for (let k = 0; k < a.length; k++) if (a[k] && b[k]) both++
      const pAB = both / (a.length || 1)
      const D = pAB - freq[i] * freq[j]
      const den = freq[i] * (1 - freq[i]) * freq[j] * (1 - freq[j])
      const v = den > 0 ? (D * D) / den : 0
      const dmax = D >= 0 ? Math.min(freq[i] * (1 - freq[j]), (1 - freq[i]) * freq[j]) : Math.min(freq[i] * freq[j], (1 - freq[i]) * (1 - freq[j]))
      const dp = dmax > 0 ? Math.abs(D) / dmax : 0
      r2[i][j] = r2[j][i] = v
      dprime[i][j] = dprime[j][i] = dp
    }
  return { r2, dprime }
}

type LDHeatmapProps = Omit<React.ComponentProps<"div">, "children"> & {
  variants: LDVariant[]
  /** n × n, symmetric: r² or D′ between variant i and j. */
  values: number[][]
  /** What the values are. Default "r²". */
  metric?: string
  /** Blocks as [first, last] variant indexes. */
  blocks?: [number, number][]
  color?: Color
  /** Numbers in the diamonds, ×100, when they are large enough. Default true. */
  numbers?: boolean
  selectable?: boolean
  onActiveChange?: (focus: LDFocus) => void
}

const TOP = 64

function LDHeatmap({ variants, values, metric = "r²", blocks = [], color = "red", numbers = true, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: LDHeatmapProps) {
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

  const n = variants.length
  const pad = 8
  const w = Math.max(6, Math.min(40, (width - 2 * pad) / Math.max(1, n)))
  const left = pad + (width - 2 * pad - w * n) / 2
  const cx = (i: number, j: number) => left + ((i + j + 1) / 2) * w
  const cy = (i: number, j: number) => TOP + ((j - i) / 2) * w
  const height = TOP + (n / 2) * w + 8
  const vx = (i: number) => left + (i + 0.5) * w
  const p0 = variants.length ? variants[0].pos : 0
  const p1 = variants.length ? variants[variants.length - 1].pos : 1
  const gx = (pos: number) => left + w / 2 + ((pos - p0) / (p1 - p0 || 1)) * (w * (n - 1))

  const mid = `color-mix(in oklab, var(--${color}) 50%, var(--${color}-container))`
  const ramp = (t: number) => {
    const u = Math.max(0, Math.min(1, t))
    return u <= 0.5 ? `color-mix(in oklab, ${mid} ${Math.round(u * 200)}%, var(--surface-container))` : `color-mix(in oklab, var(--${color}) ${Math.round((u - 0.5) * 200)}%, ${mid})`
  }

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, 1])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (p: [number, number] | null): LDFocus => (p && variants[p[0]] && variants[p[1]] ? { a: variants[p[0]], b: variants[p[1]], value: values[p[0]][p[1]], distance: Math.abs(variants[p[1]].pos - variants[p[0]].pos) } : null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], values])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left - left
    const py = ev.clientY - b.top - TOP
    if (py < -w / 2) return null
    // undo the 45° turn: u along one diagonal, v along the other
    const u = px / w - py / w
    const v = px / w + py / w
    const i = Math.floor(u)
    const j = Math.floor(v - 1 + 1e-9)
    if (i < 0 || j >= n || i >= j) return null
    return [i, j]
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(i + 1, j - 1)
    else if (ev.key === "ArrowUp") i = Math.min(j - 1, i + 1)
    else if (ev.key === "ArrowDown") i = Math.max(0, i - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([i, j])
    setSelected([i, j])
  }

  const fmtBp = (d: number) => (d >= 1e6 ? `${(d / 1e6).toFixed(2)} Mb` : d >= 1e3 ? `${(d / 1e3).toFixed(1)} kb` : `${d} bp`)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const label = ariaLabel ?? `LD heatmap of ${n} variants over ${fmtBp(p1 - p0)}${blocks.length ? `, ${blocks.length} blocks: ${blocks.map(([s, e]) => `${variants[s]?.id} to ${variants[e]?.id}`).join("; ")}` : ""}`
  const lit = (i: number) => active != null && (active[0] === i || active[1] === i)
  // a diamond is a rounded square turned 45°, a little gap around it
  const s = (w / 2 - 1) * Math.SQRT2

  return (
    <div data-slot="ld-heatmap" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": 1,
              "aria-valuenow": f?.value ?? 0,
              "aria-valuetext": f ? `${f.a.id} and ${f.b.id}, ${metric} ${f.value.toFixed(2)}, ${fmtBp(f.distance)} apart` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const p = at(ev)
                setSelected(p)
                if (p) setCursor(p)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && n > 1 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {/* the region in bp, and each variant tied to its place */}
            <rect x={gx(p0) - 3} y={14} width={gx(p1) - gx(p0) + 6} height={6} rx={3} fill="var(--surface-container-high)" />
            <text x={gx(p0)} y={8} className="fill-muted-foreground text-[0.6875rem] tabular-nums">
              {(p0 / 1e6).toFixed(3)} Mb
            </text>
            <text x={gx(p1)} y={8} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
              {(p1 / 1e6).toFixed(3)} Mb
            </text>
            <text x={(gx(p0) + gx(p1)) / 2} y={8} textAnchor="middle" className="fill-muted-foreground/70 text-[0.6875rem] tabular-nums">
              {fmtBp(p1 - p0)}
            </text>
            {variants.map((v, i) => (
              <path
                key={v.id}
                d={`M${gx(v.pos)},${17}C${gx(v.pos)},${34} ${vx(i)},${34} ${vx(i)},${TOP - w / 2 - 4}`}
                fill="none"
                stroke={lit(i) ? "var(--foreground)" : "var(--outline-variant)"}
                strokeWidth={lit(i) ? 2 : 1.25}
                strokeLinecap="round"
              />
            ))}
            {variants.map((v, i) => (
              <circle key={v.id} cx={gx(v.pos)} cy={17} r={lit(i) ? 3.5 : 2} fill={lit(i) ? "var(--foreground)" : "var(--outline)"} />
            ))}

            {/* the triangle: a diamond per pair */}
            {variants.map((_, i) =>
              variants.map((__, j) => {
                if (j <= i) return null
                const v = values[i]?.[j] ?? 0
                const x = cx(i, j)
                const y = cy(i, j)
                const onLine = active != null && ((i === active[0] && j < active[1]) || (j === active[1] && i > active[0]))
                const here = active != null && i === active[0] && j === active[1]
                return (
                  <g key={`${i}-${j}`}>
                    <rect
                      x={x - s / 2}
                      y={y - s / 2}
                      width={s}
                      height={s}
                      rx={s * 0.22}
                      transform={`rotate(45 ${x} ${y})`}
                      fill={ramp(v)}
                      stroke={here ? "var(--foreground)" : onLine ? "color-mix(in oklab, var(--foreground) 40%, transparent)" : "none"}
                      strokeWidth={here ? 2 : 1.25}
                    />
                    {numbers && w >= 22 && v < 0.995 && (
                      <text x={x} y={y} dy="0.35em" textAnchor="middle" className={cn("pointer-events-none text-[0.625rem] tabular-nums", v > 0.6 ? "fill-background" : "fill-muted-foreground")}>
                        {Math.round(v * 100)}
                      </text>
                    )}
                  </g>
                )
              })
            )}

            {/* called blocks, outlined */}
            {blocks.map(([s, e]) => {
              const tl = [cx(s, s) - w / 2, cy(s, s)]
              const tr = [cx(e, e) + w / 2, cy(e, e)]
              const bt = [cx(s, e), cy(s, e) + w / 2]
              return (
                <path
                  key={`${s}-${e}`}
                  d={`M${tl[0]},${tl[1]}L${tr[0]},${tr[1]}L${bt[0]},${bt[1]}Z`}
                  fill="none"
                  stroke="var(--foreground)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeOpacity={0.75}
                />
              )
            })}

            {active &&
              (() => {
                const [i, j] = active
                const x = cx(i, j)
                const y = cy(i, j)
                const text = `${variants[i].id} × ${variants[j].id}, ${metric} ${values[i][j].toFixed(2)}`
                const tw = text.length * 6.5 + 16
                let lx = x + w / 2 + 10
                if (lx + tw > width - 4) lx = x - w / 2 - 10 - tw
                return (
                  <g>
                    <rect x={lx} y={y - 11} width={tw} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + tw / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="grid w-44 gap-1" aria-hidden>
        <div className="h-2.5 rounded-full" style={{ background: `linear-gradient(in oklab to right, var(--surface-container), ${mid}, var(--${color}))` }} />
        <div className="flex justify-between text-[0.6875rem] tabular-nums text-muted-foreground">
          <span>0</span>
          <span>1</span>
        </div>
        <div className="text-[0.75rem] font-medium text-foreground">{metric}</div>
      </div>
    </div>
  )
}

export { LDHeatmap, type LDHeatmapProps }
