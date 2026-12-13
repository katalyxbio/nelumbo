"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Regional Plot
 *
 * One GWAS locus up close, as LocusZoom draws it, in the chart family's
 * language:
 *
 * - Each variant at its position and −log10 p, colored by its LD (r²) with
 *   the lead variant in LocusZoom's five bins, blue for none through red for
 *   high, so the variants that tag the signal read as one warm cloud. The
 *   lead is a diamond, named in a pill.
 * - The recombination rate runs behind them as a soft line, where it spikes
 *   is where LD breaks.
 * - Genes sit in lanes under the plot on the same scale: a rounded body with
 *   strand chevrons and the name in italics, the gene under the pointer lit.
 * - The genome-wide line, a value axis on the right, positions in Mb.
 * - Pointing at a variant rings and names it, with its r²; `selectable`
 *   makes the plot one keyboard stop where Left and Right walk the variants
 *   past `focusBelow`, and `onActiveChange` gets the variant.
 *
 *   <RegionalPlot chr="10" region={[112.6e6, 113.4e6]} variants={locus} genes={genes} recombination={map} />
 */

export type RegionalVariant = { pos: number; p: number; id?: string; /** LD with the lead, 0 to 1. */ r2?: number | null }
export type RegionalGene = { name: string; start: number; end: number; strand?: "+" | "-" }
export type RegionalFocus = (RegionalVariant & { logp: number; lead: boolean }) | null

const BINS: [number, string, string][] = [
  [0.8, "var(--red)", "0.8 to 1"],
  [0.6, "var(--orange)", "0.6 to 0.8"],
  [0.4, "var(--green)", "0.4 to 0.6"],
  [0.2, "var(--cyan)", "0.2 to 0.4"],
  [0, "var(--blue)", "below 0.2"],
]
const ldColor = (r2?: number | null) => (r2 == null ? "var(--outline-variant)" : (BINS.find(([lo]) => r2 >= lo) ?? BINS[BINS.length - 1])[1])

type RegionalPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  chr: string
  region: [number, number]
  variants: RegionalVariant[]
  /** The lead variant's id; default the most significant. */
  lead?: string
  genes?: RegionalGene[]
  /** cM/Mb along the region. */
  recombination?: { pos: number; rate: number }[]
  threshold?: number
  /** Height of the association panel in px. Default 280. */
  height?: number
  legend?: boolean
  /** Keyboard focus walks variants below this p. Default 1e-4. */
  focusBelow?: number
  selectable?: boolean
  onActiveChange?: (focus: RegionalFocus) => void
}

const PAD = { l: 6, r: 48, t: 24 }
const LANE = 30

