"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Manhattan Plot
 *
 * A genome-wide association study as it is read, every variant's −log10 p
 * along the genome, in the chart family's language:
 *
 * - Variants are drawn on a canvas, so a million stay smooth, chromosome by
 *   chromosome in two tones of one hue on alternating pale bands, the
 *   chromosomes sized to GRCh38 (or to your `lengths`).
 * - The genome-wide line (5 × 10⁻⁸) is solid and named, the suggestive one
 *   (10⁻⁵) dotted; variants past the genome-wide line are in full color and
 *   a value past `yMax` is a triangle at the top.
 * - Each locus past the line is named once, at its lead variant, in a pill
 *   (its gene or ID), placed so none overlap.
 * - Pointing at a variant rings and names it; `selectable` makes the plot
 *   one keyboard stop where Left and Right walk the loci, and
 *   `onActiveChange` gets the variant.
 *
 *   <ManhattanPlot variants={sumstats} />
 *
 * Helpers: `leadVariants` (the most significant variant of each locus,
 * clumped by distance), `GRCH38` (chromosome lengths).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type GWASVariant = {
  chr: string
  pos: number
  p: number
  /** rsID or chr:pos:ref:alt. */
  id?: string
  /** The nearest gene, for the locus's name. */
  gene?: string
}

export type ManhattanFocus = (GWASVariant & { logp: number }) | null

/** GRCh38 chromosome lengths, in bp. */
export const GRCH38: Record<string, number> = {
  "1": 248956422, "2": 242193529, "3": 198295559, "4": 190214555, "5": 181538259, "6": 170805979, "7": 159345973, "8": 145138636,
  "9": 138394717, "10": 133797422, "11": 135086622, "12": 133275309, "13": 114364328, "14": 107043718, "15": 101991189, "16": 90338345,
  "17": 83257441, "18": 80373285, "19": 58617616, "20": 64444167, "21": 46709983, "22": 50818468, X: 156040895, Y: 57227415,
}

const norm = (c: string) => c.replace(/^chr/i, "")

/** The most significant variant of each locus below `threshold`: a variant starts a new locus more than `window` bp from any kept one. */
export function leadVariants(variants: GWASVariant[], threshold = 5e-8, window = 500_000) {
  const hits = variants.filter((v) => v.p < threshold).sort((a, b) => a.p - b.p)
  const kept: GWASVariant[] = []
  for (const v of hits) if (!kept.some((k) => norm(k.chr) === norm(v.chr) && Math.abs(k.pos - v.pos) <= window)) kept.push(v)
  return kept
}

type ManhattanPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  variants: GWASVariant[]
  /** Chromosome lengths in bp; default GRCh38. Only the chromosomes with variants are drawn, in this order. */
  lengths?: Record<string, number>
  /** Genome-wide significance. Default 5e-8. */
  threshold?: number
  /** The dotted suggestive line; null to hide. Default 1e-5. */
  suggestive?: number | null
  /** The axis stops here; variants past it are triangles at the top. Default: from the data. */
  yMax?: number
  color?: Color
  /** Loci named in pills: the leads past the threshold (default), none, or these IDs. */
  labels?: boolean | string[]
  /** Distance in bp within which variants are one locus. Default 500 kb. */
  window?: number
  /** Height in px. Default 320. */
  height?: number
  pointSize?: number
  selectable?: boolean
  onActiveChange?: (focus: ManhattanFocus) => void
}

const PAD = { l: 6, r: 48, t: 22, b: 30 }

function useResolved(ref: React.RefObject<HTMLElement | null>, specs: string[]) {
  // canvas does not read CSS variables: resolve each color through a probe, again when the theme changes
  const [colors, setColors] = React.useState<string[]>([])
  const key = specs.join("|")
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const probe = document.createElement("span")
    probe.style.display = "none"
    el.appendChild(probe)
    const ctx = document.createElement("canvas").getContext("2d")!
    const run = () =>
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.fillStyle = "#000"
          ctx.fillStyle = getComputedStyle(probe).color
          return ctx.fillStyle
        })
      )
    run()
    const mo = new MutationObserver(run)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    return () => {
      mo.disconnect()
      probe.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return colors
}

