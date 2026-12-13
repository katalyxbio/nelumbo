"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo pLDDT Plot
 *
 * A structure prediction's per-residue confidence along the chain, 0 to
 * 100, in the chart family's language:
 *
 * - A smooth line whose color follows AlphaFold's bands (very high above
 *   90, confident above 70, low above 50, very low below), and beneath it a
 *   strip with each residue in its band's color, the way a model is colored
 *   in a viewer.
 * - `chains` part it with a gap and name each chain in a pill; `ss` adds a
 *   row of secondary structure (helices as rounded bars, strands as arrows).
 * - `compare` draws further lines in grey, another model's or another
 *   check's, named at their ends.
 * - Chips with the mean and the share in each band. Pointing at a residue
 *   names it with its score; `selectable` walks the residues with the
 *   arrows and `onActiveChange` gets them.
 *
 *   <PLDDTPlot values={plddt} sequence={seq} ss="--HHHHHH---EEEE--" />
 *
 * Helpers: `plddtBand`, `plddtFromBFactors` (the CA B-factor column of a
 * predicted PDB, where the models write pLDDT, on 0–1 or 0–100).
 */

export type PLDDTBand = "very-high" | "confident" | "low" | "very-low"
export type PLDDTChain = { id: string; length: number; start?: number }
export type PLDDTSeries = { label: string; values: number[] }
export type PLDDTFocus = { index: number; residue: string; value: number; band: PLDDTBand; compare: { label: string; value: number }[] } | null

const BANDS: { band: PLDDTBand; from: number; name: string; color: string }[] = [
  { band: "very-high", from: 90, name: "Very high", color: "var(--blue)" },
  { band: "confident", from: 70, name: "Confident", color: "var(--cyan)" },
  { band: "low", from: 50, name: "Low", color: "var(--amber)" },
  { band: "very-low", from: -Infinity, name: "Very low", color: "var(--orange)" },
]

/** AlphaFold's band for a score. */
export function plddtBand(v: number): PLDDTBand {
  return BANDS.find((b) => v > b.from || b.from === -Infinity)!.band
}
const bandOf = (v: number) => BANDS.find((b) => v > b.from || b.from === -Infinity)!

/** One score per residue from a PDB's ATOM records: the CA's B-factor, scaled to 0–100 if written on 0–1. */
export function plddtFromBFactors(pdb: string) {
  const out: number[] = []
  for (const line of pdb.split("\n")) if (line.startsWith("ATOM") && line.slice(12, 16).trim() === "CA") out.push(parseFloat(line.slice(60, 66)))
  return out.every((v) => v <= 1) ? out.map((v) => v * 100) : out
}

