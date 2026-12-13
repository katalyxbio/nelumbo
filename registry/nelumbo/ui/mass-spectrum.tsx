"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Mass Spectrum
 *
 * A fragment (MS/MS) spectrum of a peptide in the chart family's language:
 *
 * - Peaks as thin rounded sticks; those matched to a fragment in full colour
 *   (b ions blue, y ions red, others amber), the rest pale.
 * - The strongest matches named in pills above their sticks, stacked rather
 *   than overlapping, and the rest left to the pointer.
 * - The peptide written across the top with its fragment ladder: a blue hook
 *   below each break a b ion covers, a red hook above each a y ion covers.
 * - Relative intensity on the right, m/z along the bottom, no grid.
 * - `mirror` draws a second spectrum (a library or predicted one) downward
 *   from the same baseline, for a head-to-tail comparison.
 * - Pointing at a stick names it; `selectable` walks the matched peaks with
 *   the arrows and `onActiveChange` gets the one in focus.
 *
 *   const ions = fragmentIons("TITLEVEPSDTIENVK", { charges: [1, 2] })
 *   <MassSpectrum peptide="TITLEVEPSDTIENVK" peaks={annotate(peaks, ions)} />
 *
 * Helpers: `fragmentIons` (b and y ions, monoisotopic, with modifications
 * written as `C[+57.021]`), `annotate` (matches peaks to ions within a
 * tolerance), `peptideMass` and `precursorMz`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type FragmentIon = { type: "b" | "y" | "a" | "precursor" | (string & {}); n: number; charge: number; mz: number; loss?: string }
export type SpectrumPeak = { mz: number; intensity: number; ion?: FragmentIon | null }
export type SpectrumFocus = (SpectrumPeak & { relative: number; mirror: boolean }) | null

// ---- chemistry

const RESIDUE: Record<string, number> = {
  G: 57.02146,
  A: 71.03711,
  S: 87.03203,
  P: 97.05276,
  V: 99.06841,
  T: 101.04768,
  C: 103.00919,
  L: 113.08406,
  I: 113.08406,
  N: 114.04293,
  D: 115.02694,
  Q: 128.05858,
  K: 128.09496,
  E: 129.04259,
  M: 131.04049,
  H: 137.05891,
  F: 147.06841,
  U: 150.95364,
  R: 156.10111,
  Y: 163.06333,
  W: 186.07931,
}
const PROTON = 1.007276
const WATER = 18.010565
const CO = 27.994915

/** Residues of a peptide written like `PEPC[+57.021]TIDEK`: each letter's mass with its modification. */
export function parsePeptide(peptide: string) {
  const out: { aa: string; mass: number; mod?: number }[] = []
  const re = /([A-Z])(?:\[([+-]?\d+(?:\.\d+)?)\])?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(peptide))) {
    const base = RESIDUE[m[1]]
    if (base == null) throw new Error(`Unknown residue ${m[1]}`)
    const mod = m[2] != null ? Number(m[2]) : undefined
    out.push({ aa: m[1], mass: base + (mod ?? 0), mod })
  }
  return out
}

/** The neutral monoisotopic mass of a peptide. */
export function peptideMass(peptide: string) {
  return parsePeptide(peptide).reduce((s, r) => s + r.mass, WATER)
}

/** The precursor's m/z at a charge. */
export function precursorMz(peptide: string, charge = 2) {
  return (peptideMass(peptide) + charge * PROTON) / charge
}

/** b and y (and if asked, a) fragment ions of a peptide, at each charge, sorted by m/z. */
export function fragmentIons(peptide: string, { charges = [1], types = ["b", "y"] }: { charges?: number[]; types?: ("a" | "b" | "y")[] } = {}): FragmentIon[] {
  const res = parsePeptide(peptide)
  const n = res.length
  const ions: FragmentIon[] = []
  let pre = 0
  const prefix = res.map((r) => (pre += r.mass))
  let suf = 0
  const suffix = [...res].reverse().map((r) => (suf += r.mass))
  for (let i = 1; i < n; i++) {
    for (const z of charges) {
      if (types.includes("b")) ions.push({ type: "b", n: i, charge: z, mz: (prefix[i - 1] + z * PROTON) / z })
      if (types.includes("a")) ions.push({ type: "a", n: i, charge: z, mz: (prefix[i - 1] - CO + z * PROTON) / z })
      if (types.includes("y")) ions.push({ type: "y", n: i, charge: z, mz: (suffix[i - 1] + WATER + z * PROTON) / z })
    }
  }
  return ions.sort((a, b) => a.mz - b.mz)
}

