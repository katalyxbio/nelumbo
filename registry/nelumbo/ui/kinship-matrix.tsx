"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Kinship Matrix
 *
 * How closely every pair of samples is related, estimated from their
 * genotypes, in the chart family's language:
 *
 * - One rounded cell per pair, coloured by the degree its kinship
 *   coefficient falls in (KING's cut-offs: duplicate or twin, first, second,
 *   third degree, unrelated), deeper for closer, so families read as warm
 *   blocks on a pale field.
 * - With IBS0 given, first-degree pairs are told apart: parent and child
 *   share an allele at every site (IBS0 near zero), full siblings do not.
 *   Cells large enough carry the call ("PO", "FS", "2nd").
 * - Families or populations named in pills along the top and left.
 * - Pointing at a cell lights its row and column and says the pair, the
 *   coefficient and the call; a degree's chip lights its cells.
 *   `selectable` walks the pairs with the arrows and `onActiveChange` gets
 *   the pair in focus.
 *
 *   <KinshipMatrix samples={[{ name: "NA12878" }, { name: "NA12891" }]} kinship={[[0.5, 0.25], [0.25, 0.5]]} />
 *
 * Helpers: `kingRobust` (KING-robust kinship and IBS0 from two genotype
 * vectors) and `relationship` (a coefficient to its degree).
 */

export type KinshipSample = { name: string; group?: string }
export type Relationship = "duplicate" | "parent-offspring" | "full siblings" | "first degree" | "second degree" | "third degree" | "unrelated"
export type KinshipFocus = { a: string; b: string; kinship: number; ibs0: number | null; relationship: Relationship } | null

/**
 * KING-robust kinship between two individuals (Manichaikul et al. 2010)
 * from genotypes coded 0, 1, 2 (copies of one allele), anything else
 * missing; also the share of sites where they share no allele (IBS0).
 */
export function kingRobust(g1: ArrayLike<number>, g2: ArrayLike<number>) {
  let het11 = 0
  let opp = 0
  let diff = 0
  let h1 = 0
  let h2 = 0
  let n = 0
  for (let i = 0; i < g1.length; i++) {
    const a = g1[i]
    const b = g2[i]
    if (a < 0 || a > 2 || b < 0 || b > 2) continue
    n++
    if (a === 1) h1++
    if (b === 1) h2++
    if (a === 1 && b === 1) het11++
    if (Math.abs(a - b) === 2) opp++
    diff += (a - b) ** 2
  }
  const minHet = Math.min(h1, h2) || 1
  return {
    kinship: (het11 - 2 * opp) / (2 * minHet) + 0.5 - (h1 + h2) / (4 * minHet),
    ibs0: n ? opp / n : 0,
    sites: n,
  }
}

/** A kinship coefficient (and IBS0, if known) to a relationship, by KING's cut-offs. */
export function relationship(phi: number, ibs0?: number | null): Relationship {
  if (phi > 0.354) return "duplicate"
  if (phi > 0.177) return ibs0 == null ? "first degree" : ibs0 < 0.0012 ? "parent-offspring" : "full siblings"
  if (phi > 0.0884) return "second degree"
  if (phi > 0.0442) return "third degree"
  return "unrelated"
}

const DEGREES: { key: string; label: string; mix: number; test: (r: Relationship) => boolean }[] = [
  { key: "dup", label: "Duplicate", mix: 100, test: (r) => r === "duplicate" },
  { key: "1st", label: "First degree", mix: 88, test: (r) => r === "parent-offspring" || r === "full siblings" || r === "first degree" },
  { key: "2nd", label: "Second degree", mix: 52, test: (r) => r === "second degree" },
  { key: "3rd", label: "Third degree", mix: 28, test: (r) => r === "third degree" },
  { key: "none", label: "Unrelated", mix: 0, test: (r) => r === "unrelated" },
]
const SHORT: Record<Relationship, string> = {
  duplicate: "dup",
  "parent-offspring": "PO",
  "full siblings": "FS",
  "first degree": "1st",
  "second degree": "2nd",
  "third degree": "3rd",
  unrelated: "",
}

type KinshipMatrixProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: KinshipSample[]
  /** Symmetric, samples by samples; the diagonal is ignored. */
  kinship: number[][]
  /** Share of sites with no allele shared, same shape; tells parent and child from siblings. */
  ibs0?: number[][]
  color?: "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
  /** Largest cell size in px. */
  maxCell?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: KinshipFocus) => void
}

