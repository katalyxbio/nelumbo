"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Variant Spectrum Plot
 *
 * What kinds of variants a call set holds, the first check of a VCF, in the
 * chart family's language:
 *
 * - Variant types as horizontal pill bars (SNVs, insertions, deletions, …)
 *   with their counts.
 * - The six substitution classes (C>A, C>G, C>T, T>A, T>C, T>G, each also
 *   standing for its reverse complement), transitions in one hue and
 *   transversions in another, with the transition to transversion ratio in a
 *   pill.
 * - Indel lengths as bars either side of zero, deletions to the left and
 *   insertions to the right, the last bar holding everything longer.
 * - Pointing at a bar reads it off; a chip lights a family of bars.
 *   `selectable` walks the bars with the arrows and `onActiveChange` gets the
 *   one in focus.
 *
 *   <VariantSpectrumPlot types={[{ label: "SNVs", count: 1_100_000 }]} substitutions={collapseSubstitutions(counts)} />
 *
 * Helpers: `collapseSubstitutions` folds the twelve ref>alt counts into the
 * six pyrimidine-reference classes, `titv` is the ratio of transitions to
 * transversions.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export const SUBSTITUTIONS = ["C>A", "C>G", "C>T", "T>A", "T>C", "T>G"] as const
export type Substitution = (typeof SUBSTITUTIONS)[number]
const COMP: Record<string, string> = { A: "T", C: "G", G: "C", T: "A" }
const TRANSITIONS = new Set<string>(["C>T", "T>C"])

export type VariantType = { label: string; count: number; color?: Color }
export type IndelLength = { length: number; count: number }
export type SpectrumFocus =
  | { kind: "type"; label: string; count: number }
  | { kind: "substitution"; label: Substitution; count: number; transition: boolean }
  | { kind: "indel"; length: number; count: number }
  | null

/**
 * Twelve counts keyed `"A>C"` and so on into the six classes with a
 * pyrimidine reference, adding a purine reference's counts to its reverse
 * complement (A>G to T>C).
 */
export function collapseSubstitutions(counts: Record<string, number>): { class: Substitution; count: number }[] {
  const out = Object.fromEntries(SUBSTITUTIONS.map((s) => [s, 0])) as Record<Substitution, number>
  for (const [k, n] of Object.entries(counts)) {
    const [r, a] = k.split(">")
    if (!r || !a || r === a) continue
    const key = r === "C" || r === "T" ? k : `${COMP[r]}>${COMP[a]}`
    if (key in out) out[key as Substitution] += n
  }
  return SUBSTITUTIONS.map((s) => ({ class: s, count: out[s] }))
}

/** Transitions over transversions of collapsed substitution counts. */
export function titv(subs: { class: string; count: number }[]) {
  let ti = 0
  let tv = 0
  for (const s of subs) {
    if (TRANSITIONS.has(s.class)) ti += s.count
    else tv += s.count
  }
  return tv ? ti / tv : 0
}

type VariantSpectrumPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  types?: VariantType[]
  substitutions?: { class: Substitution; count: number }[]
  indels?: IndelLength[]
  /** Hues for transitions and transversions. */
  colors?: [Color, Color]
  selectable?: boolean
  onActiveChange?: (focus: SpectrumFocus) => void
}

