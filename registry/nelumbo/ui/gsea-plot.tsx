"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo GSEA Plot
 *
 * A gene set enrichment result as it is read, three panels over one ranked
 * list of genes, in the chart family's language:
 *
 * - The running enrichment score, a 3px line over a soft gradient to zero,
 *   its peak (the enrichment score) marked with a ring and named.
 * - The set's genes as a barcode of ticks on a pale track, the leading edge
 *   (the genes before the peak, which carry the enrichment) in full color.
 * - The ranked list metric itself, positive in one color and negative in
 *   the other, with where it crosses zero.
 * - Pointing anywhere along the list draws a focus line through the panels
 *   and names the rank, the gene, and whether it is in the set; `selectable`
 *   makes the plot one keyboard stop where Left and Right walk the set's
 *   genes, and `onActiveChange` gets them.
 *
 *   <GSEAPlot ranked={stats} set={HALLMARK_HYPOXIA} name="Hypoxia" nes={2.41} padj={0.0004} />
 *
 * Helpers: `enrichmentScore` (the running score, its peak, hits and the
 * leading edge, by the weighted Kolmogorov–Smirnov statistic of Subramanian
 * et al., 2005).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type RankedGene = { gene: string; score: number }

export type GSEAFocus = { rank: number; gene: string; score: number; running: number; inSet: boolean; leadingEdge: boolean } | null

/**
 * The running enrichment score along `ranked` (sorted by score, highest
 * first, here), stepping up at each gene of `set` in proportion to
 * |score|^weight and down evenly at every other gene.
 */
export function enrichmentScore(ranked: RankedGene[], set: Iterable<string>, weight = 1) {
  const sorted = [...ranked].sort((a, b) => b.score - a.score)
  const inSet = new Set(set)
  const n = sorted.length
  const hits: number[] = []
  let nr = 0
  sorted.forEach((g, i) => {
    if (inSet.has(g.gene)) {
      hits.push(i)
      nr += Math.abs(g.score) ** weight
    }
  })
  const miss = 1 / Math.max(1, n - hits.length)
  const curve = new Float64Array(n)
  let run = 0
  let es = 0
  let peak = 0
  const hitSet = new Set(hits)
  for (let i = 0; i < n; i++) {
    run += hitSet.has(i) ? (nr ? Math.abs(sorted[i].score) ** weight / nr : 0) : -miss
    curve[i] = run
    if (Math.abs(run) > Math.abs(es)) {
      es = run
      peak = i
    }
  }
  const leadingEdge = hits.filter((i) => (es >= 0 ? i <= peak : i >= peak)).map((i) => sorted[i].gene)
  return { sorted, curve, es, peak, hits, leadingEdge, size: hits.length }
}

type GSEAPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Every gene with its ranking metric (a signed statistic, log2 fold change); sorted here. */
  ranked: RankedGene[]
  /** The gene set. */
  set: Iterable<string>
  /** The set's name, over the plot. */
  name?: string
  /** Normalized enrichment score and adjusted p-value from your GSEA run, shown beside the name. */
  nes?: number
  padj?: number
  /** The score's weight: 1 is GSEA's default, 0 the classic Kolmogorov–Smirnov. */
  weight?: number
  /** The running score's color. Default green. */
  color?: Color
  /** The metric's colors, positive and negative. Default red and blue. */
  colors?: { positive?: Color; negative?: Color }
  /** Names of the two ends of the list: ["Hypoxia", "Normoxia"]. */
  ends?: [string, string]
  /** Height of the running score panel in px. Default 200. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: GSEAFocus) => void
}

const AXIS_W = 48
const BAR_H = 26
const METRIC_H = 64
const GAP = 14

function GSEAPlot({
  ranked,
  set,
  name,
  nes,
  padj,
  weight = 1,
  color = "green",
  colors,
  ends,
  height = 200,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: GSEAPlotProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const uid = React.useId().replace(/:/g, "")
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const setArr = React.useMemo(() => [...set], [set])
  const r = React.useMemo(() => enrichmentScore(ranked, setArr, weight), [ranked, setArr, weight])
  const n = r.sorted.length
  const c = `var(--${color})`
  const pos = `var(--${colors?.positive ?? "red"})`
  const neg = `var(--${colors?.negative ?? "blue"})`

  // ---- layout: score, barcode, metric, axis
  const top = 14
  const scoreTop = top
  const barTop = scoreTop + height + GAP
  const metricTop = barTop + BAR_H + GAP
  const axisTop = metricTop + METRIC_H + 8
  const total = axisTop + 26 + (ends ? 4 : 0)
  const iw = Math.max(1, width - AXIS_W - 2)
  const x = React.useCallback((i: number) => 2 + (i / Math.max(1, n - 1)) * iw, [n, iw])
  const rankAt = (px: number) => Math.max(0, Math.min(n - 1, Math.round(((px - 2) / iw) * (n - 1))))

  let lo = 0
  let hi = 0
  for (const v of r.curve) {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  const span = hi - lo || 1
  lo -= span * 0.06
  hi += span * 0.08
  const sy = (v: number) => scoreTop + ((hi - v) / (hi - lo)) * height
  // the metric's scale stops at its 99th percentile, so a few extreme genes do not flatten the rest
  const mMax = React.useMemo(() => {
    const a = r.sorted.map((g) => Math.abs(g.score)).sort((p, q) => p - q)
    return a[Math.floor(a.length * 0.99)] || a[a.length - 1] || 1
  }, [r])
  const my = (v: number) => metricTop + METRIC_H / 2 - (Math.max(-mMax, Math.min(mMax, v)) / mMax) * (METRIC_H / 2)

  // ---- the curve, one point per pixel column at its extreme, so thousands of genes draw as one smooth line
  const path = React.useMemo(() => {
    if (!width || !n) return { line: "", area: "", metricPos: "", metricNeg: "" }
    const cols = Math.max(2, Math.round(iw))
    const pts: [number, number][] = []
    const mPts: [number, number][] = []
    for (let k = 0; k < cols; k++) {
      const a = Math.floor((k / cols) * n)
      const b = Math.max(a + 1, Math.floor(((k + 1) / cols) * n))
      let ext = r.curve[a]
      let m = r.sorted[a].score
      for (let i = a; i < b && i < n; i++) {
        if (Math.abs(r.curve[i]) > Math.abs(ext)) ext = r.curve[i]
        if (Math.abs(r.sorted[i].score) > Math.abs(m)) m = r.sorted[i].score
      }
      const px = x((a + Math.min(b, n) - 1) / 2)
      pts.push([px, sy(ext)])
      mPts.push([px, my(m)])
    }
    const line = `M${x(0)},${sy(0)}` + pts.map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`).join("") + `L${x(n - 1)},${sy(0)}`
    const area = line + "Z"
    const z = my(0)
    const half = (sign: 1 | -1) =>
      `M${mPts[0][0]},${z}` + mPts.map(([px, py]) => `L${px.toFixed(1)},${(sign === 1 ? Math.min(py, z) : Math.max(py, z)).toFixed(1)}`).join("") + `L${mPts[mPts.length - 1][0]},${z}Z`
    return { line, area, metricPos: half(1), metricNeg: half(-1) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, width, iw, n, hi, lo, height, mMax])

  const zeroCross = React.useMemo(() => {
    const i = r.sorted.findIndex((g) => g.score < 0)
    return i < 0 ? null : i
  }, [r])
  const leading = new Set(r.leadingEdge)

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState<number>(r.hits[0] ?? 0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const setGenes = React.useMemo(() => new Set(setArr), [setArr])
  const focusOf = (i: number | null): GSEAFocus => {
    if (i == null || !r.sorted[i]) return null
    const g = r.sorted[i]
    return { rank: i + 1, gene: g.gene, score: g.score, running: r.curve[i], inSet: setGenes.has(g.gene), leadingEdge: leading.has(g.gene) }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, r])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - b.left
    if (px < 0 || px > iw + 4) return null
    const i = rankAt(px)
    // snap to a gene of the set within 4px, since those are what one points at
    let best = i
    let bd = 4
    for (const h of r.hits) {
      const d = Math.abs(x(h) - px)
      if (d < bd) {
        bd = d
        best = h
      }
    }
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const hits = r.hits
    if (!hits.length) return
    const k = Math.max(0, hits.indexOf(cursor))
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = hits[Math.min(hits.length - 1, k + 1)]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = hits[Math.max(0, k - 1)]
    else if (ev.key === "Home") next = hits[0]
    else if (ev.key === "End") next = hits[hits.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  // ---- ticks
  const yStep = (() => {
    const raw = (hi - lo) / 4
    const p = 10 ** Math.floor(Math.log10(raw))
    return ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p
  })()
  const yTicks: number[] = []
  for (let v = Math.ceil(lo / yStep) * yStep; v <= hi; v += yStep) yTicks.push(Math.round(v * 1000) / 1000)
  const xStep = (() => {
    const raw = n / Math.max(2, Math.floor(iw / 90))
    const p = 10 ** Math.floor(Math.log10(raw))
    return ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p
  })()
  const xTicks: number[] = []
  for (let v = 0; v <= n; v += xStep) xTicks.push(v)
  const fmtRank = (v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))

  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `Enrichment of ${name ?? "a gene set"} (${r.size} of ${setArr.length} genes in a list of ${n.toLocaleString("en-US")}): enrichment score ${r.es.toFixed(2)} at rank ${r.peak + 1}, leading edge ${r.leadingEdge.length} genes${nes != null ? `, NES ${nes.toFixed(2)}` : ""}${padj != null ? `, adjusted p ${padj < 0.001 ? "below 0.001" : padj.toFixed(3)}` : ""}`
  const peakX = x(r.peak)
  const peakY = sy(r.es)
  const esText = `ES ${r.es.toFixed(2)}`
  const esW = esText.length * 6.6 + 16
  const esLeft = peakX + 12 + esW > iw ? peakX - 12 - esW : peakX + 12

  return (
    <div data-slot="gsea-plot" className={cn("grid w-full gap-3", className)} {...props}>
      {(name || nes != null || padj != null) && (
        <div className="flex flex-wrap items-center gap-2">
          {name && <span className="text-[0.875rem] font-semibold text-foreground">{name}</span>}
          {nes != null && (
            <span className="inline-flex h-6 items-center rounded-full bg-surface-container px-2.5 text-[0.75rem] tabular-nums text-foreground">
              NES {nes > 0 ? "+" : ""}
              {nes.toFixed(2)}
            </span>
          )}
          {padj != null && (
            <span className="inline-flex h-6 items-center rounded-full bg-surface-container px-2.5 text-[0.75rem] tabular-nums text-foreground">
              {padj < 0.001 ? "FDR < 0.001" : `FDR ${padj.toFixed(3)}`}
            </span>
          )}
          <span className="inline-flex h-6 items-center rounded-full bg-surface-container px-2.5 text-[0.75rem] tabular-nums text-muted-foreground">
            {r.size} genes, {r.leadingEdge.length} leading
          </span>
        </div>
      )}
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
              "aria-valuemin": 1,
              "aria-valuemax": n,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `Rank ${f.rank}, ${f.gene}${f.inSet ? ", in the set" : ""}${f.leadingEdge ? ", leading edge" : ""}, running score ${f.running.toFixed(2)}` : label,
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
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              <linearGradient id={`${uid}-up`} x1="0" x2="0" y1={sy(r.es >= 0 ? hi : lo)} y2={sy(0)} gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor={c} stopOpacity={0.32} />
                <stop offset="1" stopColor={c} stopOpacity={0.02} />
              </linearGradient>
            </defs>

            {/* running score: zero, the area, the line, the peak */}
            {yTicks.map((t) => (
              <text key={t} x={iw + 16} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tracking-[0.02em] tabular-nums">
                {t.toFixed(yStep < 0.1 ? 2 : 1)}
              </text>
            ))}
            <path d={path.area} fill={`url(#${uid}-up)`} />
            <line x1={2} x2={iw + 2} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            <path d={path.line} fill="none" stroke={c} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            <line x1={peakX} x2={peakX} y1={peakY} y2={sy(0)} stroke={c} strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            <circle cx={peakX} cy={peakY} r={6} fill="var(--background)" stroke={c} strokeWidth={3} />
            {active == null && (
              <g>
                <rect x={esLeft} y={peakY - 11} width={esW} height={22} rx={11} fill="var(--inverse-surface)" />
                <text x={esLeft + esW / 2} y={peakY} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                  {esText}
                </text>
              </g>
            )}

            {/* the set's genes: a barcode on a pale track, the leading edge in full color */}
            <rect x={2} y={barTop} width={iw} height={BAR_H} rx={BAR_H / 2} fill="var(--surface-container)" />
            <rect
              x={r.es >= 0 ? 2 : peakX}
              y={barTop}
              width={r.es >= 0 ? Math.max(BAR_H, peakX - 2) : Math.max(BAR_H, iw + 2 - peakX)}
              height={BAR_H}
              rx={BAR_H / 2}
              fill={`color-mix(in oklab, ${c} 14%, var(--surface-container))`}
            />
            {r.hits.map((h) => {
              const lead = leading.has(r.sorted[h].gene)
              return <line key={h} x1={x(h)} x2={x(h)} y1={barTop + 6} y2={barTop + BAR_H - 6} stroke={lead ? c : "var(--muted-foreground)"} strokeWidth={1.5} strokeLinecap="round" />
            })}

            {/* the ranked metric: positive and negative halves, and where it crosses zero */}
            <path d={path.metricPos} fill={`color-mix(in oklab, ${pos} 55%, var(--background))`} />
            <path d={path.metricNeg} fill={`color-mix(in oklab, ${neg} 55%, var(--background))`} />
            <line x1={2} x2={iw + 2} y1={my(0)} y2={my(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {zeroCross != null && (
              <text x={x(zeroCross)} y={metricTop - 2} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                0 at {zeroCross.toLocaleString("en-US")}
              </text>
            )}
            <text x={iw + 16} y={my(mMax * 0.8)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
              {mMax >= 10 ? Math.round(mMax) : mMax.toFixed(1)}
            </text>
            <text x={iw + 16} y={my(-mMax * 0.8)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
              −{mMax >= 10 ? Math.round(mMax) : mMax.toFixed(1)}
            </text>

            {/* ranks, and the two ends of the list */}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={x(Math.min(t, n - 1))} x2={x(Math.min(t, n - 1))} y1={axisTop} y2={axisTop + 4} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={x(Math.min(t, n - 1))} y={axisTop + 18} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {fmtRank(t)}
                </text>
              </g>
            ))}
            {ends && (
              <>
                <text x={4} y={metricTop + 12} className="fill-foreground text-[0.6875rem] font-[600]">
                  {ends[0]}
                </text>
                <text x={iw} y={metricTop + METRIC_H - 4} textAnchor="end" className="fill-foreground text-[0.6875rem] font-[600]">
                  {ends[1]}
                </text>
              </>
            )}

            {/* focus: a line through the panels, a ring on the score, the gene named */}
            {active != null &&
              (() => {
                const g = r.sorted[active]
                const ax = x(active)
                const ay = sy(r.curve[active])
                const inSet = setGenes.has(g.gene)
                const text = `${active + 1}. ${g.gene}${inSet ? "" : ", not in set"}`
                const w = text.length * 6.6 + 16
                const lx = ax + 12 + w > iw ? ax - 12 - w : ax + 12
                return (
                  <g className="pointer-events-none">
                    <line x1={ax} x2={ax} y1={scoreTop} y2={metricTop + METRIC_H} stroke="var(--foreground)" strokeWidth={2} strokeLinecap="round" />
                    <circle cx={ax} cy={ay} r={6} fill="var(--background)" stroke="var(--foreground)" strokeWidth={3} />
                    <rect x={lx} y={ay - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ay} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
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

export { GSEAPlot, type GSEAPlotProps }
