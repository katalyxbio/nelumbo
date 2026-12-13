"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Fst Scan
 *
 * Differentiation between populations along a stretch of genome, the scan
 * that finds where selection pulled one population away from the others,
 * in the chart family's language:
 *
 * - Fst in windows along the chromosome, one soft area and line per pair of
 *   populations, the windows in each pair's top tail (`quantile`) marked
 *   with dots so the peaks stand out of the background.
 * - Genes you name sit under the axis on the same scale, a rounded body and
 *   the name in italics; the one under the pointer is lit.
 * - The value axis on the right, positions in Mb, no grid.
 * - Pointing along the scan puts a rule at that window and lists every
 *   pair's Fst there; a pair's chip lights it and pales the others.
 *   `selectable` walks the windows with the arrows and `onActiveChange` gets
 *   the window in focus.
 *
 *   <FstScan chr="2" series={[{ name: "CEU vs YRI", windows: [{ start: 135.7e6, end: 135.75e6, fst: 0.61 }] }]} />
 *
 * Helpers: `hudsonFst` (one site's numerator and denominator from allele
 * frequencies) and `windowFst` (sites to windows, a ratio of sums).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "orange", "green", "purple", "cyan", "pink", "amber", "red"]

export type FstWindow = { start: number; end: number; fst: number; sites?: number }
export type FstSeries = { name: string; windows: FstWindow[]; color?: Color }
export type FstGene = { name: string; start: number; end: number }
export type FstFocus = { start: number; end: number; values: { name: string; fst: number | null }[] } | null

/**
 * Hudson's Fst at one biallelic site (Bhatia et al. 2013), as a numerator
 * and denominator so windows are a ratio of sums, not a mean of ratios.
 * `p1`, `p2` are allele frequencies; `n1`, `n2` the allele counts sampled.
 */
export function hudsonFst(p1: number, n1: number, p2: number, n2: number) {
  const num = (p1 - p2) ** 2 - (p1 * (1 - p1)) / (n1 - 1) - (p2 * (1 - p2)) / (n2 - 1)
  const den = p1 * (1 - p2) + p2 * (1 - p1)
  return { num, den }
}

/** Sites with a numerator and denominator to windows of `size` bp, sliding by `step`. */
export function windowFst(sites: { pos: number; num: number; den: number }[], size: number, step = size, minSites = 10): FstWindow[] {
  if (!sites.length) return []
  const s = [...sites].sort((a, b) => a.pos - b.pos)
  const out: FstWindow[] = []
  let lo = 0
  const first = Math.floor(s[0].pos / step) * step
  for (let start = first; start <= s[s.length - 1].pos; start += step) {
    const end = start + size
    while (lo < s.length && s[lo].pos < start) lo++
    let num = 0
    let den = 0
    let n = 0
    for (let i = lo; i < s.length && s[i].pos < end; i++) {
      num += s[i].num
      den += s[i].den
      n++
    }
    if (n >= minSites && den > 0) out.push({ start, end, fst: Math.max(0, num / den), sites: n })
  }
  return out
}

function quantileOf(v: number[], q: number) {
  if (!v.length) return Infinity
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}

type FstScanProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Chromosome name, for the axis and the label. */
  chr?: string
  series: FstSeries[]
  genes?: FstGene[]
  /** Windows above this quantile of their own pair are dotted. Default 0.99. */
  quantile?: number
  /** Region shown, bp; default the windows' extent. */
  region?: [number, number]
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: FstFocus) => void
}