/** Each peak with the ion it matches within `tolerance` (Da, or ppm when `ppm`), the closest one, else null. */
export function annotate(peaks: { mz: number; intensity: number }[], ions: FragmentIon[], { tolerance = 0.02, ppm = false }: { tolerance?: number; ppm?: boolean } = {}): SpectrumPeak[] {
  return peaks.map((p) => {
    const tol = ppm ? (p.mz * tolerance) / 1e6 : tolerance
    let best: FragmentIon | null = null
    let d = Infinity
    for (const ion of ions) {
      const e = Math.abs(ion.mz - p.mz)
      if (e <= tol && e < d) {
        best = ion
        d = e
      }
    }
    return { ...p, ion: best }
  })
}

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹"
export function ionName(ion: FragmentIon) {
  const z = ion.charge > 1 ? String(ion.charge).replace(/\d/g, (c) => SUP[+c]) + "⁺" : ""
  if (ion.type === "precursor") return `[M+${ion.charge}H]${ion.charge > 1 ? SUP[ion.charge] : ""}⁺`
  return `${ion.type}${ion.n}${z}${ion.loss ? `−${ion.loss}` : ""}`
}

// ---- the chart

type MassSpectrumProps = Omit<React.ComponentProps<"div">, "children"> & {
  peaks: SpectrumPeak[]
  /** The peptide, for the ladder across the top (modifications as `C[+57.021]`). */
  peptide?: string
  /** A second spectrum drawn downward, matched the same way. */
  mirror?: SpectrumPeak[]
  /** Names of the two spectra, for the right-hand axis. */
  names?: [string, string]
  /** m/z range; the peaks' own by default. */
  domain?: [number, number]
  /** How many matched peaks get a pill without pointing (the strongest first). */
  labels?: number
  colors?: { b?: Color; y?: Color; other?: Color }
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: SpectrumFocus) => void
}

function niceStep(span: number, target: number) {
  const raw = span / target
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p
}

