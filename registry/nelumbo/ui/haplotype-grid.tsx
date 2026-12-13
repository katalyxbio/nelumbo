"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Haplotype Grid
 *
 * The haplotypes of a block, one row each, a column per variant, in the
 * chart family's language:
 *
 * - Each cell a rounded tile: the allele that differs in full colour, the
 *   other pale, the base inside when the tile has room. "Differs" means the
 *   alternate allele (`against="reference"`) or not the most common
 *   haplotype's allele (`against="major"`), which makes the rarer
 *   haplotypes read as what they change.
 * - `collapse` merges identical haplotypes and sorts them by how often they
 *   occur, a pill bar on the right giving the count and share; without it
 *   every haplotype is a thin row, identical ones together, and each column
 *   draws its runs as rounded bars.
 * - Variant names sit tilted above their columns; `mark` picks out one
 *   (a lead, a tag) with an inverse pill.
 * - Pointing at a tile names the variant, the haplotype and the allele;
 *   `selectable` makes the grid one keyboard stop where the arrows walk the
 *   tiles, and `onActiveChange` gets them.
 *
 *   <HaplotypeGrid variants={snps} haplotypes={["0110…", …]} collapse />
 *
 * Helpers: `uniqueHaplotypes` (distinct haplotypes with counts, commonest first).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type HaplotypeVariant = { id: string; pos?: number; ref?: string; alt?: string }
export type HaplotypeRow = { haplotype: string; count: number; share: number }
export type HaplotypeFocus = { variant: HaplotypeVariant; column: number; row: number; haplotype: string; count: number; share: number; allele: string } | null

/** Distinct haplotypes (strings of 0 and 1, one character a variant) with their counts, commonest first. */
export function uniqueHaplotypes(haplotypes: string[]): HaplotypeRow[] {
  const m = new Map<string, number>()
  for (const h of haplotypes) m.set(h, (m.get(h) ?? 0) + 1)
  const n = haplotypes.length || 1
  return [...m.entries()].map(([haplotype, count]) => ({ haplotype, count, share: count / n })).sort((a, b) => b.count - a.count || (a.haplotype < b.haplotype ? -1 : 1))
}

type HaplotypeGridProps = Omit<React.ComponentProps<"div">, "children"> & {
  variants: HaplotypeVariant[]
  /** One string per haplotype, a character per variant: 0 reference, 1 alternate, anything else missing. */
  haplotypes: string[]
  /** Merge identical haplotypes, commonest first, with their counts. Default true. */
  collapse?: boolean
  /** Hide collapsed haplotypes rarer than this share. Default 0.01. */
  minShare?: number
  against?: "reference" | "major"
  color?: Color
  /** A variant to pick out, by id. */
  mark?: string
  selectable?: boolean
  onActiveChange?: (focus: HaplotypeFocus) => void
}

