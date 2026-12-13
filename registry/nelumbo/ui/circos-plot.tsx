"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Circos Plot
 *
 * A genome around a circle, with what joins its parts drawn across it, in
 * the chart family's language:
 *
 * - Chromosomes as thick rounded arcs in pale tones, named outside.
 * - Tracks inside them, each a ring: `bars` grow out of (or into) a
 *   baseline, signed values in two colours (a copy-number log₂ ratio, say),
 *   `points` sit by value (variant allele frequency, a density), on a pale
 *   band so each ring reads as one.
 * - Links as curves through the middle, from one position (or span) to
 *   another: translocations, fusions, interactions. A link joining a
 *   chromosome to itself bends close to the rim. Colour by `kind`, or the
 *   link's own.
 * - Pointing at a link lights it, fades the rest and names both ends;
 *   `selectable` walks the links with the arrows and `onActiveChange`
 *   gets the one in focus.
 *
 *   <CircosPlot links={[{ a: { chr: "9", pos: 130.7e6 }, b: { chr: "22", pos: 23.2e6 }, label: "BCR::ABL1" }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type CircosLocus = { chr: string; pos: number; end?: number }
export type CircosLink = { a: CircosLocus; b: CircosLocus; label?: string; kind?: string; color?: Color }
export type CircosTrack = {
  name: string
  kind: "bars" | "points"
  data: { chr: string; pos: number; value: number }[]
  /** Value range; default from the data (bars symmetric about 0 when signed). */
  domain?: [number, number]
  color?: Color
  /** For signed bars, the colour of values below 0. */
  negative?: Color
}
export type CircosFocus = CircosLink | null

const GRCH38: Record<string, number> = {
  "1": 248956422, "2": 242193529, "3": 198295559, "4": 190214555, "5": 181538259, "6": 170805979, "7": 159345973, "8": 145138636,
  "9": 138394717, "10": 133797422, "11": 135086622, "12": 133275309, "13": 114364328, "14": 107043718, "15": 101991189, "16": 90338345,
  "17": 83257441, "18": 80373285, "19": 58617616, "20": 64444167, "21": 46709983, "22": 50818468, X: 156040895,
}
const HUES: Color[] = ["blue", "cyan", "green", "amber", "orange", "red", "pink", "purple"]
const KIND_COLORS: Color[] = ["red", "blue", "green", "purple", "orange", "cyan", "pink", "amber"]

type CircosPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  links?: CircosLink[]
  tracks?: CircosTrack[]
  /** Chromosome lengths, in order around the circle. Default GRCh38's autosomes and X. */
  lengths?: Record<string, number>
  /** Kinds of link and their colours, in legend order; default from the links. */
  kinds?: { name: string; color: Color }[]
  /** The plot's diameter at most, in px. Default 560. */
  size?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: CircosFocus) => void
}