const sup = (n: number) => String(n).replace(/[-0-9]/g, (d) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(d)])
/** 5 × 10⁻⁸ */
export function formatP(p: number) {
  if (p >= 0.001) return p.toPrecision(2)
  const e = Math.floor(Math.log10(p))
  const m = p / 10 ** e
  return `${Math.abs(m - 1) < 0.05 ? "" : `${Number(m.toFixed(1))} × `}10${sup(e)}`
}

function ManhattanPlot({
  variants,
  lengths = GRCH38,
  threshold = 5e-8,
  suggestive = 1e-5,
  yMax,
  color = "blue",
  labels = true,
  window: clump = 500_000,
  height = 320,
  pointSize,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ManhattanPlotProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  // ---- the genome laid end to end: only chromosomes with variants, in the lengths' order
  const chroms = React.useMemo(() => {
    const present = new Set(variants.map((v) => norm(v.chr)))
    let at = 0
    return Object.keys(lengths)
      .filter((c) => present.has(c))
      .map((c) => {
        const o = { chr: c, start: at, len: lengths[c] }
        at += lengths[c]
        return o
      })
  }, [variants, lengths])
  const offset = React.useMemo(() => new Map(chroms.map((c, i) => [c.chr, { start: c.start, i }])), [chroms])
  const genome = chroms.reduce((a, c) => a + c.len, 0) || 1
  const gap = 4
  const iw = Math.max(1, width - PAD.l - PAD.r - gap * Math.max(0, chroms.length - 1))
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = React.useCallback(
    (chr: string, pos: number) => {
      const o = offset.get(norm(chr))
      if (!o) return -1
      return PAD.l + ((o.start + pos) / genome) * iw + o.i * gap
    },
    [offset, genome, iw]
  )
  const logp = (p: number) => -Math.log10(Math.max(1e-300, p))
  const top = React.useMemo(() => {
    if (yMax) return yMax
    let m = logp(threshold) + 1
    for (const v of variants) m = Math.max(m, logp(v.p))
    return Math.ceil(m * 1.06)
  }, [variants, yMax, threshold])
  const sy = React.useCallback((lp: number) => PAD.t + ih - (Math.min(lp, top) / top) * ih, [ih, top])
  const r = pointSize ?? Math.max(1.3, Math.min(3, 160 / Math.sqrt(variants.length)))

  const c = `var(--${color})`
  const specs = React.useMemo(
    () => [c, `color-mix(in oklab, var(--${color}) 45%, var(--${color}-container))`, `color-mix(in oklab, var(--${color}) 55%, var(--background))`, `color-mix(in oklab, var(--${color}) 28%, var(--background))`],
    [c, color]
  )
  const resolved = useResolved(wrap, specs)
  const leads = React.useMemo(() => leadVariants(variants, threshold, clump), [variants, threshold, clump])

  // ---- focus
  const byX = React.useMemo(() => [...leads].sort((a, b) => sx(a.chr, a.pos) - sx(b.chr, b.pos)), [leads, sx])
  const [hover, setHover] = React.useState<GWASVariant | null>(null)
  const [selected, setSelected] = React.useState<GWASVariant | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (byX[cursor] ?? null) : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active ? { ...active, logp: logp(active.p) } : null)
  }, [active])

  // ---- draw: by chromosome, two tones alternating; past the line in full color, drawn last
  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || resolved.length !== specs.length) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(width * dpr)
    cv.height = Math.round(height * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const tl = logp(threshold)
    const hits: GWASVariant[] = []
    for (const v of variants) {
      const lp = logp(v.p)
      if (lp >= tl) {
        hits.push(v)
        continue
      }
      const o = offset.get(norm(v.chr))
      if (!o) continue
      ctx.fillStyle = o.i % 2 ? resolved[3] : resolved[2]
      ctx.beginPath()
      ctx.arc(sx(v.chr, v.pos), sy(lp), r, 0, Math.PI * 2)
      ctx.fill()
    }
    hits.sort((a, b) => b.p - a.p)
    for (const v of hits) {
      const o = offset.get(norm(v.chr))
      if (!o) continue
      const lp = logp(v.p)
      ctx.fillStyle = o.i % 2 ? resolved[1] : resolved[0]
      const x = sx(v.chr, v.pos)
      const y = sy(lp)
      ctx.beginPath()
      if (lp > top) {
        ctx.moveTo(x, y - r * 1.8)
        ctx.lineTo(x - r * 1.6, y + r)
        ctx.lineTo(x + r * 1.6, y + r)
        ctx.closePath()
      } else ctx.arc(x, y, r * 1.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }, [width, height, resolved, specs.length, variants, offset, sx, sy, r, threshold, top])

  // ---- pointer: the nearest variant within 10px, the more significant winning ties
  const grid = React.useMemo(() => {
    const cell = 10
    const m = new Map<string, number[]>()
    variants.forEach((v, i) => {
      const x = sx(v.chr, v.pos)
      if (x < 0) return
      const key = `${Math.floor(x / cell)},${Math.floor(sy(logp(v.p)) / cell)}`
      if (!m.has(key)) m.set(key, [])
      m.get(key)!.push(i)
    })
    return { cell, m }
  }, [variants, sx, sy])
  const nearest = (px: number, py: number) => {
    const { cell, m } = grid
    const gx = Math.floor(px / cell)
    const gy = Math.floor(py / cell)
    let best = -1
    let bd = 10 * 10
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const i of m.get(`${gx + dx},${gy + dy}`) ?? []) {
          const v = variants[i]
          const d = (sx(v.chr, v.pos) - px) ** 2 + (sy(logp(v.p)) - py) ** 2 - logp(v.p) * 0.5
          if (d < bd) {
            bd = d
            best = i
          }
        }
    return best < 0 ? null : variants[best]
  }
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    return nearest(ev.clientX - b.left, ev.clientY - b.top)
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!byX.length) return
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(byX.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = byX.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(byX[next])
  }

  // ---- loci named at their leads, placed so none overlap
  const nameOf = (v: GWASVariant) => v.gene ?? v.id ?? `${norm(v.chr)}:${v.pos.toLocaleString("en-US")}`
  const placed = React.useMemo(() => {
    if (!width || labels === false) return []
    const want = labels === true ? leads : leads.filter((v) => labels.includes(v.id ?? "") || labels.includes(v.gene ?? ""))
    // the threshold's own pill, at the line's right end, is taken first
    const ty = sy(logp(threshold))
    const boxes: [number, number, number, number][] = [[width - PAD.r - 66, ty - 12, width - PAD.r, ty + 12]]
    const out: { v: GWASVariant; x: number; y: number; w: number }[] = []
    for (const v of want) {
      const name = nameOf(v)
      const w = name.length * 6.6 + 16
      const px = sx(v.chr, v.pos)
      const py = sy(logp(v.p))
      const tries: [number, number][] = [
        [px, py - 20],
        [px + w / 2 + 10, py],
        [px - w / 2 - 10, py],
        [px, py - 44],
        [px + w / 2 + 10, py - 24],
        [px - w / 2 - 10, py - 24],
        [px, py - 68],
        [px + w / 2 + 10, py - 48],
        [px - w / 2 - 10, py - 48],
      ]
      const spot = tries.find(([x, y]) => {
        const b: [number, number, number, number] = [x - w / 2 - 2, y - 12, x + w / 2 + 2, y + 12]
        if (b[0] < 0 || b[2] > width - PAD.r + 8 || b[1] < 0) return false
        return !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])
      })
      if (!spot) continue
      boxes.push([spot[0] - w / 2 - 2, spot[1] - 12, spot[0] + w / 2 + 2, spot[1] + 12])
      out.push({ v, x: spot[0], y: spot[1], w })
    }
    return out
  }, [labels, leads, sx, sy, width, threshold])

  const yStep = top <= 12 ? 2 : top <= 30 ? 5 : top <= 60 ? 10 : 20
  const yTicks: number[] = []
  for (let v = 0; v <= top; v += yStep) yTicks.push(v)
  const label =
    ariaLabel ??
    `Manhattan plot of ${variants.length.toLocaleString("en-US")} variants on ${chroms.length} chromosomes, ${leads.length} loci past ${formatP(threshold)}${leads.length ? `: ${leads.map((v) => `${nameOf(v)} on chromosome ${norm(v.chr)}, p ${formatP(v.p)}`).join("; ")}` : ""}`
  const f = selected ?? (focused ? (byX[cursor] ?? null) : null)

  return (
    <div data-slot="manhattan-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemin": 1,
              "aria-valuemax": Math.max(1, byX.length),
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${nameOf(f)}, chromosome ${norm(f.chr)} at ${f.pos.toLocaleString("en-US")}, p ${formatP(f.p)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const v = at(ev)
                setSelected(v)
                const k = v ? byX.indexOf(v) : -1
                if (k >= 0) setCursor(k)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* alternating pale bands, one per chromosome, and its name under it */}
            {chroms.map((ch, i) => {
              const x0 = sx(ch.chr, 0)
              const x1 = sx(ch.chr, ch.len)
              const wide = x1 - x0 > 9
              return (
                <g key={ch.chr}>
                  {i % 2 === 0 && <rect x={x0 - 1} y={PAD.t - 6} width={x1 - x0 + 2} height={ih + 12} rx={Math.min(8, (x1 - x0) / 2)} fill="var(--surface-container)" fillOpacity={0.55} />}
                  {(wide || i % 2 === 0) && (
                    <text x={(x0 + x1) / 2} y={height - 10} textAnchor="middle" className={cn("text-[0.6875rem] tabular-nums", active && norm(active.chr) === ch.chr ? "fill-foreground font-[600]" : "fill-muted-foreground")}>
                      {ch.chr}
                    </text>
                  )}
                </g>
              )
            })}
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l} y={10} className="fill-muted-foreground text-[0.75rem] font-[520]">
              −log₁₀ p
            </text>
            {suggestive != null && logp(suggestive) < top && (
              <line x1={PAD.l} x2={width - PAD.r} y1={sy(logp(suggestive))} y2={sy(logp(suggestive))} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            )}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(logp(threshold))} y2={sy(logp(threshold))} stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeOpacity={0.7} />
          </svg>
        )}
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0" style={{ width, height }} />
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {placed.map(({ v, x, y, w }) =>
              active === v ? null : (
                <g key={`${v.chr}:${v.pos}`}>
                  <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={10} fill={`color-mix(in oklab, ${c} 16%, var(--background))`} />
                  <text x={x} y={y} dy="0.35em" textAnchor="middle" className={cn("fill-foreground text-[0.6875rem] font-[600]", v.gene && "italic")}>
                    {nameOf(v)}
                  </text>
                </g>
              )
            )}
            {/* the threshold named at its right end */}
            <g>
              <rect x={width - PAD.r - 64} y={sy(logp(threshold)) - 10} width={62} height={20} rx={10} fill={`color-mix(in oklab, ${c} 16%, var(--background))`} />
              <text x={width - PAD.r - 33} y={sy(logp(threshold))} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                {formatP(threshold)}
              </text>
            </g>
            {active &&
              (() => {
                const x = sx(active.chr, active.pos)
                const y = sy(logp(active.p))
                const text = `${nameOf(active)}, ${formatP(active.p)}`
                const w = text.length * 6.6 + 16
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                const ly = Math.max(12, y)
                return (
                  <g>
                    <circle cx={x} cy={y} r={r + 4.5} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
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

export { ManhattanPlot, type ManhattanPlotProps }
