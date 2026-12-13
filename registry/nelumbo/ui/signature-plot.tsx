"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Signature Plot
 *
 * A mutational spectrum in the 96 single-base-substitution contexts COSMIC
 * uses, in the chart family's language:
 *
 * - Six groups, one per substitution (C>A, C>G, C>T, T>A, T>C, T>G), each
 *   in its own hue, headed by a pill; within a group, the 16 contexts
 *   (5′ base, 3′ base) as bars with rounded tops.
 * - The share of all substitutions on a value axis on the right, no grid.
 * - The contexts written under the bars when there is room, the mutated
 *   base in the group's colour.
 * - `compare` hangs a second spectrum (a reference signature, or a
 *   reconstruction) below, and the cosine similarity of the two is written
 *   beside it.
 * - Pointing at a bar names its context and share; `selectable` walks the
 *   six groups with the arrows and `onActiveChange` gets the context or
 *   group in focus.
 *
 *   <SignaturePlot counts={{ "A[C>T]G": 120, "C[C>T]G": 98, … }} />
 *
 * Helpers: `SBS96` (the contexts in COSMIC's order), `spectrumFromCounts`,
 * `cosineSimilarity`, and `contextOf` (a substitution and its neighbours to
 * its pyrimidine-centred context).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export const SUBSTITUTIONS = ["C>A", "C>G", "C>T", "T>A", "T>C", "T>G"] as const
export type Substitution = (typeof SUBSTITUTIONS)[number]
const BASES = ["A", "C", "G", "T"]

/** The 96 contexts, as COSMIC writes and orders them: A[C>A]A, A[C>A]C, … T[T>G]T. */
export const SBS96: string[] = SUBSTITUTIONS.flatMap((s) => BASES.flatMap((a) => BASES.map((b) => `${a}[${s}]${b}`)))

const COMP: Record<string, string> = { A: "T", C: "G", G: "C", T: "A" }

/** A substitution with its neighbours (ref and alt the middle base, on the strand given) to its pyrimidine-centred context. */
export function contextOf(before: string, ref: string, alt: string, after: string) {
  if (ref === "C" || ref === "T") return `${before}[${ref}>${alt}]${after}`
  // a purine: read the other strand
  return `${COMP[after]}[${COMP[ref]}>${COMP[alt]}]${COMP[before]}`
}

/** Counts by context to shares in SBS96 order, summing to 1. */
export function spectrumFromCounts(counts: Record<string, number>) {
  const v = SBS96.map((c) => counts[c] ?? 0)
  const t = v.reduce((a, b) => a + b, 0) || 1
  return v.map((x) => x / t)
}

export function cosineSimilarity(a: number[], b: number[]) {
  let ab = 0
  let aa = 0
  let bb = 0
  for (let i = 0; i < a.length; i++) {
    ab += a[i] * (b[i] ?? 0)
    aa += a[i] ** 2
    bb += (b[i] ?? 0) ** 2
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0
}

export type SignatureFocus = { context: string | null; substitution: Substitution; share: number; compare?: number } | null

const HUE: Record<Substitution, Color | "neutral" | "grey"> = { "C>A": "blue", "C>G": "neutral", "C>T": "red", "T>A": "grey", "T>C": "green", "T>G": "pink" }
const fillOf = (s: Substitution) => (HUE[s] === "neutral" ? "var(--foreground)" : HUE[s] === "grey" ? "var(--outline)" : `var(--${HUE[s]})`)

type SignaturePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Counts or shares by context (A[C>T]G), or 96 numbers in SBS96 order. */
  counts: Record<string, number> | number[]
  compare?: Record<string, number> | number[]
  /** Names of the two spectra. */
  names?: [string, string]
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: SignatureFocus) => void
}

const toShares = (x: Record<string, number> | number[]) => {
  if (Array.isArray(x)) {
    const t = x.reduce((a, b) => a + b, 0) || 1
    return x.map((v) => v / t)
  }
  return spectrumFromCounts(x)
}