function smooth(points: [number, number][]) {
  // Catmull-Rom, kept inside the band between neighbours so the line never overshoots 100 or 0
  if (points.length < 2) return ""
  let d = `M${points[0][0]},${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const lo = Math.min(p1[1], p2[1])
    const hi = Math.max(p1[1], p2[1])
    const c1y = Math.max(lo, Math.min(hi, p1[1] + (p2[1] - p0[1]) / 6))
    const c2y = Math.max(lo, Math.min(hi, p2[1] - (p3[1] - p1[1]) / 6))
    d += `C${p1[0] + (p2[0] - p0[0]) / 6},${c1y} ${p2[0] - (p3[0] - p1[0]) / 6},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

type PLDDTPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  values: number[]
  /** One letter per residue, for the pill. */
  sequence?: string
  chains?: PLDDTChain[]
  /** One letter per residue: H helix, E strand, anything else a coil. */
  ss?: string
  compare?: PLDDTSeries[]
  /** Chips with the mean and the bands. Default true. */
  legend?: boolean
  /** Height of the plot in px, without the strips. Default 180. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: PLDDTFocus) => void
}

const PAD = { l: 4, r: 40, t: 30 }
const GAP = 10

function PLDDTPlot({
  values,
  sequence,
  chains,
  ss,
  compare = [],
  legend = true,
  height = 180,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: PLDDTPlotProps) {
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
  const uid = React.useId().replace(/:/g, "")

  const n = values.length
  const ch = React.useMemo(() => {
    const list = chains?.length ? chains : [{ id: "", length: n }]
    let o = 0
    return list.map((c) => {
      const r = { ...c, o }
      o += c.length
      return r
    })
  }, [chains, n])
  const chainAt = (i: number) => {
    let k = 0
    while (k < ch.length - 1 && i >= ch[k + 1].o) k++
    return k
  }
  const labelRoom = compare.length ? Math.max(...compare.map((c) => c.label.length * 6.4 + 22)) : 0
  const iw = Math.max(1, width - PAD.l - PAD.r - labelRoom - (ch.length - 1) * GAP)
  const step = iw / Math.max(1, n)
  const x = (i: number) => PAD.l + (i + 0.5) * step + chainAt(Math.max(0, Math.min(n - 1, Math.round(i)))) * GAP
  const plotH = height - PAD.t - 8
  // the axis starts at a round ten under the lowest score, never above 50: a confident model keeps its detail
  const lo = React.useMemo(() => {
    let m = 100
    for (const v of values) m = Math.min(m, v)
    for (const s of compare) for (const v of s.values) m = Math.min(m, v)
    return Math.max(0, Math.min(40, Math.floor((m - 4) / 10) * 10))
  }, [values, compare])
  const y = (v: number) => PAD.t + plotH - ((Math.max(lo, Math.min(100, v)) - lo) / (100 - lo)) * plotH
  const stripY = height + 6
  const ssY = stripY + 16
  const total = ss ? ssY + 18 : stripY + 14

  const nameOf = (i: number) => {
    const c = ch[chainAt(i)]
    return `${ch.length > 1 ? `${c.id} ` : ""}${sequence?.[i] ?? ""}${i - c.o + (c.start ?? 1)}`
  }

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): PLDDTFocus =>
    i == null || values[i] == null
      ? null
      : { index: i, residue: nameOf(i), value: values[i], band: plddtBand(values[i]), compare: compare.map((c) => ({ label: c.label, value: c.values[i] })) }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, values])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    let best: number | null = null
    let bd = Infinity
    for (let i = 0; i < n; i++) {
      const d = Math.abs(x(i) - mx)
      if (d < bd) {
        bd = d
        best = i
      }
    }
    return bd <= Math.max(6, step) ? best : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let i = cursor
    if (ev.key === "ArrowRight") i = Math.min(n - 1, i + 1)
    else if (ev.key === "ArrowLeft") i = Math.max(0, i - 1)
    else if (ev.key === "PageDown") i = Math.min(n - 1, i + 10)
    else if (ev.key === "PageUp") i = Math.max(0, i - 10)
    else if (ev.key === "Home") i = 0
    else if (ev.key === "End") i = n - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(i)
    setSelected(i)
  }

  // ---- strip: runs of one band, as rounded bars
  const runs = React.useMemo(() => {
    const out: { a: number; b: number; color: string; chain: number }[] = []
    for (let i = 0; i < n; i++) {
      const c = bandOf(values[i]).color
      const k = chainAt(i)
      const last = out[out.length - 1]
      if (last && last.color === c && last.chain === k) last.b = i
      else out.push({ a: i, b: i, color: c, chain: k })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, ch])
  const ssRuns = React.useMemo(() => {
    if (!ss) return []
    const out: { a: number; b: number; t: string; chain: number }[] = []
    for (let i = 0; i < n; i++) {
      const t = ss[i] === "H" || ss[i] === "E" ? ss[i] : "-"
      const k = chainAt(i)
      const last = out[out.length - 1]
      if (last && last.t === t && last.chain === k) last.b = i
      else out.push({ a: i, b: i, t, chain: k })
    }
    return out.filter((r) => r.t !== "-")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ss, n, ch])

  const mean = values.reduce((s, v) => s + v, 0) / Math.max(1, n)
  const share = BANDS.map((b) => values.filter((v) => bandOf(v).band === b.band).length / Math.max(1, n))
  const f = focusOf(selected ?? (focused ? cursor : null))
  const label = ariaLabel ?? `pLDDT of ${n} residues, mean ${mean.toFixed(1)}: ${BANDS.map((b, k) => `${Math.round(share[k] * 100)}% ${b.name.toLowerCase()}`).join(", ")}`
  // the line's color by height: hard stops at 90, 70 and 50
  const stops = [
    [y(100), "var(--blue)"],
    [y(90), "var(--blue)"],
    [y(90), "var(--cyan)"],
    [y(70), "var(--cyan)"],
    [y(70), "var(--amber)"],
    [y(50), "var(--amber)"],
    [y(50), "var(--orange)"],
    [y(lo), "var(--orange)"],
  ] as const

  return (
    <div data-slot="plddt-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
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
              "aria-valuenow": (f?.index ?? 0) + 1,
              "aria-valuetext": f ? `${f.residue}: ${f.value.toFixed(1)}, ${f.band.replace("-", " ")}` : label,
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
          <svg width={width} height={total} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <defs>
              <linearGradient id={`${uid}-band`} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={y(100)} y2={y(lo) + 0.01}>
                {stops.map(([sy, c], k) => (
                  <stop key={k} offset={Math.max(0, Math.min(1, (sy - y(100)) / (y(lo) + 0.01 - y(100))))} stopColor={c} />
                ))}
              </linearGradient>
            </defs>
            {/* the band edges, dotted, valued on the right */}
            {[90, 70, 50]
              .filter((t) => t > lo)
              .map((t) => (
                <g key={t}>
                  <line x1={PAD.l} x2={width - PAD.r + 2} y1={y(t)} y2={y(t)} stroke="var(--outline-variant)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
                  <text x={width - PAD.r + 12} y={y(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                    {t}
                  </text>
                </g>
              ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              pLDDT
            </text>
            {ch.length > 1 &&
              ch.map((c) => {
                const w = c.id.length * 7 + 18
                const cx = Math.max(PAD.l + 56 + w / 2, (x(c.o) + x(c.o + c.length - 1)) / 2)
                return (
                  <g key={c.id}>
                    <rect x={cx - w / 2} y={2} width={w} height={20} rx={10} fill="var(--surface-container-high)" />
                    <text x={cx} y={12} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620]">
                      {c.id}
                    </text>
                  </g>
                )
              })}

            {/* other series first, in grey, named at their ends */}
            {compare.map((s) =>
              ch.map((c, k) => (
                <path
                  key={`${s.label}${k}`}
                  d={smooth(Array.from({ length: c.length }, (_, q) => [x(c.o + q), y(s.values[c.o + q] ?? 0)] as [number, number]))}
                  fill="none"
                  stroke="var(--outline)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )),
            )}
            {compare.map((s) => {
              const v = s.values[n - 1] ?? 0
              const w = s.label.length * 6.4 + 16
              return (
                <g key={s.label}>
                  <rect x={x(n - 1) + 8} y={y(v) - 10} width={w} height={20} rx={10} fill="var(--surface-container-high)" />
                  <text x={x(n - 1) + 8 + w / 2} y={y(v)} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                    {s.label}
                  </text>
                </g>
              )
            })}
            {ch.map((c, k) => (
              <path
                key={k}
                d={smooth(Array.from({ length: c.length }, (_, q) => [x(c.o + q), y(values[c.o + q])] as [number, number]))}
                fill="none"
                stroke={`url(#${uid}-band)`}
                strokeWidth={2.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* each residue in its band, runs as rounded bars */}
            {runs.map((r, k) => (
              <rect
                key={k}
                x={x(r.a) - step / 2 + 0.75}
                y={stripY}
                width={Math.max(2, (r.b - r.a + 1) * step - 1.5)}
                height={10}
                rx={Math.min(5, ((r.b - r.a + 1) * step) / 2)}
                fill={r.color}
              />
            ))}
            {ssRuns.map((r, k) => {
              const x0 = x(r.a) - step / 2 + 0.75
              const x1 = x(r.b) + step / 2 - 0.75
              if (r.t === "H") return <rect key={k} x={x0} y={ssY} width={Math.max(3, x1 - x0)} height={10} rx={5} fill="var(--foreground)" fillOpacity={0.75} />
              const head = Math.min(8, (x1 - x0) * 0.6)
              return (
                <path
                  key={k}
                  d={`M${x0},${ssY + 3}H${x1 - head}V${ssY}L${x1},${ssY + 5}L${x1 - head},${ssY + 10}V${ssY + 7}H${x0}Z`}
                  fill="var(--foreground)"
                  fillOpacity={0.45}
                  strokeLinejoin="round"
                  stroke="var(--foreground)"
                  strokeOpacity={0.45}
                  strokeWidth={1.5}
                />
              )
            })}
            {ss && (
              <text x={width - PAD.r + 12} y={ssY + 5} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520]">
                SS
              </text>
            )}

            {active != null &&
              values[active] != null &&
              (() => {
                const cx = x(active)
                const cy = y(values[active])
                const text = `${nameOf(active)}  ${values[active].toFixed(1)}`
                const w = text.length * 6.6 + 18
                let lx = cx + 12
                if (lx + w > width - 4) lx = cx - 12 - w
                const ly = Math.max(12, Math.min(height - 12, cy - 22))
                return (
                  <g>
                    <line
                      x1={cx}
                      x2={cx}
                      y1={PAD.t - 6}
                      y2={(ss ? ssY + 10 : stripY + 10) + 2}
                      stroke="var(--foreground)"
                      strokeOpacity={0.35}
                      strokeWidth={1.5}
                      strokeLinecap="round"
                    />
                    {compare.map((s) =>
                      s.values[active] != null ? (
                        <circle key={s.label} cx={cx} cy={y(s.values[active])} r={4} fill="var(--outline)" stroke="var(--background)" strokeWidth={2} />
                      ) : null,
                    )}
                    <circle cx={cx} cy={cy} r={5.5} fill={bandOf(values[active]).color} stroke="var(--background)" strokeWidth={2} />
                    <circle cx={cx} cy={cy} r={9} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Confidence">
          <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground">
            Mean <span className="tabular-nums">{mean.toFixed(1)}</span>
          </span>
          {BANDS.map((b, k) => (
            <span key={b.band} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: b.color }} />
              {b.name}
              <span className="tabular-nums text-muted-foreground">{Math.round(share[k] * 100)}%</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { PLDDTPlot, type PLDDTPlotProps }