function HaplotypeGrid({
  variants,
  haplotypes,
  collapse = true,
  minShare = 0.01,
  against = "reference",
  color = "blue",
  mark,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: HaplotypeGridProps) {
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

  const all = React.useMemo(() => uniqueHaplotypes(haplotypes), [haplotypes])
  const major = all[0]?.haplotype ?? ""
  const rows: HaplotypeRow[] = React.useMemo(() => {
    if (collapse) {
      const kept = all.filter((r) => r.share >= minShare)
      const rest = all.filter((r) => r.share < minShare)
      return rest.length ? [...kept, { haplotype: "", count: rest.reduce((s, r) => s + r.count, 0), share: rest.reduce((s, r) => s + r.share, 0) }] : kept
    }
    // every haplotype, identical ones together, the commonest first
    const rank = new Map(all.map((r, i) => [r.haplotype, i]))
    return [...haplotypes].sort((a, b) => rank.get(a)! - rank.get(b)!).map((h) => ({ haplotype: h, count: 1, share: 1 / (haplotypes.length || 1) }))
  }, [all, collapse, haplotypes, minShare])

  const n = variants.length
  const longest = Math.max(4, ...variants.map((v) => v.id.length))
  const top = Math.round(Math.min(110, longest * 6.4 * 0.72 + 22))
  const barW = collapse ? Math.min(150, Math.max(90, width * 0.18)) : 0
  const left = 6
  const cw = Math.max(8, Math.min(30, (width - left - barW - (collapse ? 18 : 0) - 12) / Math.max(1, n)))
  const rh = collapse ? Math.min(28, Math.max(18, cw * 0.95)) : Math.max(1, Math.min(8, 300 / Math.max(1, rows.length)))
  const gap = 3
  const height = top + rows.length * rh + 8
  const gridW = n * cw
  const bx = left + gridW + 18

  const alleleOf = (h: string, j: number) => {
    const c = h[j]
    const v = variants[j]
    if (c !== "0" && c !== "1") return "missing"
    return c === "1" ? (v.alt ?? "alt") : (v.ref ?? "ref")
  }
  const differs = (h: string, j: number) => (against === "major" ? h[j] !== major[j] : h[j] === "1")

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (a: [number, number] | null): HaplotypeFocus => {
    if (!a || !rows[a[0]] || !variants[a[1]]) return null
    const r = rows[a[0]]
    return { variant: variants[a[1]], column: a[1], row: a[0], haplotype: r.haplotype, count: r.count, share: r.share, allele: r.haplotype ? alleleOf(r.haplotype, a[1]) : "rarer haplotypes" }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], rows])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const x = ev.clientX - b.left - left
    const y = ev.clientY - b.top - top
    const r = Math.floor(y / rh)
    const c = Math.floor(x / cw)
    if (r < 0 || r >= rows.length || c < 0 || c >= n || !rows[r].haplotype) return null
    return [r, c]
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [r, c] = cursor
    if (ev.key === "ArrowRight") c = Math.min(n - 1, c + 1)
    else if (ev.key === "ArrowLeft") c = Math.max(0, c - 1)
    else if (ev.key === "ArrowDown") r = Math.min(rows.length - 1, r + 1)
    else if (ev.key === "ArrowUp") r = Math.max(0, r - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    if (!rows[r]?.haplotype) r = Math.max(0, r - 1)
    setCursor([r, c])
    setSelected([r, c])
  }

  const pct = (s: number) => (s >= 0.1 ? `${Math.round(s * 100)}%` : `${(s * 100).toFixed(1)}%`)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `Haplotypes of ${n} variants: ${collapse ? `${all.length} distinct among ${haplotypes.length}, the commonest ${pct(all[0]?.share ?? 0)}` : `${haplotypes.length} haplotypes`}`
  const full = `var(--${color})`
  const pale = "var(--surface-container-high)"
  const markIdx = mark ? variants.findIndex((v) => v.id === mark) : -1
  const letters = collapse && cw >= 18 && rh >= 18

  return (
    <div data-slot="haplotype-grid" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": rows.length * n - 1,
              "aria-valuenow": f ? f.row * n + f.column : 0,
              "aria-valuetext": f ? `${f.variant.id}, haplotype ${f.row + 1} (${collapse ? `${f.count}, ${pct(f.share)}` : "one"}), ${f.allele}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a) setCursor(a)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {/* names, tilted over their columns */}
            {variants.map((v, j) => {
              const x = left + (j + 0.5) * cw
              const lit = active?.[1] === j
              const marked = j === markIdx
              return (
                <g key={v.id} transform={`translate(${x},${top - 8}) rotate(-50)`}>
                  {marked && <rect x={-6} y={-9} width={v.id.length * 6.1 + 12} height={18} rx={9} fill="var(--inverse-surface)" />}
                  <text dy="0.35em" className={cn("text-[0.6875rem] font-[560] tabular-nums", marked ? "fill-inverse-foreground" : lit ? "fill-foreground" : "fill-muted-foreground")}>
                    {v.id}
                  </text>
                </g>
              )
            })}

            {/* every haplotype: each column a pale track, runs that differ as rounded bars */}
            {!collapse &&
              variants.map((v, j) => {
                const x = left + j * cw + gap / 2
                const runs: [number, number][] = []
                let start = -1
                rows.forEach((r, i) => {
                  const d = differs(r.haplotype, j)
                  if (d && start < 0) start = i
                  if (!d && start >= 0) {
                    runs.push([start, i])
                    start = -1
                  }
                })
                if (start >= 0) runs.push([start, rows.length])
                const lit = active?.[1] === j
                return (
                  <g key={v.id}>
                    <rect x={x} y={top} width={cw - gap} height={rows.length * rh} rx={Math.min(6, (cw - gap) / 2)} fill={pale} />
                    {runs.map(([a, b]) => {
                      const hgt = (b - a) * rh
                      return <rect key={a} x={x} y={top + a * rh} width={cw - gap} height={hgt} rx={Math.min(6, (cw - gap) / 2, hgt / 2)} fill={full} fillOpacity={active && !lit ? 0.6 : 1} />
                    })}
                  </g>
                )
              })}
            {!collapse && active && (
              <rect x={left + active[1] * cw + gap / 2 - 2} y={top + active[0] * rh - 2} width={cw - gap + 4} height={rh + 4} rx={4} fill="none" stroke="var(--foreground)" strokeWidth={2} />
            )}

            {collapse && rows.map((r, i) => {
              const y = top + i * rh
              if (!r.haplotype)
                return (
                  <text key="rest" x={left} y={y + rh / 2} dy="0.35em" className="fill-muted-foreground text-[0.75rem]">
                    {`${all.length - rows.length + 1} rarer haplotypes`}
                  </text>
                )
              return (
                <g key={collapse ? r.haplotype : i}>
                  {variants.map((v, j) => {
                    const d = differs(r.haplotype, j)
                    const miss = r.haplotype[j] !== "0" && r.haplotype[j] !== "1"
                    const here = active?.[0] === i && active?.[1] === j
                    const dim = active != null && active[0] !== i && active[1] !== j
                    return (
                      <g key={j}>
                        <rect
                          x={left + j * cw + gap / 2}
                          y={y + gap / 2}
                          width={cw - gap}
                          height={rh - gap}
                          rx={Math.min(cw, rh) * (collapse ? 0.28 : 0.2)}
                          fill={miss ? "transparent" : d ? full : pale}
                          fillOpacity={dim && collapse ? 0.55 : 1}
                          stroke={here ? "var(--foreground)" : miss ? "var(--outline-variant)" : "none"}
                          strokeWidth={here ? 2 : 1}
                          strokeDasharray={miss && !here ? "2 2" : undefined}
                        />
                        {letters && !miss && (
                          <text x={left + (j + 0.5) * cw} y={y + rh / 2} dy="0.35em" textAnchor="middle" className={cn("pointer-events-none text-[0.6875rem] font-[620]", d ? "fill-background" : "fill-muted-foreground")}>
                            {alleleOf(r.haplotype, j).slice(0, 1)}
                          </text>
                        )}
                      </g>
                    )
                  })}
                </g>
              )
            })}

            {/* how often each occurs */}
            {collapse &&
              rows.map((r, i) => {
                const y = top + i * rh + gap / 2
                const w = Math.max(rh - gap, r.share * (barW - 4))
                return (
                  <g key={`bar-${i}`}>
                    <rect x={bx} y={y} width={barW} height={rh - gap} rx={(rh - gap) / 2} fill="var(--surface-container)" />
                    <rect x={bx} y={y} width={w} height={rh - gap} rx={(rh - gap) / 2} fill={r.haplotype ? `color-mix(in oklab, var(--${color}) 50%, var(--${color}-container))` : pale} />
                    <text x={bx + barW + 8} y={y + (rh - gap) / 2} dy="0.35em" className="fill-foreground text-[0.75rem] font-[560] tabular-nums">
                      {pct(r.share)}
                      <tspan className="fill-muted-foreground font-normal" dx={6}>
                        {r.count}
                      </tspan>
                    </text>
                  </g>
                )
              })}

            {active &&
              rows[active[0]]?.haplotype &&
              (() => {
                const [i, j] = active
                const r = rows[i]
                const v = variants[j]
                const text = `${v.id}, ${alleleOf(r.haplotype, j)}, haplotype ${i + 1}${collapse ? ` (${pct(r.share)})` : ""}`
                const w = text.length * 6.7 + 18
                const cx = left + (j + 0.5) * cw
                const cy = top + i * rh + rh / 2
                let lx = cx + cw / 2 + 8
                if (lx + w > width - 4) lx = cx - cw / 2 - 8 - w
                const ly = Math.max(cy, top + 11)
                return (
                  <g>
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem] text-foreground" aria-hidden>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
          <span className="size-2.5 rounded-[3px]" style={{ background: full }} />
          {against === "major" ? "Differs from the commonest" : "Alternate allele"}
        </span>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
          <span className="size-2.5 rounded-[3px]" style={{ background: pale }} />
          {against === "major" ? "Same as the commonest" : "Reference allele"}
        </span>
      </div>
    </div>
  )
}

export { HaplotypeGrid, type HaplotypeGridProps }
