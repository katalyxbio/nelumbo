"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Oncoprint
 *
 * Which genes are altered in which tumours, a gene a row and a sample a
 * column, in the chart family's language:
 *
 * - Every cell a softly rounded tile on the surface; a copy-number change
 *   fills it (amplification red, deep deletion blue), a mutation is a
 *   smaller pill inside it in its type's colour, so a gene amplified and
 *   mutated in one sample shows both.
 * - Genes sorted by how often they are altered, samples sorted so each
 *   gene's alterations line up from the left (the usual oncoprint sort,
 *   which makes mutual exclusivity visible as a staircase).
 * - The share of samples altered beside each gene, a bar per gene on the
 *   right split by type, a bar per sample on top counting its alterations,
 *   and clinical tracks above the genes.
 * - Pointing at a cell names the alteration and lights its row and column;
 *   `selectable` walks the genes with the arrows and `onActiveChange` gets
 *   the gene and, under the pointer, the sample.
 *
 *   <Oncoprint alterations={[{ sample: "T01", gene: "TP53", type: "missense", label: "R175H" }]} />
 *
 * Helpers: `oncoprintOrder` (the gene and sample order).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type AlterationType = "amp" | "gain" | "deep-del" | "shallow-del" | "missense" | "truncating" | "inframe" | "splice" | "fusion"
export type Alteration = { sample: string; gene: string; type: AlterationType; label?: string }
export type ClinicalTrack = { name: string; values: Record<string, string>; colors?: Record<string, Color> }
export type OncoprintFocus = { gene: string | null; sample: string | null; alterations: Alteration[] } | null

const KIND: Record<AlterationType, { cna: boolean; name: string; color: string }> = {
  amp: { cna: true, name: "Amplification", color: "var(--red)" },
  gain: { cna: true, name: "Gain", color: "color-mix(in oklab, var(--red) 45%, var(--red-container))" },
  "deep-del": { cna: true, name: "Deep deletion", color: "var(--blue)" },
  "shallow-del": { cna: true, name: "Shallow deletion", color: "color-mix(in oklab, var(--blue) 45%, var(--blue-container))" },
  missense: { cna: false, name: "Missense", color: "var(--green)" },
  truncating: { cna: false, name: "Truncating", color: "var(--foreground)" },
  inframe: { cna: false, name: "In-frame", color: "var(--amber)" },
  splice: { cna: false, name: "Splice", color: "var(--orange)" },
  fusion: { cna: false, name: "Fusion", color: "var(--purple)" },
}
const TYPE_ORDER: AlterationType[] = ["amp", "gain", "deep-del", "shallow-del", "truncating", "missense", "inframe", "splice", "fusion"]
const HUES: Color[] = ["blue", "green", "amber", "purple", "red", "cyan", "orange", "pink"]

/** Genes by how many samples they alter; samples sorted so each gene's alterations line up from the left. */
export function oncoprintOrder(alterations: Alteration[], samples?: string[], genes?: string[]) {
  const allSamples = samples ?? [...new Set(alterations.map((a) => a.sample))]
  const hit = new Map<string, Set<string>>()
  for (const a of alterations) {
    if (!hit.has(a.gene)) hit.set(a.gene, new Set())
    hit.get(a.gene)!.add(a.sample)
  }
  const g = genes ?? [...hit.keys()].sort((a, b) => (hit.get(b)?.size ?? 0) - (hit.get(a)?.size ?? 0) || a.localeCompare(b))
  const key = (s: string) => g.map((gene) => (hit.get(gene)?.has(s) ? "0" : "1")).join("")
  const s = [...allSamples].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
  return { genes: g, samples: s }
}

type OncoprintProps = Omit<React.ComponentProps<"div">, "children"> & {
  alterations: Alteration[]
  /** Every sample profiled, altered or not; the altered ones by default. */
  samples?: string[]
  /** The genes, in order; by frequency by default. */
  genes?: string[]
  tracks?: ClinicalTrack[]
  /** Keep the given sample order instead of sorting. */
  keepOrder?: boolean
  rowHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: OncoprintFocus) => void
}

