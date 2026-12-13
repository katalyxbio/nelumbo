"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Peptide Coverage
 *
 * A protein's sequence as text, in rows of tens, with the peptides found
 * drawn under it as rounded bars:
 *
 * - Covered residues in the foreground, the rest faint, so the gaps read at
 *   a glance; the share covered and the count of peptides above.
 * - Each peptide a pill in its lane under the residues it spans, from pale
 *   to full colour with its intensity, continued on the next row when it
 *   wraps.
 * - Modified residues marked with a dot over the letter.
 * - Pointing at a bar or a residue lights a peptide and writes its span;
 *   `selectable` walks the peptides with the arrows and `onActiveChange`
 *   gets the one in focus.
 *
 *   <PeptideCoverage sequence={protein} peptides={[{ sequence: "FICTTGK", intensity: 2.1e6 }]} />
 *
 * Helpers: `digest` (trypsin, Lys-C, Glu-C or Asp-N, with missed
 * cleavages) and `coverage`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type CoveragePeptide = {
  /** The peptide; found in the protein when start is not given. */
  sequence?: string
  /** 1-based, inclusive. */
  start?: number
  end?: number
  intensity?: number
  /** Modified positions, 1-based in the protein. */
  mods?: { pos: number; label?: string }[]
  label?: string
}
export type PlacedPeptide = CoveragePeptide & { sequence: string; start: number; end: number }
export type CoverageFocus = PlacedPeptide | null

const ENZYMES = {
  trypsin: { after: "KR", notBefore: "P" },
  lysc: { after: "K", notBefore: "" },
  gluc: { after: "E", notBefore: "" },
  aspn: { before: "D" },
} as const

/** Cut a protein into peptides: 1-based spans, with up to `missed` missed cleavages. */
export function digest(sequence: string, { enzyme = "trypsin", missed = 0, minLength = 1, maxLength = Infinity }: { enzyme?: keyof typeof ENZYMES; missed?: number; minLength?: number; maxLength?: number } = {}) {
  const rule = ENZYMES[enzyme]
  const cuts = [0]
  for (let i = 1; i < sequence.length; i++) {
    const a = sequence[i - 1]
    const b = sequence[i]
    if ("before" in rule ? b === rule.before : rule.after.includes(a) && !(rule.notBefore && rule.notBefore.includes(b))) cuts.push(i)
  }
  cuts.push(sequence.length)
  const out: PlacedPeptide[] = []
  for (let i = 0; i < cuts.length - 1; i++)
    for (let m = 0; m <= missed && i + m + 1 < cuts.length; m++) {
      const s = cuts[i]
      const e = cuts[i + m + 1]
      if (e - s >= minLength && e - s <= maxLength) out.push({ sequence: sequence.slice(s, e), start: s + 1, end: e })
    }
  return out
}

function place(sequence: string, peptides: CoveragePeptide[]): PlacedPeptide[] {
  const out: PlacedPeptide[] = []
  for (const p of peptides) {
    let start = p.start
    if (start == null && p.sequence) {
      const k = sequence.indexOf(p.sequence)
      if (k < 0) continue
      start = k + 1
    }
    if (start == null) continue
    const end = p.end ?? start + (p.sequence?.length ?? 1) - 1
    out.push({ ...p, start, end, sequence: p.sequence ?? sequence.slice(start - 1, end) })
  }
  return out
}

/** Which residues the peptides cover, and the share. */
export function coverage(sequence: string, peptides: CoveragePeptide[]) {
  const covered = new Array<boolean>(sequence.length).fill(false)
  for (const p of place(sequence, peptides)) for (let i = p.start - 1; i < p.end && i < sequence.length; i++) covered[i] = true
  const count = covered.filter(Boolean).length
  return { covered, count, fraction: sequence.length ? count / sequence.length : 0 }
}

type PeptideCoverageProps = Omit<React.ComponentProps<"div">, "children"> & {
  sequence: string
  peptides: CoveragePeptide[]
  color?: Color
  /** Residues per row, a multiple of ten; as many as fit by default. */
  perRow?: number
  /** The share covered and the count, above the sequence. */
  summary?: boolean
  selectable?: boolean
  onActiveChange?: (focus: CoverageFocus) => void
}

