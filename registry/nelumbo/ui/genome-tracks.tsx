"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Genome Tracks
 *
 * A stretch of genome with its data stacked as a genome browser does, in
 * the chart family's language:
 *
 * - `signal` tracks (ATAC, ChIP, RNA coverage) as solid areas in full
 *   colour, each on its own scale, named with its range in a caption.
 * - `peaks` as rounded pills, darker the higher their score.
 * - `methylation` as one dot per CpG at its β value, coloured from blue
 *   (unmethylated) to red (methylated), on a pale 0–1 band.
 * - `genes` in lanes, exons thick and introns a thin line with strand
 *   chevrons, names in italics.
 * - `highlights` tint a span through every track (an enhancer, a
 *   promoter), named at the top.
 * - Pointing sets a guide through the tracks and names each one's value
 *   there; `selectable` moves it with the arrows (Shift for bigger steps)
 *   and `onActiveChange` gets the position and values.
 *
 *   <GenomeTracks chr="8" region={[127.6e6, 127.8e6]} tracks={[{ kind: "signal", name: "ATAC", data: bins }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type TrackInterval = { start: number; end: number; value: number }
export type TrackPeak = { start: number; end: number; score?: number; name?: string }
export type TrackCpG = { pos: number; beta: number }
export type TrackGene = { name: string; start: number; end: number; strand?: "+" | "-"; exons?: [number, number][] }
export type GenomeTrack =
  | { kind: "signal"; name: string; data: TrackInterval[]; color?: Color; max?: number; height?: number }
  | { kind: "peaks"; name: string; data: TrackPeak[]; color?: Color }
  | { kind: "methylation"; name: string; data: TrackCpG[]; height?: number }
  | { kind: "genes"; name: string; data: TrackGene[] }
export type TrackHighlight = { start: number; end: number; label?: string }
export type TracksFocus = { pos: number; values: { name: string; value: string }[] } | null

type GenomeTracksProps = Omit<React.ComponentProps<"div">, "children"> & {
  chr: string
  region: [number, number]
  tracks: GenomeTrack[]
  highlights?: TrackHighlight[]
  selectable?: boolean
  onActiveChange?: (focus: TracksFocus) => void
}

const ORDER: Color[] = ["cyan", "orange", "green", "purple", "blue", "pink", "amber", "red"]
const LABEL_H = 18
const GAP = 12
const LANE = 30

function GenomeTracks({ chr, region, tracks, highlights = [], selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: GenomeTracksProps) {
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

  const [a, b] = region
  const PAD = { l: 4, r: 48 }
  const iw = Math.max(10, width - PAD.l - PAD.r)
  const x = (p: number) => PAD.l + ((p - a) / (b - a)) * iw
  const top = highlights.some((h) => h.label) ? 46 : 30

  // gene lanes, packed so names do not collide
  const laneOf = React.useCallback(
    (genes: TrackGene[]) => {
      const ends: number[] = []
      return genes
        .filter((g) => g.end >= a && g.start <= b)
        .sort((p, q) => p.start - q.start)
        .map((g) => {
          const s = x(Math.max(a, g.start))
          const e = Math.max(x(Math.min(b, g.end)), s + g.name.length * 6.6 + 8)
          let lane = ends.findIndex((v) => v < s - 10)
          if (lane < 0) lane = ends.push(e) - 1
          else ends[lane] = e
          return { g, lane }
        })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [a, b, iw]
  )

  const layout = React.useMemo(() => {
    let y = top
    return tracks.map((t, k) => {
      const color = ("color" in t && t.color) || ORDER[k % ORDER.length]
      const h =
        t.kind === "signal" ? (t.height ?? 56) : t.kind === "peaks" ? 10 : t.kind === "methylation" ? (t.height ?? 40) : Math.max(1, Math.max(0, ...laneOf(t.data).map((l) => l.lane)) + 1) * LANE - 6
      const y0 = y + LABEL_H
      y = y0 + h + GAP
      const max = t.kind === "signal" ? (t.max ?? Math.max(1e-9, ...t.data.filter((d) => d.end >= a && d.start <= b).map((d) => d.value))) : 1
      return { t, color, y0, h, max }
    })
  }, [tracks, top, a, b, laneOf])
  const total = (layout.length ? layout[layout.length - 1].y0 + layout[layout.length - 1].h : top) + 8

  const valueAt = (t: GenomeTrack, pos: number): string => {
    if (t.kind === "signal") {
      const d = t.data.find((d) => pos >= d.start && pos < d.end)
      return d ? (d.value >= 100 ? d.value.toFixed(0) : d.value.toFixed(1)) : "0"
    }
    if (t.kind === "peaks") {
      const p = t.data.find((d) => pos >= d.start && pos <= d.end)
      return p ? (p.name ?? `peak${p.score != null ? ` ${p.score.toFixed(0)}` : ""}`) : "none"
    }
    if (t.kind === "methylation") {
      let best: TrackCpG | null = null
      for (const c of t.data) if (!best || Math.abs(c.pos - pos) < Math.abs(best.pos - pos)) best = c
      return best && Math.abs(best.pos - pos) < (b - a) / 100 ? `β ${best.beta.toFixed(2)}` : "no CpG"
    }
    const g = t.data.filter((g) => pos >= g.start && pos <= g.end)
    return g.length ? g.map((g) => g.name + (g.exons?.some(([s, e]) => pos >= s && pos <= e) ? " exon" : g.exons ? " intron" : "")).join(", ") : "none"
  }

  // ---- focus
  const step = (b - a) / 200
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState((a + b) / 2)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (p: number | null): TracksFocus => (p == null ? null : { pos: Math.round(p), values: tracks.map((t) => ({ name: t.name, value: valueAt(t, p) })) })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, tracks])

  const pick = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - r.left
    if (px < PAD.l || px > PAD.l + iw) return null
    return a + ((px - PAD.l) / iw) * (b - a)
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let p = cursor
    const s = ev.shiftKey ? step * 10 : step
    if (ev.key === "ArrowRight") p = Math.min(b, p + s)
    else if (ev.key === "ArrowLeft") p = Math.max(a, p - s)
    else if (ev.key === "Home") p = a
    else if (ev.key === "End") p = b
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(p)
    setSelected(p)
  }

  const span = b - a
  const tickStep = [1e3, 2e3, 5e3, 1e4, 2e4, 25e3, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6].find((s) => (span / s) * 70 < iw) ?? 1e7
  const ticks = Array.from({ length: Math.floor(b / tickStep) - Math.ceil(a / tickStep) + 1 }, (_, i) => (Math.ceil(a / tickStep) + i) * tickStep)
  const dec = tickStep >= 1e6 ? 0 : tickStep % 1e5 === 0 ? 1 : tickStep % 1e4 === 0 ? 2 : 3
  const chrName = `chr${chr.replace(/^chr/i, "")}`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const label = ariaLabel ?? `Genome tracks over ${chrName}:${a.toLocaleString("en-US")}–${b.toLocaleString("en-US")}: ${tracks.map((t) => t.name).join(", ")}`
  const fmtMax = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toPrecision(2))

  return (
    <div data-slot="genome-tracks" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(pick(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": a,
              "aria-valuemax": b,
              "aria-valuenow": f?.pos ?? a,
              "aria-valuetext": f ? `${chrName}:${f.pos.toLocaleString("en-US")}: ${f.values.map((v) => `${v.name} ${v.value}`).join(", ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => setSelected(pick(ev)),
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* highlighted spans through every track */}
            {highlights.map((h, i) => {
              const s = x(Math.max(a, h.start))
              const e = x(Math.min(b, h.end))
              return (
                <g key={i}>
                  <rect x={s} y={top - (h.label ? 16 : 4)} width={Math.max(3, e - s)} height={total - top + (h.label ? 14 : 2)} rx={Math.min(8, (e - s) / 2)} fill="color-mix(in oklab, var(--amber) 14%, transparent)" />
                  {h.label && (
                    <text x={(s + e) / 2} y={top - 6} textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                      {h.label}
                    </text>
                  )}
                </g>
              )
            })}

            {ticks.map((t) => (
              <text key={t} x={x(t)} y={12} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                {(t / 1e6).toFixed(dec)}
              </text>
            ))}
            <text x={PAD.l + iw + 12} y={12} className="fill-muted-foreground text-[0.6875rem] font-[520]">
              Mb
            </text>

            {layout.map(({ t, color, y0, h, max }, k) => {
              const col = `var(--${color})`
              const caption = (
                <text x={PAD.l} y={y0 - 6} className="fill-foreground text-[0.75rem] font-[600]">
                  {t.name}
                  {t.kind === "signal" && (
                    <tspan className="fill-muted-foreground font-[440] tabular-nums" dx={6}>
                      0–{fmtMax(max)}
                    </tspan>
                  )}
                </text>
              )
              if (t.kind === "signal") {
                const pts = t.data.filter((d) => d.end >= a && d.start <= b).sort((p, q) => p.start - q.start)
                let d = `M${x(Math.max(a, pts[0]?.start ?? a))},${y0 + h}`
                for (const p of pts) {
                  const yy = y0 + h - (Math.min(p.value, max) / max) * h
                  d += `L${x(Math.max(a, p.start))},${yy}L${x(Math.min(b, p.end))},${yy}`
                }
                d += `L${x(Math.min(b, pts[pts.length - 1]?.end ?? b))},${y0 + h}Z`
                return (
                  <g key={k}>
                    {caption}
                    <rect x={PAD.l} y={y0 + h - 2} width={iw} height={2} rx={1} fill="var(--surface-container-high)" />
                    <path d={d} fill={col} />
                    {pts.some((p) => p.value > max) &&
                      pts.filter((p) => p.value > max).map((p, i) => <rect key={i} x={x(p.start)} y={y0 - 3} width={Math.max(2, x(p.end) - x(p.start))} height={3} rx={1.5} fill="var(--foreground)" />)}
                  </g>
                )
              }
              if (t.kind === "peaks") {
                const smax = Math.max(1e-9, ...t.data.map((p) => p.score ?? 1))
                return (
                  <g key={k}>
                    {caption}
                    <rect x={PAD.l} y={y0 + h / 2 - 1} width={iw} height={2} rx={1} fill="var(--surface-container-high)" />
                    {t.data
                      .filter((p) => p.end >= a && p.start <= b)
                      .map((p, i) => {
                        const s0 = x(Math.max(a, p.start))
                        const e0 = x(Math.min(b, p.end))
                        // too narrow to read as a span: a dot centred on it
                        const s = e0 - s0 < h ? (s0 + e0) / 2 - h / 2 : s0
                        const e = e0 - s0 < h ? s + h : e0
                        const v = (p.score ?? smax) / smax
                        return <rect key={i} x={s} y={y0} width={e - s} height={h} rx={h / 2} fill={`color-mix(in oklab, ${col} ${Math.round(40 + 60 * v)}%, var(--${color}-container))`} />
                      })}
                  </g>
                )
              }
              if (t.kind === "methylation") {
                return (
                  <g key={k}>
                    {caption}
                    <rect x={PAD.l} y={y0} width={iw} height={h} rx={8} fill="var(--surface-container)" />
                    {[0, 1].map((v) => (
                      <text key={v} x={PAD.l + iw + 12} y={y0 + h - 4 - v * (h - 8)} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                        {v}
                      </text>
                    ))}
                    {t.data
                      .filter((c) => c.pos >= a && c.pos <= b)
                      .map((c, i) => (
                        <circle
                          key={i}
                          cx={x(c.pos)}
                          cy={y0 + h - 4 - c.beta * (h - 8)}
                          r={2.75}
                          fill={`color-mix(in oklab, var(--red) ${Math.round(c.beta * 100)}%, var(--blue))`}
                        />
                      ))}
                  </g>
                )
              }
              // genes
              return (
                <g key={k}>
                  {caption}
                  {laneOf(t.data).map(({ g, lane }) => {
                    const y = y0 + lane * LANE + 7
                    const s = x(Math.max(a, g.start))
                    const e = x(Math.min(b, g.end))
                    const exons = g.exons ?? [[g.start, g.end]]
                    const chev: number[] = []
                    for (let cx = s + 10; cx < e - 6; cx += 18) chev.push(cx)
                    const lit = active != null && active >= g.start && active <= g.end
                    const gc = lit ? "var(--foreground)" : "var(--outline)"
                    return (
                      <g key={g.name}>
                        <rect x={s} y={y - 1} width={Math.max(1, e - s)} height={2} rx={1} fill={gc} />
                        {chev.map((cx) => (
                          <path key={cx} d={g.strand === "-" ? `M${cx + 2},${y - 3}L${cx - 1},${y}L${cx + 2},${y + 3}` : `M${cx - 2},${y - 3}L${cx + 1},${y}L${cx - 2},${y + 3}`} fill="none" stroke={gc} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" />
                        ))}
                        {exons.map(([es, ee], i) =>
                          ee < a || es > b ? null : <rect key={i} x={x(Math.max(a, es))} y={y - 6} width={Math.max(2, x(Math.min(b, ee)) - x(Math.max(a, es)))} height={12} rx={3} fill={gc} />
                        )}
                        <text x={s} y={y + 18} className={cn("text-[0.75rem] italic", lit ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                          {g.name}
                        </text>
                      </g>
                    )
                  })}
                </g>
              )
            })}

            {active != null &&
              (() => {
                const px = x(active)
                // the position on top, and each track's value beside the guide at its caption
                const pos = `${chrName}:${Math.round(active).toLocaleString("en-US")}`
                const pw = pos.length * 6.4 + 18
                const right = px + 8 + 160 < width
                return (
                  <g>
                    <line x1={px} x2={px} y1={top - 6} y2={total - 4} stroke="var(--foreground)" strokeOpacity={0.4} strokeWidth={1.5} strokeLinecap="round" />
                    <rect x={Math.max(0, Math.min(width - pw, px - pw / 2))} y={0} width={pw} height={20} rx={10} fill="var(--inverse-surface)" />
                    <text x={Math.max(0, Math.min(width - pw, px - pw / 2)) + pw / 2} y={10} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.6875rem] font-[620] tabular-nums">
                      {pos}
                    </text>
                    {layout.map(({ t, y0 }, k) => {
                      const v = valueAt(t, active)
                      const w = v.length * 6.2 + 14
                      const lx = right ? px + 6 : px - 6 - w
                      return (
                        <g key={k}>
                          <rect x={lx} y={y0 - 17} width={w} height={16} rx={8} fill="var(--inverse-surface)" />
                          <text x={lx + w / 2} y={y0 - 9} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.6875rem] font-[600] tabular-nums">
                            {v}
                          </text>
                        </g>
                      )
                    })}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
    </div>
  )
}

export { GenomeTracks, type GenomeTracksProps }