const fmtN = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1)}k` : Math.round(v).toLocaleString("en-US"))

function VariantSpectrumPlot({
  types,
  substitutions,
  indels,
  colors = ["blue", "orange"],
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: VariantSpectrumPlotProps) {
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

  const tiHue = `var(--${colors[0]})`
  const tvHue = `var(--${colors[1]})`
  const typeHues: Color[] = ["blue", "purple", "orange", "green", "cyan", "pink"]
  const wide = width >= 760
  const panels = [types && "types", substitutions && "subs", indels && "indels"].filter(Boolean) as ("types" | "subs" | "indels")[]
  const cols = wide ? panels.length : 1
  const GAP = 56
  const pw = Math.max(120, (width - 8 - GAP * (cols - 1)) / cols)
  const PH = 220
  const HEAD = 30
  const FOOT = 44
  const rowH = HEAD + PH + FOOT
  const rows = wide ? 1 : panels.length
  const total = rows * rowH + (rows - 1) * 16
  const origin = (p: "types" | "subs" | "indels") => {
    const k = panels.indexOf(p)
    return wide ? { x: 4 + k * (pw + GAP), y: 0 } : { x: 4, y: k * (rowH + 16) }
  }

  const [hover, setHover] = React.useState<SpectrumFocus>(null)
  const [fam, setFam] = React.useState<"ti" | "tv" | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const items: NonNullable<SpectrumFocus>[] = React.useMemo(
    () => [
      ...(types ?? []).map((t) => ({ kind: "type" as const, label: t.label, count: t.count })),
      ...(substitutions ?? []).map((s) => ({ kind: "substitution" as const, label: s.class, count: s.count, transition: TRANSITIONS.has(s.class) })),
      ...(indels ?? []).map((d) => ({ kind: "indel" as const, length: d.length, count: d.count })),
    ],
    [types, substitutions, indels],
  )
  const active = hover ?? (focused && selectable ? items[cursor] : null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  const key = active ? JSON.stringify(active) : ""
  React.useEffect(() => {
    cb.current?.(active)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const sameAs = (a: SpectrumFocus, b: SpectrumFocus) => a != null && b != null && JSON.stringify(a) === JSON.stringify(b)
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") setCursor((c) => Math.min(items.length - 1, c + 1))
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") setCursor((c) => Math.max(0, c - 1))
    else return
    ev.preventDefault()
  }

  const ratio = substitutions ? titv(substitutions) : 0
  const label =
    ariaLabel ??
    `Variant spectrum${types ? `: ${types.map((t) => `${fmtN(t.count)} ${t.label}`).join(", ")}` : ""}${substitutions ? `; Ti/Tv ${ratio.toFixed(2)}` : ""}${indels ? `; ${fmtN(indels.reduce((s, d) => s + d.count, 0))} indels` : ""}`

  const tip = (cx: number, cy: number, lines: [string, string][], bound: number) => {
    const tw = 190
    const th = 14 + lines.length * 20
    const tx = cx + 12 + tw > bound ? cx - 12 - tw : cx + 12
    const ty = Math.max(2, cy - th / 2)
    return (
      <g>
        <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
        {lines.map(([a, b], k) => (
          <g key={a}>
            <text x={tx + 12} y={ty + 19 + k * 20} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
              {a}
            </text>
            <text x={tx + tw - 12} y={ty + 19 + k * 20} textAnchor="end" className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)">
              {b}
            </text>
          </g>
        ))}
      </g>
    )
  }

  return (
    <div data-slot="variant-spectrum-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? { role: "group", tabIndex: 0, "aria-label": label, onKeyDown, onFocus: () => setFocused(true), onBlur: () => setFocused(false) }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {types &&
              (() => {
                const o = origin("types")
                const peak = Math.max(1, ...types.map((t) => t.count))
                const lw = 76
                const bh = Math.min(26, (PH - 8) / types.length - 8)
                const step = bh + 10
                return (
                  <g transform={`translate(${o.x} ${o.y})`}>
                    <text x={0} y={16} className="fill-muted-foreground text-[0.75rem] font-[500]">
                      Variant types
                    </text>
                    {types.map((t, i) => {
                      const c = `var(--${t.color ?? typeHues[i % typeHues.length]})`
                      const w = Math.max(bh, ((pw - lw - 64) * t.count) / peak)
                      const yy = HEAD + 4 + i * step
                      const me = { kind: "type" as const, label: t.label, count: t.count }
                      const hot = sameAs(active, me)
                      return (
                        <g key={t.label} opacity={active && !hot ? 0.45 : 1} onPointerEnter={() => setHover(me)} onPointerLeave={() => setHover(null)}>
                          <text x={0} y={yy + bh / 2} dy="0.35em" className="fill-foreground text-[0.75rem]">
                            {t.label}
                          </text>
                          <rect x={lw} y={yy} width={w} height={bh} rx={bh / 2} fill={c} />
                          <text x={lw + w + 8} y={yy + bh / 2} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                            {fmtN(t.count)}
                          </text>
                        </g>
                      )
                    })}
                  </g>
                )
              })()}
            {substitutions &&
              (() => {
                const o = origin("subs")
                const peak = Math.max(1, ...substitutions.map((s) => s.count))
                const mag = 10 ** Math.floor(Math.log10(peak))
                const yStep = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => peak / s <= 4) ?? mag * 10
                const yTop = Math.ceil(peak / yStep) * yStep
                const ih = PH - 8
                const y = (v: number) => HEAD + 4 + ih - (v / yTop) * ih
                const slot = (pw - 46) / substitutions.length
                const bw = Math.min(34, slot * 0.7)
                const txt = `Ti/Tv ${ratio.toFixed(2)}`
                const w = txt.length * 6.8 + 22
                return (
                  <g transform={`translate(${o.x} ${o.y})`}>
                    <text x={0} y={16} className="fill-muted-foreground text-[0.75rem] font-[500]">
                      Substitutions
                    </text>
                    {[0, yStep * 2, yStep * 4].filter((v) => v <= yTop).map((v) => (
                      <text key={v} x={pw - 40 + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                        {fmtN(v)}
                      </text>
                    ))}
                    {substitutions.map((s, i) => {
                      const ti = TRANSITIONS.has(s.class)
                      const c = ti ? tiHue : tvHue
                      const h = Math.max(s.count ? 3 : 0, y(0) - y(s.count))
                      const cx = i * slot + slot / 2
                      const me = { kind: "substitution" as const, label: s.class, count: s.count, transition: ti }
                      const hot = sameAs(active, me)
                      const dim = (fam != null && fam !== (ti ? "ti" : "tv")) || (active && !hot && active.kind === "substitution")
                      return (
                        <g key={s.class} opacity={dim ? 0.3 : 1} onPointerEnter={() => setHover(me)} onPointerLeave={() => setHover(null)}>
                          <rect x={i * slot} y={HEAD} width={slot} height={PH + 8} fill="transparent" />
                          <rect x={cx - bw / 2} y={y(0) - h} width={bw} height={h} rx={Math.min(bw / 2, 8)} fill={c} />
                          <text x={cx} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem]">
                            {s.class}
                          </text>
                        </g>
                      )
                    })}
                    <line x1={0} x2={pw - 40} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
                    <rect x={pw - 40 - w} y={HEAD + 2} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${tiHue} 18%, var(--background))`} />
                    <text x={pw - 40 - w / 2} y={HEAD + 13} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
                      {txt}
                    </text>
                  </g>
                )
              })()}
            {indels &&
              (() => {
                const o = origin("indels")
                const lens = indels.map((d) => d.length)
                const lo = Math.min(...lens)
                const hi = Math.max(...lens)
                const peak = Math.max(1, ...indels.map((d) => d.count))
                const mag = 10 ** Math.floor(Math.log10(peak))
                const yStep = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => peak / s <= 4) ?? mag * 10
                const yTop = Math.ceil(peak / yStep) * yStep
                const ih = PH - 8
                const y = (v: number) => HEAD + 4 + ih - (v / yTop) * ih
                const n = hi - lo + 1
                const slot = (pw - 46) / n
                const bw = Math.max(2, Math.min(24, slot * 0.72))
                const xo = (l: number) => (l - lo) * slot + slot / 2
                return (
                  <g transform={`translate(${o.x} ${o.y})`}>
                    <text x={0} y={16} className="fill-muted-foreground text-[0.75rem] font-[500]">
                      Indel length
                    </text>
                    {[0, yStep * 2, yStep * 4].filter((v) => v <= yTop).map((v) => (
                      <text key={v} x={pw - 40 + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                        {fmtN(v)}
                      </text>
                    ))}
                    {indels.map((d) => {
                      const ins = d.length > 0
                      const c = ins ? "var(--green)" : "var(--red)"
                      const h = Math.max(d.count ? 3 : 0, y(0) - y(d.count))
                      const me = { kind: "indel" as const, length: d.length, count: d.count }
                      const hot = sameAs(active, me)
                      const dim = active && !hot && active.kind === "indel"
                      return (
                        <g key={d.length} opacity={dim ? 0.4 : 1} onPointerEnter={() => setHover(me)} onPointerLeave={() => setHover(null)}>
                          <rect x={xo(d.length) - slot / 2} y={HEAD} width={slot} height={PH + 8} fill="transparent" />
                          <rect x={xo(d.length) - bw / 2} y={y(0) - h} width={bw} height={h} rx={Math.min(bw / 2, 6)} fill={c} />
                        </g>
                      )
                    })}
                    <line x1={0} x2={pw - 40} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
                    {indels
                      .filter((d) => d.length === lo || d.length === hi || Math.abs(d.length) % 5 === 0)
                      .map((d) => (
                        <text key={d.length} x={xo(d.length)} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                          {d.length > 0 ? `+${d.length}` : d.length === lo ? `≤${d.length}` : d.length}
                        </text>
                      ))}
                    <text x={pw - 40} y={y(0) + 38} textAnchor="end" className="fill-muted-foreground text-[0.6875rem]">
                      Deletions left, insertions right
                    </text>
                  </g>
                )
              })()}
            {active &&
              (() => {
                const panel = active.kind === "type" ? "types" : active.kind === "substitution" ? "subs" : "indels"
                const o = origin(panel)
                const lines: [string, string][] =
                  active.kind === "type"
                    ? [[active.label, `${active.count.toLocaleString("en-US")}`]]
                    : active.kind === "substitution"
                      ? [
                          [active.label, `${active.count.toLocaleString("en-US")}`],
                          [active.transition ? "Transition" : "Transversion", ""],
                        ]
                      : [
                          [active.length > 0 ? `Insertion of ${active.length}` : `Deletion of ${-active.length}`, `${active.count.toLocaleString("en-US")}`],
                        ]
                return <g transform={`translate(${o.x} ${o.y + HEAD + 40})`}>{tip(pw / 2, 0, lines, pw)}</g>
              })()}
          </svg>
        )}
      </div>
      {substitutions && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["ti", "Transitions", tiHue, "C>T, T>C (A>G, G>A)"],
              ["tv", "Transversions", tvHue, "the other four"],
            ] as const
          ).map(([k, name, c, sub]) => (
            <span
              key={k}
              onPointerEnter={() => setFam(k)}
              onPointerLeave={() => setFam(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", fam && fam !== k && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${c} ${fam === k ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: c }} />
              {name}
              <span className="text-muted-foreground">{sub}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { VariantSpectrumPlot, type VariantSpectrumPlotProps }