function FstScan({
  chr,
  series,
  genes = [],
  quantile = 0.99,
  region,
  height = 300,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: FstScanProps) {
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

  const all = series.flatMap((s) => s.windows)
  const a = region?.[0] ?? Math.min(...all.map((w) => w.start))
  const b = region?.[1] ?? Math.max(...all.map((w) => w.end))
  const colOf = (i: number) => `var(--${series[i].color ?? HUES[i % HUES.length]})`
  const cuts = React.useMemo(() => series.map((s) => quantileOf(s.windows.map((w) => w.fst), quantile)), [series, quantile])

  const yMaxRaw = Math.max(0.05, ...all.map((w) => w.fst))
  const yStep = yMaxRaw > 0.5 ? 0.2 : yMaxRaw > 0.2 ? 0.1 : 0.05
  const yMax = Math.ceil(yMaxRaw / yStep) * yStep
  const PAD = { l: 4, r: 44, t: 12, b: 40 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height
  const x = React.useCallback((p: number) => PAD.l + ((p - a) / (b - a || 1)) * iw, [a, b, iw, PAD.l])
  // genes in lanes, each lane holding genes whose bodies and names do not overlap
  const lanes = React.useMemo(() => {
    const out: { g: FstGene; lane: number }[] = []
    const ends: number[] = []
    for (const g of [...genes].filter((g) => g.end >= a && g.start <= b).sort((p, q) => p.start - q.start)) {
      const mid = x((Math.max(a, g.start) + Math.min(b, g.end)) / 2)
      const x0 = Math.min(x(Math.max(a, g.start)), mid - g.name.length * 3.4 - 6)
      const x1 = Math.max(x(Math.min(b, g.end)), mid + g.name.length * 3.4 + 6)
      let lane = ends.findIndex((e) => e + 6 < x0)
      if (lane < 0) lane = ends.length
      ends[lane] = x1
      out.push({ g, lane })
    }
    return out
  }, [genes, a, b, x])
  const LANE = 30
  const laneCount = lanes.length ? Math.max(...lanes.map((l) => l.lane)) + 1 : 0
  const GENE_H = laneCount ? 16 + laneCount * LANE : 0
  const total = PAD.t + ih + PAD.b + GENE_H
  const y = (v: number) => PAD.t + ih - (Math.max(0, Math.min(yMax, v)) / yMax) * ih

  // one shared list of window starts (from the first series) for the pointer and keys
  const grid = series[0]?.windows ?? []
  const [hover, setHover] = React.useState<{ w: number | null; s: number | null; gene: string | null } | null>(null)
  const [cursor, setCursor] = React.useState(() => {
    let k = 0
    grid.forEach((w, i) => (w.fst > (grid[k]?.fst ?? -1) ? (k = i) : 0))
    return k
  })
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const activeW = hover?.w ?? (focused && selectable ? cursor : selected)
  const activeS = hover?.s ?? null
  const valueAt = (si: number, wi: number) => {
    const w = grid[wi]
    if (!w) return null
    const m = series[si].windows.find((v) => v.start === w.start)
    return m ? m.fst : null
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (activeW == null || !grid[activeW]) return cb.current?.(null)
    cb.current?.({ start: grid[activeW].start, end: grid[activeW].end, values: series.map((s, i) => ({ name: s.name, fst: valueAt(i, activeW) })) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeW, series])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (laneCount && my > PAD.t + ih + PAD.b) {
      const lane = Math.floor((my - PAD.t - ih - PAD.b - 8) / LANE)
      const g = lanes.find((l) => l.lane === lane && mx >= x(l.g.start) - 24 && mx <= x(l.g.end) + 24)
      return { w: null, s: null, gene: g?.g.name ?? null }
    }
    if (mx < PAD.l || mx > PAD.l + iw || !grid.length) return null
    const p = a + ((mx - PAD.l) / iw) * (b - a)
    let best = 0
    for (let i = 1; i < grid.length; i++) if (Math.abs((grid[i].start + grid[i].end) / 2 - p) < Math.abs((grid[best].start + grid[best].end) / 2 - p)) best = i
    return { w: best, s: null, gene: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(grid.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "PageDown") j = Math.min(grid.length - 1, j + 20)
    else if (ev.key === "PageUp") j = Math.max(0, j - 20)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const mb = (p: number) => `${+(p / 1e6).toFixed(p % 1e6 === 0 ? 0 : 2)}`
  const xTicks: number[] = []
  {
    const span = (b - a) / 1e6
    const st = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => span / s <= 8) ?? 100
    for (let t = Math.ceil(a / 1e6 / st) * st; t <= b / 1e6 + 1e-9; t += st) xTicks.push(+(t * 1e6).toFixed(0))
  }
  const yTicks: number[] = []
  for (let i = 0; i * yStep <= yMax + 1e-9; i++) yTicks.push(+(i * yStep).toFixed(2))

  const peaks = series.map((s) => s.windows.reduce((m, w) => (w.fst > m.fst ? w : m), s.windows[0]))
  const label =
    ariaLabel ??
    `Fst scan${chr ? ` of chromosome ${chr}` : ""}, ${mb(a)} to ${mb(b)} Mb: ${series
      .map((s, i) => `${s.name} mean ${(s.windows.reduce((t, w) => t + w.fst, 0) / Math.max(1, s.windows.length)).toFixed(3)}, highest ${peaks[i]?.fst.toFixed(2)} at ${mb(peaks[i]?.start ?? 0)} Mb`)
      .join("; ")}`

  const paths = React.useMemo(
    () =>
      series.map((s) => {
        const pts = s.windows.filter((w) => w.end >= a && w.start <= b).map((w) => [x((w.start + w.end) / 2), w.fst] as const)
        if (!pts.length) return { line: "", area: "" }
        const line = pts.map(([px, v], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${y(v).toFixed(1)}`).join("")
        const area = `${line}L${pts[pts.length - 1][0].toFixed(1)} ${y(0)}L${pts[0][0].toFixed(1)} ${y(0)}Z`
        return { line, area }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, a, b, x, yMax, ih]
  )

  return (
    <div data-slot="fst-scan" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, grid.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                activeW != null && grid[activeW]
                  ? `${mb(grid[activeW].start)} to ${mb(grid[activeW].end)} Mb: ${series.map((s, i) => `${s.name} ${valueAt(i, activeW)?.toFixed(3) ?? "none"}`).join(", ")}`
                  : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.w ?? null)
                if (h?.w != null) setCursor(h.w)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 10} y={y(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l} y={PAD.t - 2} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Fst
            </text>
            {series.map((s, i) => {
              const dim = activeS != null && activeS !== i
              return (
                <g key={s.name} opacity={dim ? 0.25 : 1}>
                  <path d={paths[i].area} fill={`color-mix(in oklab, ${colOf(i)} ${series.length > 1 ? 10 : 16}%, transparent)`} />
                  <path d={paths[i].line} fill="none" stroke={colOf(i)} strokeWidth={1.5} strokeLinejoin="round" />
                  {s.windows
                    .filter((w) => w.fst >= cuts[i] && w.end >= a && w.start <= b)
                    .map((w) => (
                      <circle key={w.start} cx={x((w.start + w.end) / 2)} cy={y(w.fst)} r={3} fill={colOf(i)} stroke="var(--background)" strokeWidth={1} />
                    ))}
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" strokeWidth={1} />
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(0) + 5} stroke="var(--outline)" />
                <text x={x(t)} y={y(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {mb(t)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(0) + 36} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {chr ? `Chromosome ${chr} (Mb)` : "Position (Mb)"}
            </text>
            {lanes.map(({ g, lane }) => {
              const x0 = x(Math.max(a, g.start))
              const x1 = x(Math.min(b, g.end))
              const on = hover?.gene === g.name || (activeW != null && grid[activeW] && g.end >= grid[activeW].start && g.start <= grid[activeW].end)
              const yy = PAD.t + ih + PAD.b + 14 + lane * LANE
              return (
                <g key={g.name}>
                  <rect x={x0} y={yy - 3} width={Math.max(4, x1 - x0)} height={6} rx={3} fill={on ? "var(--foreground)" : "color-mix(in oklab, var(--foreground) 55%, var(--background))"} />
                  <text x={(x0 + x1) / 2} y={yy + 18} textAnchor="middle" className={cn("text-[0.75rem] italic", on ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                    {g.name}
                  </text>
                </g>
              )
            })}
            {activeW != null &&
              grid[activeW] &&
              (() => {
                const w = grid[activeW]
                const cx = x((w.start + w.end) / 2)
                const rows = series.map((s, i) => ({ i, v: valueAt(i, activeW) }))
                const tw = 176
                const th = 30 + rows.length * 20
                const tx = cx + 14 + tw > width ? cx - 14 - tw : cx + 14
                const ty = PAD.t + 4
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(0)} stroke="var(--outline)" strokeWidth={1} />
                    {rows.map(({ i, v }) => (v == null ? null : <circle key={i} cx={cx} cy={y(v)} r={4.5} fill={colOf(i)} stroke="var(--background)" strokeWidth={1.5} />))}
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${(w.start / 1e6).toFixed(2)} to ${(w.end / 1e6).toFixed(2)} Mb`}
                    </text>
                    {rows.map(({ i, v }, j) => (
                      <g key={i}>
                        <circle cx={tx + 17} cy={ty + 38 + j * 20} r={4} fill={colOf(i)} />
                        <text x={tx + 28} y={ty + 38 + j * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {series[i].name}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + j * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {v == null ? "none" : v.toFixed(3)}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {series.map((s, i) => (
            <span
              key={s.name}
              onPointerEnter={() => setHover({ w: null, s: i, gene: null })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeS != null && activeS !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeS === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {s.name}
              <span className="text-muted-foreground tabular-nums">
                {`highest ${peaks[i]?.fst.toFixed(2)} at ${((peaks[i]?.start ?? 0) / 1e6).toFixed(2)} Mb`}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { FstScan, type FstScanProps }