function SignaturePlot({ counts, compare, names, height, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: SignaturePlotProps) {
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

  const a = React.useMemo(() => toShares(counts), [counts])
  const b = React.useMemo(() => (compare ? toShares(compare) : null), [compare])
  const cos = b ? cosineSimilarity(a, b) : null
  const nice = (m: number) => {
    const p = [0.02, 0.04, 0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1]
    return p.find((v) => v >= m) ?? 1
  }
  // one scale for both, so the two read against each other
  const maxA = nice(Math.max(...a, ...(b ?? [])) * 1.05)
  const maxB = maxA

  // ---- layout
  const PAD = { l: 4, r: 44, t: 34 }
  const iw = Math.max(96, width - PAD.l - PAD.r)
  const groupGap = 8
  const bw = (iw - groupGap * 5) / 96
  const showContexts = bw >= 9
  const half = b ? 120 : 170
  const total = height ?? PAD.t + half + (showContexts ? 34 : 12) + (b ? half + 8 : 0) + 8
  const base = PAD.t + half
  const ctxH = showContexts ? 34 : 12
  const base2 = base + ctxH
  const xOf = (i: number) => PAD.l + i * bw + Math.floor(i / 16) * groupGap
  const hA = (v: number) => (v / maxA) * (half - 8)
  const hB = (v: number) => (v / maxB) * (half - 8)

  // ---- focus
  const [hover, setHover] = React.useState<{ i: number; low: boolean } | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const group = hover ? Math.floor(hover.i / 16) : focused && selectable ? cursor : selected
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (hover) return cb.current?.({ context: SBS96[hover.i], substitution: SUBSTITUTIONS[Math.floor(hover.i / 16)], share: a[hover.i], compare: b?.[hover.i] })
    if (group != null) {
      const s = a.slice(group * 16, group * 16 + 16).reduce((x, y) => x + y, 0)
      return cb.current?.({ context: null, substitution: SUBSTITUTIONS[group], share: s, compare: b ? b.slice(group * 16, group * 16 + 16).reduce((x, y) => x + y, 0) : undefined })
    }
    cb.current?.(null)
  }, [hover, group, a, b])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    for (let i = 0; i < 96; i++) if (mx >= xOf(i) - 0.5 && mx < xOf(i) + bw + 0.5) return { i, low: !!b && my > base2 }
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(5, j + 1)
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

  const groupShare = SUBSTITUTIONS.map((_, g) => a.slice(g * 16, g * 16 + 16).reduce((x, y) => x + y, 0))
  const label =
    ariaLabel ??
    `Mutational spectrum in 96 contexts: ${SUBSTITUTIONS.map((s, g) => `${s} ${Math.round(groupShare[g] * 100)}%`).join(", ")}${cos != null ? `; cosine similarity to ${names?.[1] ?? "the comparison"} ${cos.toFixed(3)}` : ""}`
  const pct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`
  const ticks = (m: number) => [m, m / 2]

  return (
    <div data-slot="signature-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": 5,
              "aria-valuenow": cursor,
              "aria-valuetext": group != null ? `${SUBSTITUTIONS[group]}: ${pct(groupShare[group])} of substitutions` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                const g = h ? Math.floor(h.i / 16) : null
                setSelected(g)
                if (g != null) setCursor(g)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* group heads */}
            {SUBSTITUTIONS.map((s, g) => {
              const x0 = xOf(g * 16)
              const w = xOf(g * 16 + 15) + bw - x0
              const lit = group === g
              return (
                <g key={s} opacity={group != null && !lit ? 0.5 : 1}>
                  <rect x={x0} y={2} width={w} height={20} rx={10} fill={lit ? fillOf(s) : `color-mix(in oklab, ${fillOf(s)} 16%, transparent)`} />
                  <text x={x0 + w / 2} y={12} dy="0.35em" textAnchor="middle" className="font-mono text-[0.75rem] font-[600]" fill={lit ? "var(--background)" : "var(--foreground)"}>
                    {s}
                  </text>
                </g>
              )
            })}

            {/* the value axis, on the right */}
            {ticks(maxA).map((t) => (
              <text key={`a${t}`} x={PAD.l + iw + 10} y={base - hA(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {pct(t)}
              </text>
            ))}
            {b &&
              ticks(maxB).map((t) => (
                <text key={`b${t}`} x={PAD.l + iw + 10} y={base2 + hB(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {pct(t)}
                </text>
              ))}

            {/* bars */}
            {a.map((v, i) => {
              const s = SUBSTITUTIONS[Math.floor(i / 16)]
              const g = Math.floor(i / 16)
              const lit = hover?.i === i
              const dim = (group != null && group !== g) || (hover != null && !lit)
              const h = Math.max(v > 0 ? 1.5 : 0, hA(v))
              const w = Math.max(1, bw - (bw > 4 ? 1.5 : 0.5))
              const rr = Math.min(w / 2, 3)
              return (
                <g key={i} opacity={dim ? 0.4 : 1}>
                  {h > 0 && <path d={`M${xOf(i)},${base}V${base - h + rr}Q${xOf(i)},${base - h} ${xOf(i) + rr},${base - h}H${xOf(i) + w - rr}Q${xOf(i) + w},${base - h} ${xOf(i) + w},${base - h + rr}V${base}Z`} fill={fillOf(s)} />}
                  {b &&
                    (() => {
                      const hb = Math.max(b[i] > 0 ? 1.5 : 0, hB(b[i]))
                      if (!hb) return null
                      const y = base2
                      return <path d={`M${xOf(i)},${y}V${y + hb - rr}Q${xOf(i)},${y + hb} ${xOf(i) + rr},${y + hb}H${xOf(i) + w - rr}Q${xOf(i) + w},${y + hb} ${xOf(i) + w},${y + hb - rr}V${y}Z`} fill={`color-mix(in oklab, ${fillOf(s)} 55%, var(--surface-container-high))`} />
                    })()}
                </g>
              )
            })}
            <rect x={PAD.l} y={base} width={iw} height={1.5} rx={0.75} fill="var(--outline-variant)" />
            {b && <rect x={PAD.l} y={base2 - 1.5} width={iw} height={1.5} rx={0.75} fill="var(--outline-variant)" />}

            {/* contexts, written downward under each bar */}
            {showContexts &&
              SBS96.map((c, i) => {
                const s = SUBSTITUTIONS[Math.floor(i / 16)]
                const cx = xOf(i) + bw / 2 - 0.5
                return (
                  <text key={c} x={cx} y={base + 6} transform={`rotate(90 ${cx} ${base + 6})`} dy="0.35em" className="font-mono text-[0.625rem] fill-muted-foreground" opacity={group != null && group !== Math.floor(i / 16) ? 0.4 : 1}>
                    {c[0]}
                    <tspan fill={fillOf(s)} className="font-[700]">
                      {c[2]}
                    </tspan>
                    {c[6]}
                  </text>
                )
              })}

            {b && names && (
              <>
                <text x={PAD.l} y={base2 + half - 2} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  {names[1]}
                  {cos != null && <tspan className="fill-foreground font-[600]">{`  cosine ${cos.toFixed(3)}`}</tspan>}
                </text>
              </>
            )}

            {/* the context in focus */}
            {hover &&
              (() => {
                const i = hover.i
                const v = hover.low && b ? b[i] : a[i]
                const text = `${SBS96[i]} ${pct(v)}${b && !hover.low ? `, ${names?.[1] ?? "compare"} ${pct(b[i])}` : ""}`
                const w = text.length * 6.5 + 18
                const cx = xOf(i) + bw / 2
                const x0 = Math.max(0, Math.min(width - w, cx - w / 2))
                const y = hover.low && b ? base2 + hB(v) + 6 : Math.max(24, base - hA(v) - 30)
                return (
                  <g>
                    <rect x={x0} y={y} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={y + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
    </div>
  )
}

export { SignaturePlot, type SignaturePlotProps }