const CH = 10.5 // a residue's pitch
const GAP = 9 // between tens
const GUTTER = 40
const LINE = 24 // the letters' line
const LANE = 9
const BAR = 6

function PeptideCoverage({ sequence, peptides, color = "blue", perRow, summary = true, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: PeptideCoverageProps) {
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

  const placed = React.useMemo(() => place(sequence, peptides).sort((a, b) => a.start - b.start || b.end - a.end), [sequence, peptides])
  const cov = React.useMemo(() => coverage(sequence, placed), [sequence, placed])
  const modAt = React.useMemo(() => {
    const m = new Map<number, string>()
    for (const p of placed) for (const d of p.mods ?? []) m.set(d.pos, d.label ?? "modified")
    return m
  }, [placed])

  const fit = Math.max(10, Math.floor((width - GUTTER + GAP) / (CH * 10 + GAP)) * 10)
  const per = perRow ?? fit
  const rows = Math.ceil(sequence.length / per)
  const xOf = (i: number) => GUTTER + (i % per) * CH + Math.floor((i % per) / 10) * GAP // 0-based residue's left edge

  // lanes per row: each peptide's piece on a row takes the first free lane
  const layout = React.useMemo(() => {
    const pieces: { p: number; row: number; s: number; e: number; lane: number }[] = []
    const lanesOf = new Array(rows).fill(0)
    for (let r = 0; r < rows; r++) {
      const r0 = r * per
      const r1 = Math.min(sequence.length, r0 + per) - 1
      const ends: number[] = []
      placed.forEach((p, k) => {
        const s = Math.max(p.start - 1, r0)
        const e = Math.min(p.end - 1, r1)
        if (s > e) return
        let lane = ends.findIndex((x) => x < s)
        if (lane < 0) lane = ends.push(-1) - 1
        ends[lane] = e
        pieces.push({ p: k, row: r, s, e, lane })
      })
      lanesOf[r] = ends.length
    }
    const tops: number[] = []
    let y = summary ? 30 : 4
    for (let r = 0; r < rows; r++) {
      tops.push(y)
      y += LINE + 4 + lanesOf[r] * LANE + 14
    }
    return { pieces, lanesOf, tops, total: y - 8 }
  }, [placed, rows, per, sequence.length, summary])

  const ints = placed.map((p) => p.intensity).filter((v): v is number => v != null && v > 0)
  const lo = ints.length ? Math.log(Math.min(...ints)) : 0
  const hi = ints.length ? Math.log(Math.max(...ints)) : 1
  const shade = (p: PlacedPeptide) => (p.intensity == null || hi === lo ? 1 : 0.35 + (0.65 * (Math.log(p.intensity) - lo)) / (hi - lo))

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (placed.length ? cursor : null) : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null ? (placed[active] ?? null) : null)
  }, [active, placed])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    const py = ev.clientY - b.top
    const r = layout.tops.findIndex((t, k) => py >= t && py < (layout.tops[k + 1] ?? layout.total + 8))
    if (r < 0) return null
    const t = layout.tops[r]
    // a bar under the pointer
    const lane = Math.floor((py - t - LINE - 4) / LANE)
    const inRow = layout.pieces.filter((q) => q.row === r)
    if (lane >= 0) {
      const q = inRow.find((q) => q.lane === lane && px >= xOf(q.s) - 2 && px <= xOf(q.e) + CH + 2)
      if (q) return q.p
    }
    // else the residue: the shortest peptide over it
    if (py < t + LINE + 4) {
      let best: number | null = null
      for (const q of inRow) {
        if (px >= xOf(q.s) && px <= xOf(q.e) + CH) {
          const p = placed[q.p]
          if (best == null || p.end - p.start < placed[best].end - placed[best].start) best = q.p
        }
      }
      return best
    }
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(placed.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = placed.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const pct = `${Math.round(cov.fraction * 100)}% covered`
  const describe = (p: PlacedPeptide) => `${p.label ?? p.sequence}, ${p.start}–${p.end}`
  const label = ariaLabel ?? `Peptide coverage of a ${sequence.length}-residue protein: ${pct} (${cov.count} residues) by ${placed.length} peptides`
  const ap = active != null ? placed[active] : null
  const col = `var(--${color})`

  return (
    <div data-slot="peptide-coverage" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: layout.total }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, placed.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": ap ? describe(ap) : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={layout.total} aria-hidden className="absolute inset-0 overflow-visible">
            {summary && (
              <text x={0} y={10} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                <tspan className="fill-foreground font-[640]">{pct}</tspan>
                {`, ${cov.count} of ${sequence.length} residues, ${placed.length} peptide${placed.length === 1 ? "" : "s"}`}
              </text>
            )}

            {Array.from({ length: rows }, (_, r) => {
              const t = layout.tops[r]
              const r0 = r * per
              const letters = sequence.slice(r0, r0 + per)
              return (
                <g key={r}>
                  <text x={GUTTER - 12} y={t + LINE / 2} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    {r0 + 1}
                  </text>
                  {/* the focused peptide's span, tinted */}
                  {ap &&
                    ap.start - 1 <= r0 + letters.length - 1 &&
                    ap.end - 1 >= r0 &&
                    (() => {
                      const s = Math.max(ap.start - 1, r0)
                      const e = Math.min(ap.end - 1, r0 + letters.length - 1)
                      return <rect x={xOf(s) - 2} y={t + 1} width={xOf(e) + CH - xOf(s) + 4} height={LINE - 2} rx={(LINE - 2) / 2} fill={`color-mix(in oklab, ${col} 16%, transparent)`} />
                    })()}
                  {[...letters].map((aa, k) => {
                    const i = r0 + k
                    const on = cov.covered[i]
                    const lit = ap && i >= ap.start - 1 && i <= ap.end - 1
                    return (
                      <g key={k}>
                        <text
                          x={xOf(i) + CH / 2}
                          y={t + LINE / 2}
                          dy="0.35em"
                          textAnchor="middle"
                          className={cn("font-mono text-[0.8125rem]", lit ? "font-[640]" : on ? "fill-foreground font-[520]" : "fill-muted-foreground font-[400] opacity-55")}
                          fill={lit ? col : undefined}
                        >
                          {aa}
                        </text>
                        {modAt.has(i + 1) && <circle cx={xOf(i) + CH / 2} cy={t - 1} r={2.25} fill="var(--amber)" />}
                      </g>
                    )
                  })}
                  {layout.pieces
                    .filter((q) => q.row === r)
                    .map((q, k) => {
                      const p = placed[q.p]
                      const lit = active === q.p
                      const dim = active != null && !lit
                      const tone = Math.round(shade(p) * 100)
                      const x0 = xOf(q.s) + 0.5
                      const x1 = xOf(q.e) + CH - 0.5
                      return (
                        <rect
                          key={k}
                          x={x0}
                          y={t + LINE + 4 + q.lane * LANE}
                          width={Math.max(BAR, x1 - x0)}
                          height={BAR}
                          rx={BAR / 2}
                          fill={
                            lit
                              ? col
                              : dim
                                ? `color-mix(in oklab, color-mix(in oklab, ${col} ${tone}%, var(--surface-container-high)) 35%, var(--surface-container))`
                                : `color-mix(in oklab, ${col} ${tone}%, var(--surface-container-high))`
                          }
                        />
                      )
                    })}
                </g>
              )
            })}

            {/* the focused peptide, named over its first row */}
            {ap &&
              (() => {
                const r = Math.floor((ap.start - 1) / per)
                const t = layout.tops[r]
                const text = `${describe(ap)}${ap.intensity != null ? `, ${ap.intensity.toExponential(1)}` : ""}${ap.mods?.length ? `, ${ap.mods.map((m) => m.label ?? "mod").join(", ")}` : ""}`
                const w = text.length * 6.5 + 18
                const x0 = Math.max(0, Math.min(width - w, xOf(ap.start - 1) - 4))
                const y = Math.max(0, t - 25)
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

export { PeptideCoverage, type PeptideCoverageProps }