function RegionalPlot({
  chr,
  region,
  variants,
  lead: leadId,
  genes = [],
  recombination,
  threshold = 5e-8,
  height = 280,
  legend = true,
  focusBelow = 1e-4,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: RegionalPlotProps) {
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

  const [a, b] = region
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const x = React.useCallback((pos: number) => PAD.l + ((pos - a) / (b - a || 1)) * iw, [a, b, iw])
  const logp = (p: number) => -Math.log10(Math.max(1e-300, p))
  const inRegion = React.useMemo(() => variants.filter((v) => v.pos >= a && v.pos <= b), [variants, a, b])
  const lead = React.useMemo(
    () => (leadId ? inRegion.find((v) => v.id === leadId) : undefined) ?? inRegion.reduce<RegionalVariant | undefined>((m, v) => (!m || v.p < m.p ? v : m), undefined),
    [inRegion, leadId]
  )
  const top = Math.max(logp(threshold) + 1, ...inRegion.map((v) => logp(v.p))) * 1.08
  const y = (lp: number) => PAD.t + height - (Math.min(lp, top) / top) * height

  // genes in lanes, each lane holding genes that do not overlap, name included
  const lanes = React.useMemo(() => {
    const out: { g: RegionalGene; lane: number }[] = []
    const ends: number[] = []
    for (const g of [...genes].filter((g) => g.end >= a && g.start <= b).sort((p, q) => p.start - q.start)) {
      const x0 = Math.min(x(Math.max(a, g.start)), x((Math.max(a, g.start) + Math.min(b, g.end)) / 2) - g.name.length * 3.4 - 6)
      const x1 = Math.max(x(Math.min(b, g.end)), x((Math.max(a, g.start) + Math.min(b, g.end)) / 2) + g.name.length * 3.4 + 6)
      let lane = ends.findIndex((e) => e + 8 < x0)
      if (lane < 0) lane = ends.length
      ends[lane] = x1
      out.push({ g, lane })
    }
    return out
  }, [genes, a, b, x])
  const laneCount = lanes.length ? Math.max(...lanes.map((l) => l.lane)) + 1 : 0
  const geneTop = PAD.t + height + 34
  const total = geneTop + laneCount * LANE + (laneCount ? 6 : 0)

  // recombination as a soft line on its own scale
  const recPath = React.useMemo(() => {
    if (!recombination?.length || !width) return ""
    const pts = recombination.filter((r) => r.pos >= a && r.pos <= b).sort((p, q) => p.pos - q.pos)
    const max = Math.max(...pts.map((r) => r.rate), 1)
    const ry = (rate: number) => PAD.t + height - (rate / max) * height * 0.6
    return pts.map((r, i) => `${i ? "L" : "M"}${x(r.pos).toFixed(1)},${ry(r.rate).toFixed(1)}`).join("")
  }, [recombination, a, b, x, height, width])
  const recMax = recombination?.length ? Math.max(...recombination.map((r) => r.rate)) : 0

  // ---- focus
  const walk = React.useMemo(() => inRegion.filter((v) => v.p < focusBelow).sort((p, q) => p.pos - q.pos), [inRegion, focusBelow])
  const [hover, setHover] = React.useState<RegionalVariant | null>(null)
  const [hoverGene, setHoverGene] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<RegionalVariant | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (walk[cursor] ?? null) : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active ? { ...active, logp: logp(active.p), lead: active === lead } : null)
  }, [active, lead])

  const at = (ev: React.PointerEvent) => {
    const bb = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - bb.left
    const py = ev.clientY - bb.top
    if (py > PAD.t + height + 12) {
      const lane = Math.floor((py - geneTop) / LANE)
      const g = lanes.find((l) => l.lane === lane && px >= x(l.g.start) - 6 && px <= x(l.g.end) + 6)
      setHoverGene(g?.g.name ?? null)
      return null
    }
    setHoverGene(null)
    let best: RegionalVariant | null = null
    let bd = 12 * 12
    for (const v of inRegion) {
      const d = (x(v.pos) - px) ** 2 + (y(logp(v.p)) - py) ** 2
      if (d < bd) {
        bd = d
        best = v
      }
    }
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!walk.length) return
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(walk.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = walk.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(walk[next])
  }

  const fmtP = (p: number) => {
    if (p >= 0.001) return p.toPrecision(2)
    const e = Math.floor(Math.log10(p))
    const m = Number((p / 10 ** e).toFixed(1))
    return `${m === 1 ? "" : `${m} × `}10${String(e).replace(/[-0-9]/g, (d) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(d)])}`
  }
  const span = b - a
  const step = [10e3, 20e3, 50e3, 100e3, 200e3, 500e3, 1e6, 2e6].find((s) => span / s <= Math.max(3, Math.floor(iw / 90))) ?? 5e6
  const ticks: number[] = []
  for (let t = Math.ceil(a / step) * step; t <= b; t += step) ticks.push(t)
  const yStep = top <= 12 ? 2 : top <= 30 ? 5 : top <= 60 ? 10 : 20
  const yTicks: number[] = []
  for (let v = 0; v <= top; v += yStep) yTicks.push(v)
  const nameOf = (v: RegionalVariant) => v.id ?? `chr${chr.replace(/^chr/i, "")}:${v.pos.toLocaleString("en-US")}`
  const f = selected ?? (focused ? (walk[cursor] ?? null) : null)
  const label =
    ariaLabel ??
    `Regional plot of chromosome ${chr}, ${(a / 1e6).toFixed(2)} to ${(b / 1e6).toFixed(2)} Mb, ${inRegion.length} variants${lead ? `, lead ${nameOf(lead)} p ${fmtP(lead.p)}` : ""}${lanes.length ? `; genes ${lanes.map((l) => l.g.name).join(", ")}` : ""}`
  const order = React.useMemo(() => [...inRegion].sort((p, q) => (p.r2 ?? -1) - (q.r2 ?? -1)), [inRegion])

  return (
    <div data-slot="regional-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => {
          setHover(null)
          setHoverGene(null)
        }}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": Math.max(1, walk.length),
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${nameOf(f)} at ${f.pos.toLocaleString("en-US")}, p ${fmtP(f.p)}${f.r2 != null ? `, r² ${f.r2.toFixed(2)}` : ""}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const v = at(ev)
                setSelected(v)
                const k = v ? walk.indexOf(v) : -1
                if (k >= 0) setCursor(k)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              <linearGradient id={`${uid}-rec`} x1="0" x2="0" y1={PAD.t} y2={PAD.t + height} gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="var(--foreground)" stopOpacity={0.1} />
                <stop offset="1" stopColor="var(--foreground)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            {recPath && (
              <>
                <path d={`${recPath}L${x(b)},${PAD.t + height}L${x(a)},${PAD.t + height}Z`} fill={`url(#${uid}-rec)`} />
                <path d={recPath} fill="none" stroke="var(--outline)" strokeWidth={1.5} strokeLinejoin="round" />
              </>
            )}
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + height} y2={PAD.t + height} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />
            {logp(threshold) < top && (
              <line x1={PAD.l} x2={PAD.l + iw} y1={y(logp(threshold))} y2={y(logp(threshold))} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            )}
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={y(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              −log₁₀ p{recMax ? <tspan className="fill-muted-foreground/70" dx={10}>Recombination, up to {Math.round(recMax)} cM/Mb</tspan> : null}
            </text>
            {ticks.filter((t) => x(t) < PAD.l + iw - 24).map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={PAD.t + height + 4} y2={PAD.t + height + 8} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={x(t)} y={PAD.t + height + 22} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {(t / 1e6).toFixed(step < 1e5 ? 2 : 1)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={PAD.t + height + 22} dx={14} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Mb
            </text>

            {/* variants: low LD first, so the tagging cloud sits on top */}
            {order.map((v, i) =>
              v === lead ? null : (
                <circle key={i} cx={x(v.pos)} cy={y(logp(v.p))} r={3.6} fill={ldColor(v.r2)} fillOpacity={0.9} stroke="var(--background)" strokeWidth={0.75} />
              )
            )}
            {lead &&
              (() => {
                const lx = x(lead.pos)
                const ly = y(logp(lead.p))
                const name = nameOf(lead)
                const w = name.length * 6.6 + 16
                const px = lx + w / 2 + 14 > PAD.l + iw ? lx - w - 12 : lx + 12
                return (
                  <g>
                    <path d={`M${lx},${ly - 8}L${lx + 8},${ly}L${lx},${ly + 8}L${lx - 8},${ly}Z`} fill="var(--purple)" stroke="var(--background)" strokeWidth={1.5} strokeLinejoin="round" />
                    {active !== lead && (
                      <>
                        <rect x={px} y={ly - 10} width={w} height={20} rx={10} fill="color-mix(in oklab, var(--purple) 16%, var(--background))" />
                        <text x={px + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                          {name}
                        </text>
                      </>
                    )}
                  </g>
                )
              })()}

            {/* genes in lanes: a rounded body, strand chevrons, the name */}
            {lanes.map(({ g, lane }) => {
              const x0 = x(Math.max(a, g.start))
              const x1 = x(Math.min(b, g.end))
              const yy = geneTop + lane * LANE + 8
              const on = hoverGene === g.name
              const col = on ? "var(--foreground)" : "color-mix(in oklab, var(--foreground) 55%, var(--background))"
              const chev: number[] = []
              for (let cx = x0 + 10; cx < x1 - 6; cx += 18) chev.push(cx)
              return (
                <g key={g.name}>
                  <rect x={x0} y={yy - 4} width={Math.max(4, x1 - x0)} height={8} rx={4} fill={col} />
                  {g.strand &&
                    chev.map((cx) => (
                      <path
                        key={cx}
                        d={g.strand === "+" ? `M${cx - 1.5},${yy - 2.2}L${cx + 1.5},${yy}L${cx - 1.5},${yy + 2.2}` : `M${cx + 1.5},${yy - 2.2}L${cx - 1.5},${yy}L${cx + 1.5},${yy + 2.2}`}
                        fill="none"
                        stroke="var(--background)"
                        strokeWidth={1.3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  <text x={(x0 + x1) / 2} y={yy + 18} textAnchor="middle" className={cn("text-[0.75rem] italic", on ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                    {g.name}
                  </text>
                </g>
              )
            })}

            {active &&
              (() => {
                const vx = x(active.pos)
                const vy = y(logp(active.p))
                const text = `${nameOf(active)}, ${fmtP(active.p)}${active.r2 != null && active !== lead ? `, r² ${active.r2.toFixed(2)}` : ""}`
                const w = text.length * 6.5 + 16
                let lx = vx + 14
                if (lx + w > PAD.l + iw + 4) lx = vx - 14 - w
                return (
                  <g>
                    <circle cx={vx} cy={vy} r={8} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={vy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={vy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem]" aria-hidden>
          <span className="mr-1 text-muted-foreground">r² with the lead</span>
          {[...BINS].reverse().map(([, c, name]) => (
            <span key={name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: c }} />
              {name}
            </span>
          ))}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
            <svg viewBox="0 0 10 10" className="size-2.5">
              <path d="M5 0 10 5 5 10 0 5Z" fill="var(--purple)" />
            </svg>
            Lead
          </span>
        </div>
      )}
    </div>
  )
}

export { RegionalPlot, type RegionalPlotProps }