function KinshipMatrix({
  samples,
  kinship,
  ibs0,
  color = "purple",
  maxCell = 40,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: KinshipMatrixProps) {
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

  const n = samples.length
  const hue = `var(--${color})`
  const groups = React.useMemo(() => {
    const out: { name: string; from: number; to: number }[] = []
    samples.forEach((s, i) => {
      const g = s.group ?? ""
      const last = out[out.length - 1]
      if (last && last.name === g && last.to === i - 1) last.to = i
      else out.push({ name: g, from: i, to: i })
    })
    return out
  }, [samples])
  const hasGroups = groups.some((g) => g.name)
  const longest = Math.max(...samples.map((s) => s.name.length))
  const LABEL = Math.ceil(longest * 6.6) + 12
  const GROUP = hasGroups ? 30 : 0
  const cell = Math.max(8, Math.min(maxCell, Math.floor((width - LABEL - GROUP - 8) / Math.max(1, n))))
  const gap = cell >= 16 ? 2 : 1
  const left = GROUP + LABEL
  const top = GROUP + LABEL
  const side = n * cell
  const height = top + side + 4

  const rel = (i: number, j: number) => relationship(kinship[i][j], ibs0?.[i]?.[j])
  const degreeOf = (r: Relationship) => DEGREES.find((d) => d.test(r))!
  const fill = (i: number, j: number) => {
    const d = degreeOf(rel(i, j))
    return d.mix ? `color-mix(in oklab, ${hue} ${d.mix}%, var(--surface-container))` : "var(--surface-container)"
  }

  const [hover, setHover] = React.useState<{ i: number; j: number } | { degree: string } | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, 1])
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [focused, setFocused] = React.useState(false)
  const hoverCell = hover && "i" in hover ? ([hover.i, hover.j] as [number, number]) : null
  const activeDegree = hover && "degree" in hover ? hover.degree : null
  const active = hoverCell ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (!active || active[0] === active[1]) return cb.current?.(null)
    const [i, j] = active
    cb.current?.({ a: samples[i].name, b: samples[j].name, kinship: kinship[i][j], ibs0: ibs0?.[i]?.[j] ?? null, relationship: rel(i, j) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], samples, kinship, ibs0])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const j = Math.floor((ev.clientX - r.left - left) / cell)
    const i = Math.floor((ev.clientY - r.top - top) / cell)
    return i >= 0 && j >= 0 && i < n && j < n ? { i, j } : null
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

  const pairs: { i: number; j: number; r: Relationship }[] = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push({ i, j, r: rel(i, j) })
  const related = pairs.filter((p) => p.r !== "unrelated")
  const say = (r: Relationship) => (r === "parent-offspring" ? "parent and child" : r)
  const label =
    ariaLabel ??
    `Kinship of ${n} samples: ${related.length} related pairs${related.length ? `: ${related.slice(0, 12).map((p) => `${samples[p.i].name} and ${samples[p.j].name} ${say(p.r)}`).join(", ")}` : ""}`
  const counts = DEGREES.map((d) => pairs.filter((p) => d.test(p.r)).length)

  return (
    <div data-slot="kinship-matrix" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": n * n - 1,
              "aria-valuenow": cursor[0] * n + cursor[1],
              "aria-valuetext":
                active && active[0] !== active[1]
                  ? `${samples[active[0]].name} and ${samples[active[1]].name}: kinship ${kinship[active[0]][active[1]].toFixed(3)}, ${say(rel(active[0], active[1]))}`
                  : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h ? [h.i, h.j] : null)
                if (h) setCursor([h.i, h.j])
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {/* group pills along the top and the left */}
            {hasGroups &&
              groups.map((g, k) => {
                const a = g.from * cell + gap / 2
                const len = (g.to - g.from + 1) * cell - gap
                return g.name ? (
                  <g key={k}>
                    <rect x={left + a} y={2} width={len} height={22} rx={11} fill="var(--surface-container-high)" />
                    <text x={left + a + len / 2} y={13} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                      {len > g.name.length * 6.4 + 8 ? g.name : ""}
                    </text>
                    <rect x={2} y={top + a} width={22} height={len} rx={11} fill="var(--surface-container-high)" />
                    <text
                      x={13}
                      y={top + a + len / 2}
                      dy="0.35em"
                      textAnchor="middle"
                      transform={`rotate(-90 13 ${top + a + len / 2})`}
                      className="fill-foreground text-[0.6875rem] font-[600]"
                    >
                      {len > g.name.length * 6.4 + 8 ? g.name : ""}
                    </text>
                  </g>
                ) : null
              })}
            {/* names */}
            {samples.map((s, k) => {
              const on = active && (active[0] === k || active[1] === k)
              return (
                <g key={s.name}>
                  <text
                    x={left - 8}
                    y={top + k * cell + cell / 2}
                    dy="0.35em"
                    textAnchor="end"
                    className={cn("text-[0.6875rem] tabular-nums", on ? "fill-foreground font-[600]" : "fill-muted-foreground")}
                  >
                    {cell >= 11 ? s.name : ""}
                  </text>
                  <text
                    x={left + k * cell + cell / 2}
                    y={top - 8}
                    dy="0.35em"
                    transform={`rotate(-90 ${left + k * cell + cell / 2} ${top - 8})`}
                    className={cn("text-[0.6875rem] tabular-nums", on ? "fill-foreground font-[600]" : "fill-muted-foreground")}
                  >
                    {cell >= 11 ? s.name : ""}
                  </text>
                </g>
              )
            })}
            {/* cells */}
            {samples.map((_, i) =>
              samples.map((__, j) => {
                const x0 = left + j * cell + gap / 2
                const y0 = top + i * cell + gap / 2
                const s = cell - gap
                if (i === j)
                  return <circle key={`${i}-${j}`} cx={x0 + s / 2} cy={y0 + s / 2} r={Math.max(1.5, s / 7)} fill="var(--outline-variant)" />
                const r = rel(i, j)
                const d = degreeOf(r)
                const lineLit = active && (active[0] === i || active[1] === j)
                const dim = (activeDegree != null && d.key !== activeDegree) || (active != null && !lineLit)
                const strong = d.mix >= 80
                return (
                  <g key={`${i}-${j}`} opacity={dim ? (activeDegree != null ? 0.25 : 0.55) : 1}>
                    <rect x={x0} y={y0} width={s} height={s} rx={Math.min(8, s / 3.2)} fill={fill(i, j)} />
                    {s >= 24 && SHORT[r] && (
                      <text
                        x={x0 + s / 2}
                        y={y0 + s / 2}
                        dy="0.35em"
                        textAnchor="middle"
                        className="text-[0.625rem] font-[600]"
                        fill={strong ? "var(--background)" : "var(--foreground)"}
                      >
                        {SHORT[r]}
                      </text>
                    )}
                  </g>
                )
              })
            )}
            {active && active[0] !== active[1] && (
              <rect
                x={left + active[1] * cell + gap / 2 - 1.5}
                y={top + active[0] * cell + gap / 2 - 1.5}
                width={cell - gap + 3}
                height={cell - gap + 3}
                rx={Math.min(9, (cell - gap) / 3.2 + 1.5)}
                fill="none"
                stroke="var(--foreground)"
                strokeWidth={1.5}
              />
            )}
            {hoverCell &&
              hoverCell[0] !== hoverCell[1] &&
              (() => {
                const [i, j] = hoverCell
                const r = rel(i, j)
                const l1 = `${samples[i].name} and ${samples[j].name}`
                const l2 = `kinship ${kinship[i][j].toFixed(3)}${ibs0 ? `, IBS0 ${ibs0[i][j].toFixed(4)}` : ""}`
                const l3 = say(r).replace(/^./, (c) => c.toUpperCase())
                const w = Math.max(l1.length, l2.length, l3.length) * 6.6 + 24
                const cx = left + j * cell + cell
                const x0 = cx + 10 + w > width ? left + j * cell - 10 - w : cx + 10
                const y0 = Math.max(0, Math.min(height - 66, top + i * cell + cell / 2 - 33))
                return (
                  <g>
                    <rect x={x0} y={y0} width={w} height={66} rx={12} fill="var(--inverse-surface)" />
                    <text x={x0 + 12} y={y0 + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {l1}
                    </text>
                    <text x={x0 + 12} y={y0 + 36} className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.8}>
                      {l2}
                    </text>
                    <text x={x0 + 12} y={y0 + 53} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {l3}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {DEGREES.map((d, k) =>
            counts[k] || d.key === "none" ? (
              <span
                key={d.key}
                onPointerEnter={() => setHover({ degree: d.key })}
                onPointerLeave={() => setHover(null)}
                className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground transition-opacity", activeDegree != null && activeDegree !== d.key && "opacity-45")}
              >
                <span className="size-2.5 rounded-[3px]" style={{ background: d.mix ? `color-mix(in oklab, ${hue} ${d.mix}%, var(--surface-container))` : "var(--surface-container-highest)" }} />
                {d.label}
                <span className="text-muted-foreground tabular-nums">{counts[k]} {counts[k] === 1 ? "pair" : "pairs"}</span>
              </span>
            ) : null
          )}
        </div>
      )}
    </div>
  )
}

export { KinshipMatrix, type KinshipMatrixProps }