function MassSpectrum({
  peaks,
  peptide,
  mirror,
  names,
  domain,
  labels = 14,
  colors,
  height = 320,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: MassSpectrumProps) {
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

  const colOf = (ion?: FragmentIon | null) =>
    !ion ? "var(--outline-variant)" : `var(--${ion.type === "b" || ion.type === "a" ? (colors?.b ?? "blue") : ion.type === "y" ? (colors?.y ?? "red") : (colors?.other ?? "amber")})`

  const residues = React.useMemo(() => (peptide ? parsePeptide(peptide) : []), [peptide])
  const all = React.useMemo(() => [...peaks, ...(mirror ?? [])], [peaks, mirror])
  const [d0, d1] = React.useMemo(() => {
    if (domain) return domain
    const lo = Math.min(...all.map((p) => p.mz))
    const hi = Math.max(...all.map((p) => p.mz))
    const s = niceStep(hi - lo, 8)
    return [Math.max(0, Math.floor((lo - s * 0.3) / s) * s), Math.ceil((hi + s * 0.3) / s) * s]
  }, [all, domain])
  const max0 = Math.max(1e-9, ...peaks.map((p) => p.intensity))
  const max1 = Math.max(1e-9, ...(mirror ?? []).map((p) => p.intensity))

  // ---- layout
  const ladder = residues.length > 0 ? 54 : 0
  const PAD = { l: 4, r: 46, t: ladder + 8, b: 28 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const base = mirror ? PAD.t + ih / 2 : PAD.t + ih
  const room = 26 // kept above the tallest stick for its pill
  const up = (mirror ? ih / 2 : ih) - room
  const down = mirror ? ih / 2 - 6 : 0
  const x = (mz: number) => PAD.l + ((mz - d0) / (d1 - d0)) * iw
  const yUp = (rel: number) => base - rel * up
  const yDown = (rel: number) => base + rel * down

  const mzTicks = React.useMemo(() => {
    const s = niceStep(d1 - d0, Math.max(3, Math.floor(iw / 90)))
    const out: number[] = []
    for (let v = Math.ceil(d0 / s) * s; v <= d1 + 1e-9; v += s) out.push(Math.round(v * 1e6) / 1e6)
    return out.filter((v) => x(v) > PAD.l + 14 && x(v) < PAD.l + iw - 14)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d0, d1, iw])

  // ---- pills for the strongest matches, stacked rather than overlapping
  const pills = React.useMemo(() => {
    const placed: { x0: number; x1: number; y: number; i: number; text: string }[] = []
    if (!width) return placed
    const order = peaks
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.ion)
      .sort((a, b) => b.p.intensity - a.p.intensity)
      .slice(0, labels)
    for (const { p, i } of order) {
      const text = ionName(p.ion!)
      const w = text.length * 6.4 + 14
      const cx = x(p.mz)
      const x0 = Math.max(PAD.l, Math.min(PAD.l + iw - w, cx - w / 2))
      let y = yUp(p.intensity / max0) - 24
      // move up past any pill in the way, or past a taller stick under it
      for (let tries = 0; tries < 6; tries++) {
        const hit = placed.find((q) => q.x0 < x0 + w + 3 && x0 < q.x1 + 3 && Math.abs(q.y - y) < 21)
        const stick = peaks.some((o) => o !== p && x(o.mz) > x0 - 2 && x(o.mz) < x0 + w + 2 && yUp(o.intensity / max0) < y + 20)
        if (!hit && !stick) break
        y = (hit ? Math.min(hit.y, y) : y) - 21
      }
      if (y < PAD.t - 6) continue
      placed.push({ x0, x1: x0 + w, y, i, text })
    }
    return placed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peaks, labels, width, height, d0, d1, max0, ladder])

  // ---- the ladder: which breaks each series covers
  const seen = React.useMemo(() => {
    const b = new Set<number>()
    const y = new Set<number>()
    for (const p of peaks) {
      if (p.ion?.type === "b" || p.ion?.type === "a") b.add(p.ion.n)
      if (p.ion?.type === "y") y.add(p.ion.n)
    }
    return { b, y }
  }, [peaks])

  // ---- focus
  type Item = { p: SpectrumPeak; mirror: boolean }
  const items = React.useMemo<Item[]>(() => [...peaks.map((p) => ({ p, mirror: false })), ...(mirror ?? []).map((p) => ({ p, mirror: true }))], [peaks, mirror])
  const walk = React.useMemo(() => items.map((it, i) => (it.p.ion && !it.mirror ? i : -1)).filter((i) => i >= 0).sort((a, b) => items[a].p.mz - items[b].p.mz), [items])
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (walk[cursor] ?? null) : selected)
  const focusOf = (i: number | null): SpectrumFocus => {
    if (i == null || !items[i]) return null
    const { p, mirror: m } = items[i]
    return { ...p, relative: p.intensity / (m ? max1 : max0), mirror: m }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, items])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - r.left
    const py = ev.clientY - r.top
    if (py < PAD.t - 10 || py > height - PAD.b + 6) return null
    const low = !!mirror && py > base
    let best: number | null = null
    let score = Infinity
    items.forEach((it, i) => {
      if (it.mirror !== low) return
      const d = Math.abs(x(it.p.mz) - px)
      // the nearest stick within reach, taller ones winning ties
      const s = d - (it.p.intensity / (it.mirror ? max1 : max0)) * 3
      if (d < 9 && s < score) {
        score = s
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") j = Math.min(walk.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") j = Math.max(0, j - 1)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = walk.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(walk[j])
  }

  const describe = (f: SpectrumFocus) => (f ? `${f.ion ? `${ionName(f.ion)}, ` : ""}m/z ${f.mz.toFixed(2)}, ${Math.round(f.relative * 100)}%` : "")
  const matched = peaks.filter((p) => p.ion).length
  const label =
    ariaLabel ??
    `Fragment spectrum${peptide ? ` of ${residues.map((r) => r.aa).join("")}` : ""}: ${peaks.length} peaks, ${matched} matched (${seen.b.size} b, ${seen.y.size} y)${mirror ? `, mirrored against ${mirror.length} peaks` : ""}`

  const af = focusOf(active)
  const ai = active != null ? items[active] : null

  // ladder geometry
  const n = residues.length
  const step = n ? Math.min(30, (iw - 20) / n) : 0
  const lx0 = PAD.l + (iw - step * n) / 2
  const ly = 30

  return (
    <div data-slot="mass-spectrum" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": Math.max(0, walk.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": af ? describe(af) : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                const j = i == null ? -1 : walk.indexOf(i)
                if (j >= 0) setCursor(j)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {/* the peptide and its ladder */}
            {n > 0 && (
              <g>
                {residues.map((r, i) => (
                  <g key={i}>
                    <text x={lx0 + step * (i + 0.5)} y={ly} dy="0.35em" textAnchor="middle" className="fill-foreground font-mono text-[0.9375rem] font-[560]">
                      {r.aa}
                    </text>
                    {r.mod != null && <circle cx={lx0 + step * (i + 0.5)} cy={ly - 13} r={2.5} fill="var(--amber)" />}
                  </g>
                ))}
                {residues.slice(1).map((_, k) => {
                  const i = k + 1 // the break after i residues
                  const bx = lx0 + step * i
                  const hasB = seen.b.has(i)
                  const hasY = seen.y.has(n - i)
                  const hk = Math.min(7, step * 0.3)
                  return (
                    <g key={i} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeWidth={2}>
                      {hasB && <path d={`M${bx},${ly - 4}L${bx},${ly + 12}L${bx - hk},${ly + 12}`} stroke={colOf({ type: "b", n: i, charge: 1, mz: 0 })} />}
                      {hasY && <path d={`M${bx},${ly + 4}L${bx},${ly - 12}L${bx + hk},${ly - 12}`} stroke={colOf({ type: "y", n: n - i, charge: 1, mz: 0 })} />}
                      {!hasB && !hasY && <line x1={bx} x2={bx} y1={ly - 3} y2={ly + 3} stroke="var(--outline-variant)" strokeWidth={1.5} />}
                    </g>
                  )
                })}
              </g>
            )}

            {/* the sticks */}
            {items.map((it, i) => {
              const rel = it.p.intensity / (it.mirror ? max1 : max0)
              const cx = x(it.p.mz)
              if (cx < PAD.l - 1 || cx > PAD.l + iw + 1) return null
              const y1 = it.mirror ? yDown(rel) : yUp(rel)
              const dim = active != null && active !== i && !!it.p.ion
              const w = it.p.ion ? 2.5 : 1.75
              const top = Math.min(base, y1)
              const h = Math.max(w, Math.abs(y1 - base))
              return <rect key={i} x={cx - w / 2} y={top} width={w} height={h} rx={w / 2} fill={dim ? `color-mix(in oklab, ${colOf(it.p.ion)} 40%, var(--surface-container))` : colOf(it.p.ion)} />
            })}

            {/* baseline */}
            <rect x={PAD.l} y={base - 0.75} width={iw} height={1.5} rx={0.75} fill="var(--outline-variant)" />

            {/* pills */}
            {pills.map((q) => {
              const p = peaks[q.i]
              const cx = x(p.mz)
              const top = yUp(p.intensity / max0)
              const lit = active === q.i
              const col = colOf(p.ion)
              return (
                <g key={q.i} opacity={active != null && !lit ? 0.5 : 1}>
                  {q.y + 18 < top - 3 && <line x1={cx} x2={cx} y1={q.y + 18} y2={top - 3} stroke={col} strokeWidth={1} strokeDasharray="1 3" strokeLinecap="round" />}
                  <rect x={q.x0} y={q.y} width={q.x1 - q.x0} height={18} rx={9} fill={`color-mix(in oklab, ${col} 18%, var(--background))`} />
                  <text x={(q.x0 + q.x1) / 2} y={q.y + 9} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill={col}>
                    {q.text}
                  </text>
                </g>
              )
            })}

            {/* the value axis, on the right */}
            {(mirror ? [1, 0.5, 0, -0.5, -1] : [1, 0.5, 0]).map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={v >= 0 ? yUp(v) : yDown(-v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {Math.abs(v) * 100}%
              </text>
            ))}
            {mirror && names && (
              <>
                <text x={PAD.l} y={PAD.t - 2} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  {names[0]}
                </text>
                <text x={PAD.l} y={height - PAD.b - 6} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  {names[1]}
                </text>
              </>
            )}

            {/* m/z */}
            {mzTicks.map((t) => (
              <text key={t} x={x(t)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l + iw + 10} y={height - 8} className="fill-muted-foreground text-[0.75rem] italic">
              m/z
            </text>

            {/* the focused peak */}
            {af &&
              ai &&
              (() => {
                const cx = x(af.mz)
                const y1 = ai.mirror ? yDown(af.relative) : yUp(af.relative)
                const text = describe(af)
                const w = text.length * 6.5 + 18
                const x0 = Math.max(PAD.l, Math.min(PAD.l + iw - w, cx - w / 2))
                const py = ai.mirror ? Math.min(height - PAD.b - 24, y1 + 8) : Math.max(PAD.t - 8, y1 - 30)
                return (
                  <g>
                    <rect x={cx - 2} y={Math.min(base, y1) - 1} width={4} height={Math.abs(y1 - base) + 2} rx={2} fill={af.ion ? colOf(af.ion) : "var(--foreground)"} />
                    <rect x={x0} y={py} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={py + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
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

export { MassSpectrum, type MassSpectrumProps }