function Oncoprint({ alterations, samples, genes, tracks = [], keepOrder = false, rowHeight = 22, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: OncoprintProps) {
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

  const order = React.useMemo(() => {
    const o = oncoprintOrder(alterations, samples, genes)
    return keepOrder && samples ? { genes: o.genes, samples } : o
  }, [alterations, samples, genes, keepOrder])
  const G = order.genes
  const S = order.samples
  const cell = React.useMemo(() => {
    const m = new Map<string, Alteration[]>()
    for (const a of alterations) {
      const k = `${a.gene}\u0000${a.sample}`
      if (!m.has(k)) m.set(k, [])
      m.get(k)!.push(a)
    }
    return m
  }, [alterations])
  const at = (g: string, s: string) => cell.get(`${g}\u0000${s}`) ?? []
  const perGene = G.map((g) => {
    const by = new Map<AlterationType, number>()
    let n = 0
    for (const s of S) {
      const as = at(g, s)
      if (as.length) n++
      // one count per sample per type
      for (const t of new Set(as.map((a) => a.type))) by.set(t, (by.get(t) ?? 0) + 1)
    }
    return { n, by }
  })
  const perSample = S.map((s) => G.reduce((k, g) => k + at(g, s).length, 0))
  const maxSample = Math.max(1, ...perSample)
  const maxGene = Math.max(1, ...perGene.map((p) => [...p.by.values()].reduce((a, b) => a + b, 0)))
  const present = TYPE_ORDER.filter((t) => perGene.some((p) => p.by.has(t)))

  // ---- layout
  const labelW = Math.max(56, Math.max(...G.map((g) => g.length), ...tracks.map((t) => t.name.length * 0.9)) * 7.4 + 14)
  const pctW = 40
  const barW = 64
  const x0 = labelW + pctW
  const gridW = Math.max(40, width - x0 - barW - 12)
  const cw = gridW / Math.max(1, S.length)
  const gap = cw >= 6 ? 1.5 : cw >= 3.5 ? 0.75 : 0
  const topBar = 36
  const trackH = 12
  const tracksTop = topBar + 6
  const gridTop = tracksTop + tracks.length * (trackH + 3) + (tracks.length ? 6 : 0)
  const total = gridTop + G.length * rowHeight + 4
  const cx = (j: number) => x0 + j * cw

  // ---- focus
  const [hover, setHover] = React.useState<{ g: number | null; s: number | null } | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const activeG = hover ? hover.g : focused && selectable ? cursor : selected
  const activeS = hover ? hover.s : null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (activeG == null && activeS == null) return cb.current?.(null)
    const g = activeG != null ? G[activeG] : null
    const s = activeS != null ? S[activeS] : null
    cb.current?.({ gene: g, sample: s, alterations: alterations.filter((a) => (g == null || a.gene === g) && (s == null || a.sample === s)) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeG, activeS, G, S])

  const locate = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const j = mx >= x0 && mx < x0 + gridW ? Math.floor((mx - x0) / cw) : null
    const i = my >= gridTop && my < gridTop + G.length * rowHeight ? Math.floor((my - gridTop) / rowHeight) : null
    if (i == null && j == null) return null
    if (i == null && my > gridTop) return null
    return { g: i, s: j != null && j < S.length ? j : null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") j = Math.min(G.length - 1, j + 1)
    else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const pct = (i: number) => `${Math.round((perGene[i].n / Math.max(1, S.length)) * 100)}%`
  const altered = S.filter((s) => G.some((g) => at(g, s).length)).length
  const label = ariaLabel ?? `Oncoprint of ${G.length} genes in ${S.length} samples, ${altered} altered: ${G.map((g, i) => `${g} ${pct(i)}`).join(", ")}`

  const trackColor = (t: ClinicalTrack, v: string) => {
    if (t.colors?.[v]) return `var(--${t.colors[v]})`
    const vals = [...new Set(Object.values(t.values))].sort()
    return `var(--${HUES[vals.indexOf(v) % HUES.length]})`
  }

  // the pill for what is under the pointer
  const tip = (() => {
    if (!hover || hover.g == null || hover.s == null) return null
    const g = G[hover.g]
    const s = S[hover.s]
    const as = at(g, s)
    const text = `${g}, ${s}: ${as.length ? as.map((a) => `${KIND[a.type].name.toLowerCase()}${a.label ? ` ${a.label}` : ""}`).join(", ") : "not altered"}`
    const w = text.length * 6.5 + 18
    const x = Math.max(0, Math.min(width - w, cx(hover.s) + cw / 2 - w / 2))
    const y = gridTop + hover.g * rowHeight - 28
    return { text, w, x, y: y < 0 ? gridTop + (hover.g + 1) * rowHeight + 4 : y }
  })()

  return (
    <div data-slot="oncoprint" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(locate(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, G.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": activeG != null ? `${G[activeG]}: altered in ${perGene[activeG].n} of ${S.length} samples (${pct(activeG)})` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = locate(ev)
                setSelected(h?.g ?? null)
                if (h?.g != null) setCursor(h.g)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* alterations per sample */}
            <text x={labelW - 10} y={topBar - 6} textAnchor="end" className="fill-muted-foreground text-[0.6875rem]">
              Alterations
            </text>
            {S.map((s, j) => {
              const h = (perSample[j] / maxSample) * (topBar - 6)
              const dim = activeS != null && activeS !== j
              return h > 0 ? <rect key={s} x={cx(j) + gap / 2} y={topBar - h} width={Math.max(0.5, cw - gap)} height={h} rx={Math.min(2, (cw - gap) / 2)} fill="var(--outline)" opacity={dim ? 0.4 : 1} /> : null
            })}

            {/* clinical tracks */}
            {tracks.map((t, k) => {
              const y = tracksTop + k * (trackH + 3)
              return (
                <g key={t.name}>
                  <text x={labelW - 10} y={y + trackH / 2} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.6875rem]">
                    {t.name}
                  </text>
                  {S.map((s, j) =>
                    t.values[s] != null ? (
                      <rect key={s} x={cx(j) + gap / 2} y={y} width={Math.max(0.5, cw - gap)} height={trackH} rx={Math.min(3, (cw - gap) / 2)} fill={trackColor(t, t.values[s])} opacity={activeS != null && activeS !== j ? 0.4 : 0.85} />
                    ) : null
                  )}
                </g>
              )
            })}

            {/* the grid */}
            {G.map((g, i) => {
              const y = gridTop + i * rowHeight
              const rowLit = activeG === i
              const rowDim = activeG != null && !rowLit
              const h = rowHeight - 3
              return (
                <g key={g}>
                  {rowLit && <rect x={-4} y={y - 1} width={width + 8} height={rowHeight + 1} rx={(rowHeight + 1) / 2} fill="var(--surface-container)" />}
                  <text x={labelW - 10} y={y + rowHeight / 2} dy="0.35em" textAnchor="end" className={cn("text-[0.8125rem] italic", rowLit ? "fill-foreground font-[640]" : "fill-foreground font-[520]")}>
                    {g}
                  </text>
                  <text x={labelW + pctW - 10} y={y + rowHeight / 2} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                    {pct(i)}
                  </text>
                  {S.map((s, j) => {
                    const as = at(g, s)
                    const x = cx(j) + gap / 2
                    const w = Math.max(0.5, cw - gap)
                    const dim = rowDim || (activeS != null && activeS !== j && !rowLit)
                    const cna = as.find((a) => KIND[a.type].cna)
                    const muts = as.filter((a) => !KIND[a.type].cna)
                    const r = Math.min(3, w / 2)
                    return (
                      <g key={s} opacity={dim ? 0.4 : 1}>
                        <rect x={x} y={y + 1.5} width={w} height={h} rx={r} fill={cna ? KIND[cna.type].color : "var(--surface-container-high)"} />
                        {muts.slice(0, 2).map((m, k) => {
                          const mh = muts.length > 1 ? h / 4 : h / 3
                          const my = muts.length > 1 ? y + 1.5 + h / 2 - mh - 1 + k * (mh + 2) : y + 1.5 + (h - mh) / 2
                          return <rect key={k} x={x} y={my} width={w} height={mh} rx={Math.min(mh / 2, w / 2)} fill={KIND[m.type].color} />
                        })}
                      </g>
                    )
                  })}
                  {/* frequency by type, on the right */}
                  {(() => {
                    let bx = x0 + gridW + 12
                    return TYPE_ORDER.filter((t) => perGene[i].by.has(t)).map((t) => {
                      const w = (perGene[i].by.get(t)! / maxGene) * (barW - 4)
                      const r = <rect key={t} x={bx} y={y + rowHeight / 2 - 4} width={Math.max(1, w - 1)} height={8} rx={Math.min(4, w / 2)} fill={KIND[t].color} opacity={rowDim ? 0.4 : 1} />
                      bx += w
                      return r
                    })
                  })()}
                </g>
              )
            })}

            {/* the column under the pointer */}
            {activeS != null && <rect x={cx(activeS) - 1} y={gridTop - 2} width={cw + 2} height={G.length * rowHeight + 3} rx={Math.min(5, cw / 2 + 1)} fill="none" stroke="var(--foreground)" strokeWidth={1.5} />}

            {tip && (
              <g>
                <rect x={tip.x} y={tip.y} width={tip.w} height={22} rx={11} fill="var(--inverse-surface)" />
                <text x={tip.x + tip.w / 2} y={tip.y + 11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                  {tip.text}
                </text>
              </g>
            )}
          </svg>
        )}
      </div>

      {/* the legend: alteration types, then each track's values */}
      <div className="flex flex-wrap items-center gap-1.5">
        {present.map((t) => (
          <span key={t} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className={cn("rounded-full", KIND[t].cna ? "h-3 w-2" : "h-1.5 w-2.5")} style={{ background: KIND[t].color }} />
            {KIND[t].name}
          </span>
        ))}
        {tracks.map((t) =>
          [...new Set(Object.values(t.values))].sort().map((v) => (
            <span key={`${t.name}-${v}`} className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground" style={{ background: `color-mix(in oklab, ${trackColor(t, v)} 14%, transparent)` }}>
              <span className="size-2.5 rounded-full" style={{ background: trackColor(t, v) }} />
              {v}
            </span>
          ))
        )}
      </div>
    </div>
  )
}

export { Oncoprint, type OncoprintProps }