function CircosPlot({ links = [], tracks = [], lengths = GRCH38, kinds, size = 560, legend = true, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: CircosPlotProps) {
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

  const D = Math.max(200, Math.min(size, width))
  const c = D / 2
  const R = c - 26 // outer edge of the ideogram
  const IDEO = Math.max(8, D * 0.022)
  const chrs = Object.keys(lengths)
  const norm = (s: string) => s.replace(/^chr/i, "")
  const gap = 0.012 // radians between chromosomes
  const total = chrs.reduce((s, k) => s + lengths[k], 0)
  const span = Math.PI * 2 - gap * chrs.length
  const starts = React.useMemo(() => {
    const m = new Map<string, number>()
    let a = -Math.PI / 2 + gap / 2
    for (const k of chrs) {
      m.set(k, a)
      a += (lengths[k] / total) * span + gap
    }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chrs.join(","), lengths, total, span])
  const ang = (chr: string, pos: number) => (starts.get(norm(chr)) ?? 0) + (Math.max(0, Math.min(lengths[norm(chr)] ?? 0, pos)) / total) * span
  const pt = (a: number, r: number) => [c + Math.cos(a) * r, c + Math.sin(a) * r] as const
  const arc = (a0: number, a1: number, r: number) => {
    const [x0, y0] = pt(a0, r)
    const [x1, y1] = pt(a1, r)
    return `M${x0.toFixed(2)},${y0.toFixed(2)}A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`
  }

  // an annular sector with rounded corners: the pale band behind a track, one per chromosome
  const sector = (b0: number, b1: number, rIn: number, rOut: number) => {
    // a little more room between neighbours than the chromosomes' own gap, so the corners show
    const inset = Math.min(1.5 / rIn, (b1 - b0) / 4)
    const a0 = b0 + inset
    const a1 = b1 - inset
    const rc = Math.max(0, Math.min(6, (rOut - rIn) / 2, ((a1 - a0) * rIn) / 2 - 0.5))
    const dO = rc / rOut
    const dI = rc / rIn
    const f = (a: number, r: number) => pt(a, r).map((v) => v.toFixed(2)).join(",")
    const large = a1 - a0 > Math.PI ? 1 : 0
    return [
      `M${f(a0 + dO, rOut)}`,
      `A${rOut},${rOut} 0 ${large} 1 ${f(a1 - dO, rOut)}`,
      `Q${f(a1, rOut)} ${f(a1, rOut - rc)}`,
      `L${f(a1, rIn + rc)}`,
      `Q${f(a1, rIn)} ${f(a1 - dI, rIn)}`,
      `A${rIn},${rIn} 0 ${large} 0 ${f(a0 + dI, rIn)}`,
      `Q${f(a0, rIn)} ${f(a0, rIn + rc)}`,
      `L${f(a0, rOut - rc)}`,
      `Q${f(a0, rOut)} ${f(a0 + dO, rOut)}Z`,
    ].join("")
  }

  // rings: the ideogram, then each track inward
  const trackW = Math.max(18, D * 0.07)
  const rings = tracks.map((_, k) => {
    const outer = R - IDEO - 10 - k * (trackW + 8)
    return { outer, inner: outer - trackW }
  })
  const linkR = (rings.length ? rings[rings.length - 1].inner : R - IDEO) - 8

  const kindList = React.useMemo(() => {
    if (kinds?.length) return kinds
    const names = [...new Set(links.map((l) => l.kind).filter((k): k is string => !!k))]
    return names.map((name, i) => ({ name, color: KIND_COLORS[i % KIND_COLORS.length] }))
  }, [kinds, links])
  const colorOf = (l: CircosLink) => l.color ?? kindList.find((k) => k.name === l.kind)?.color ?? "red"

  // each link's curve, and points along it for picking
  const curves = React.useMemo(
    () =>
      links.map((l) => {
        const a0 = ang(l.a.chr, l.a.pos)
        const a1 = ang(l.a.chr, l.a.end ?? l.a.pos)
        const b0 = ang(l.b.chr, l.b.pos)
        const b1 = ang(l.b.chr, l.b.end ?? l.b.pos)
        const am = (a0 + a1) / 2
        const bm = (b0 + b1) / 2
        let d = Math.abs(am - bm)
        if (d > Math.PI) d = Math.PI * 2 - d
        // the control point pulls toward the centre more the farther apart the ends are
        const pull = linkR * (1 - Math.min(1, d / Math.PI) * 0.92) * 0.7
        const mid = Math.atan2(Math.sin(am) + Math.sin(bm), Math.cos(am) + Math.cos(bm))
        const [qx, qy] = pt(mid, pull)
        const [ax, ay] = pt(am, linkR)
        const [bx, by] = pt(bm, linkR)
        const ribbon = a1 - a0 > 0.004 || b1 - b0 > 0.004
        let d1 = `M${ax.toFixed(1)},${ay.toFixed(1)}Q${qx.toFixed(1)},${qy.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`
        if (ribbon) {
          const [p0x, p0y] = pt(a0, linkR)
          const [p1x, p1y] = pt(a1, linkR)
          const [q0x, q0y] = pt(b0, linkR)
          const [q1x, q1y] = pt(b1, linkR)
          d1 = `M${p0x},${p0y}A${linkR},${linkR} 0 0 1 ${p1x},${p1y}Q${qx},${qy} ${q0x},${q0y}A${linkR},${linkR} 0 0 1 ${q1x},${q1y}Q${qx},${qy} ${p0x},${p0y}Z`
        }
        const samples: [number, number][] = []
        for (let t = 0; t <= 1.0001; t += 1 / 24) {
          const u = 1 - t
          samples.push([u * u * ax + 2 * u * t * qx + t * t * bx, u * u * ay + 2 * u * t * qy + t * t * by])
        }
        return { d: d1, ribbon, samples, ends: [pt(am, linkR), pt(bm, linkR)] as const, mid: samples[12] }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [links, starts, linkR, c]
  )

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable && links.length ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null ? (links[active] ?? null) : null)
  }, [active, links])

  const ox = Math.max(0, (width - D) / 2)
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const x = ev.clientX - b.left - ox
    const y = ev.clientY - b.top
    let best: number | null = null
    let bd = 64
    curves.forEach((cv, i) => {
      for (const [px, py] of cv.samples) {
        const d = (px - x) ** 2 + (py - y) ** 2
        if (d < bd) {
          bd = d
          best = i
        }
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(links.length - 1, j + 1)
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

  const where = (l: CircosLocus) => `chr${norm(l.chr)}:${(l.pos / 1e6).toFixed(1)}${l.end != null && l.end - l.pos > 5e5 ? `–${(l.end / 1e6).toFixed(1)}` : ""} Mb`
  const describe = (l: CircosLink) => `${l.label ? `${l.label}, ` : ""}${where(l.a)} to ${where(l.b)}${l.kind ? `, ${l.kind}` : ""}`
  const fl = selected != null ? links[selected] : focused ? links[cursor] : null
  const label = ariaLabel ?? `Circos plot of ${chrs.length} chromosomes${tracks.length ? `, tracks: ${tracks.map((t) => t.name).join(", ")}` : ""}, ${links.length} links${links.length ? `: ${links.slice(0, 6).map(describe).join("; ")}${links.length > 6 ? "; …" : ""}` : ""}`

  return (
    <div data-slot="circos-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: D }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, links.length - 1),
              "aria-valuenow": fl ? links.indexOf(fl) : 0,
              "aria-valuetext": fl ? describe(fl) : label,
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
          <svg width={D} height={D} aria-hidden className="absolute top-0 overflow-visible" style={{ left: ox }}>
            {/* the ideogram */}
            {chrs.map((k, i) => {
              const a0 = starts.get(k)!
              const a1 = a0 + (lengths[k] / total) * span
              const capA = IDEO / 2 / (R - IDEO / 2)
              const lit = active != null && [links[active].a.chr, links[active].b.chr].map(norm).includes(k)
              const hue = HUES[i % HUES.length]
              const [tx, ty] = pt((a0 + a1) / 2, R + 13)
              return (
                <g key={k}>
                  <path
                    d={arc(a0 + Math.min(capA, (a1 - a0) / 2 - 0.0005), a1 - Math.min(capA, (a1 - a0) / 2 - 0.0005), R - IDEO / 2)}
                    fill="none"
                    stroke={lit ? `var(--${hue})` : `color-mix(in oklab, var(--${hue}) 38%, var(--${hue}-container))`}
                    strokeWidth={IDEO}
                    strokeLinecap="round"
                  />
                  {(a1 - a0) * R > 12 && (
                    <text x={tx} y={ty} dy="0.35em" textAnchor="middle" className={cn("text-[0.6875rem] font-[560] tabular-nums", lit ? "fill-foreground" : "fill-muted-foreground")}>
                      {k}
                    </text>
                  )}
                </g>
              )
            })}

            {/* tracks */}
            {tracks.map((t, k) => {
              const { outer, inner } = rings[k]
              const vals = t.data.map((d) => d.value)
              const lo = t.domain?.[0] ?? Math.min(0, ...vals)
              const hi = t.domain?.[1] ?? Math.max(0, ...vals)
              const signed = t.kind === "bars" && lo < 0 && hi > 0
              const m = signed ? Math.max(-lo, hi) : 1
              const [d0, d1] = signed ? [-m, m] : [lo, hi === lo ? lo + 1 : hi]
              const rOf = (v: number) => inner + ((Math.max(d0, Math.min(d1, v)) - d0) / (d1 - d0)) * (outer - inner)
              const base = signed ? rOf(0) : inner
              const pos: string[] = []
              const neg: string[] = []
              const dots: string[] = []
              for (const d of t.data) {
                if (!starts.has(norm(d.chr))) continue
                const a = ang(d.chr, d.pos)
                const r = rOf(d.value)
                if (t.kind === "bars") {
                  const [x0, y0] = pt(a, base)
                  const [x1, y1] = pt(a, r)
                  ;(d.value < 0 ? neg : pos).push(`M${x0.toFixed(1)},${y0.toFixed(1)}L${x1.toFixed(1)},${y1.toFixed(1)}`)
                } else {
                  const [x, y] = pt(a, r)
                  dots.push(`M${(x + 1.3).toFixed(1)},${y.toFixed(1)}a1.3,1.3 0 1 0 -2.6,0a1.3,1.3 0 1 0 2.6,0`)
                }
              }
              const color = t.color ?? (k % 2 ? "orange" : "red")
              return (
                <g key={t.name} opacity={active != null ? 0.45 : 1}>
                  {chrs.map((ch) => {
                    const a0 = starts.get(ch)!
                    const a1 = a0 + (lengths[ch] / total) * span
                    return <path key={ch} d={sector(a0, a1, inner - 2, outer + 2)} fill="var(--surface-container)" />
                  })}
                  {signed && chrs.map((ch) => <path key={`z${ch}`} d={arc(starts.get(ch)!, starts.get(ch)! + (lengths[ch] / total) * span, base)} fill="none" stroke="var(--outline-variant)" strokeWidth={1} />)}
                  {pos.length > 0 && <path d={pos.join("")} stroke={`var(--${color})`} strokeWidth={1.3} strokeLinecap="round" />}
                  {neg.length > 0 && <path d={neg.join("")} stroke={`var(--${t.negative ?? "blue"})`} strokeWidth={1.3} strokeLinecap="round" />}
                  {dots.length > 0 && <path d={dots.join("")} fill={`var(--${color})`} />}
                </g>
              )
            })}

            {/* links */}
            {curves.map((cv, i) => {
              const l = links[i]
              const col = `var(--${colorOf(l)})`
              const here = active === i
              const dim = active != null && !here
              return cv.ribbon ? (
                <path key={i} d={cv.d} fill={col} fillOpacity={here ? 0.8 : dim ? 0.08 : 0.35} stroke="none" />
              ) : (
                <path key={i} d={cv.d} fill="none" stroke={col} strokeOpacity={here ? 1 : dim ? 0.12 : 0.75} strokeWidth={here ? 3 : 1.75} strokeLinecap="round" />
              )
            })}
            {active != null &&
              curves[active] &&
              (() => {
                const cv = curves[active]
                const l = links[active]
                const text = describe(l)
                const w = text.length * 6.6 + 18
                const [mx, my] = cv.mid
                const lx = Math.max(-ox, Math.min(D + ox - w, mx - w / 2))
                return (
                  <g>
                    {cv.ends.map(([x, y], k) => (
                      <circle key={k} cx={x} cy={y} r={4} fill={`var(--${colorOf(l)})`} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={lx} y={my - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={my} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (kindList.length > 0 || tracks.length > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[0.75rem] text-foreground" aria-hidden>
          {kindList.map((k) => (
            <span key={k.name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="h-1.5 w-4 rounded-full" style={{ background: `var(--${k.color})` }} />
              {k.name}
            </span>
          ))}
          {tracks.map((t, i) => (
            <span key={t.name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="text-muted-foreground tabular-nums">{i === 0 ? "Outer ring" : i === tracks.length - 1 ? "Inner ring" : `Ring ${i + 1}`}</span>
              {t.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { CircosPlot, type CircosPlotProps }
