"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Copy Number Plot
 *
 * Copy number along the genome, the log₂ ratio above and the B-allele
 * frequency below, in the chart family's language:
 *
 * - Probes (or bins) as small pale points on a canvas, so a whole genome
 *   of them stays light; the points of a called segment take a pale tone
 *   of its call.
 * - Segments as thick rounded bars at their mean log₂ ratio, in full
 *   colour by call: a mid red for gains and full red for amplifications,
 *   mid and full blue for losses and deletions, purple for copy-neutral loss of heterozygosity
 *   (whose stretch of the B-allele panel is tinted).
 * - Chromosomes alternate pale bands, named underneath; `chr` zooms to one
 *   with ticks in Mb. Value axes on the right without grid.
 * - Pointing anywhere picks the segment under it, rings its bar and names
 *   it with its copy number; `selectable` walks the called segments with
 *   the arrows and `onActiveChange` gets the one in focus.
 *
 *   <CopyNumberPlot points={bins} segments={cbs} purity={0.7} />
 *
 * Helpers: `copyNumber` (log₂ ratio to an absolute copy number, for a
 * purity and ploidy), `callSegment` (gain, loss, … from log₂ ratio and BAF).
 */

export type CNPoint = { chr: string; pos: number; log2: number; baf?: number | null }
export type CNCall = "amp" | "gain" | "neutral" | "loss" | "del" | "loh"
export type CNSegment = { chr: string; start: number; end: number; log2: number; call?: CNCall; cn?: number; /** Mirrored BAF of the segment, 0.5 when balanced. */ baf?: number }
export type CNFocus = (CNSegment & { call: CNCall; cn: number }) | null

export const GRCH38_LENGTHS: Record<string, number> = {
  "1": 248956422, "2": 242193529, "3": 198295559, "4": 190214555, "5": 181538259, "6": 170805979, "7": 159345973, "8": 145138636,
  "9": 138394717, "10": 133797422, "11": 135086622, "12": 133275309, "13": 114364328, "14": 107043718, "15": 101991189, "16": 90338345,
  "17": 83257441, "18": 80373285, "19": 58617616, "20": 64444167, "21": 46709983, "22": 50818468, X: 156040895,
}

/** Absolute copy number from a log₂ ratio, for a tumour of this purity in a normal of this ploidy. */
export function copyNumber(log2: number, { purity = 1, ploidy = 2 }: { purity?: number; ploidy?: number } = {}) {
  const p = Math.max(0.05, Math.min(1, purity))
  return Math.max(0, (2 ** log2 * ploidy - (1 - p) * 2) / p)
}

/** A call from a segment's log₂ ratio, and its mirrored BAF when known. */
export function callSegment(log2: number, baf?: number | null, { gain = 0.2, loss = -0.25, amp = 0.9, del = -1.2, loh = 0.42 } = {}): CNCall {
  if (log2 >= amp) return "amp"
  if (log2 >= gain) return "gain"
  if (log2 <= del) return "del"
  if (log2 <= loss) return "loss"
  if (baf != null && Math.abs(baf - 0.5) > 0.5 - loh) return "loh"
  return "neutral"
}

const CALL: Record<CNCall, { color: string; name: string }> = {
  amp: { color: "var(--red)", name: "Amplification" },
  gain: { color: "color-mix(in oklab, var(--red) 55%, var(--red-container))", name: "Gain" },
  neutral: { color: "var(--outline)", name: "Neutral" },
  loss: { color: "color-mix(in oklab, var(--blue) 55%, var(--blue-container))", name: "Loss" },
  del: { color: "var(--blue)", name: "Deletion" },
  loh: { color: "var(--purple)", name: "Copy-neutral LOH" },
}
const PALE: Record<CNCall, string> = {
  amp: "color-mix(in oklab, var(--red) 45%, var(--background))",
  gain: "color-mix(in oklab, var(--red) 40%, var(--background))",
  neutral: "color-mix(in oklab, var(--outline) 45%, var(--background))",
  loss: "color-mix(in oklab, var(--blue) 40%, var(--background))",
  del: "color-mix(in oklab, var(--blue) 45%, var(--background))",
  loh: "color-mix(in oklab, var(--purple) 40%, var(--background))",
}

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

type CopyNumberPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  points: CNPoint[]
  segments?: CNSegment[]
  /** Chromosome lengths, in order. Default GRCh38's autosomes and X. */
  lengths?: Record<string, number>
  /** One chromosome, with ticks in Mb. */
  chr?: string
  purity?: number
  ploidy?: number
  /** The log₂ axis's extent either side of 0. Default 2. */
  range?: number
  /** Height of the log₂ panel; the BAF panel is 0.6 of it. Default 200. */
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: CNFocus) => void
}

const PAD = { l: 4, r: 46, t: 24 }
const GAP = 34

function CopyNumberPlot({
  points,
  segments = [],
  lengths = GRCH38_LENGTHS,
  chr,
  purity = 1,
  ploidy = 2,
  range = 2,
  height = 200,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: CopyNumberPlotProps) {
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

  const chrs = chr ? [chr.replace(/^chr/i, "")] : Object.keys(lengths)
  const offsets = React.useMemo(() => {
    const m = new Map<string, number>()
    let o = 0
    for (const c of chrs) {
      m.set(c, o)
      o += lengths[c] ?? 0
    }
    return { m, total: o || 1 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chrs.join(","), lengths])
  const norm = (c: string) => c.replace(/^chr/i, "")
  const iw = Math.max(10, width - PAD.l - PAD.r)
  const gx = (c: string, pos: number) => PAD.l + (((offsets.m.get(norm(c)) ?? 0) + pos) / offsets.total) * iw
  const h1 = height
  const h2 = Math.round(height * 0.6)
  const y1 = (v: number) => PAD.t + h1 / 2 - (Math.max(-range, Math.min(range, v)) / range) * (h1 / 2 - 4)
  const top2 = PAD.t + h1 + GAP
  const y2 = (v: number) => top2 + h2 - 4 - v * (h2 - 8)
  const total = top2 + h2 + 26

  const segs = React.useMemo(
    () =>
      segments
        .filter((s) => offsets.m.has(norm(s.chr)))
        .map((s) => ({ ...s, call: s.call ?? callSegment(s.log2, s.baf), cn: s.cn ?? copyNumber(s.log2, { purity, ploidy }) }))
        .sort((a, b) => (offsets.m.get(norm(a.chr))! + a.start) - (offsets.m.get(norm(b.chr))! + b.start)),
    [segments, offsets, purity, ploidy]
  )
  const called = segs.filter((s) => s.call !== "neutral")

  // ---- canvas: the points
  const calls: CNCall[] = ["amp", "gain", "neutral", "loss", "del", "loh"]
  const colors = useResolved(wrap, [...calls.map((c) => PALE[c]), "color-mix(in oklab, var(--outline-variant) 80%, var(--background))"])
  React.useEffect(() => {
    const cv = canvas.current
    if (!cv || !width || colors.length < 7) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(width * dpr)
    cv.height = Math.round(total * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, total)
    // the call at each point: segments are sorted, so walk them per chromosome
    const byChr = new Map<string, typeof segs>()
    for (const s of segs) {
      const k = norm(s.chr)
      if (!byChr.has(k)) byChr.set(k, [])
      byChr.get(k)!.push(s)
    }
    const r = Math.max(0.9, Math.min(1.6, (iw / Math.max(1, points.length)) * 40))
    const buckets: Path2D[] = colors.map(() => new Path2D())
    for (const p of points) {
      const c = norm(p.chr)
      if (!offsets.m.has(c)) continue
      const s = byChr.get(c)?.find((q) => p.pos >= q.start && p.pos <= q.end)
      const k = s ? calls.indexOf(s.call) : 6
      const x = gx(c, p.pos)
      const a = y1(p.log2)
      buckets[k].moveTo(x + r, a)
      buckets[k].arc(x, a, r, 0, Math.PI * 2)
      if (p.baf != null) {
        const b = y2(p.baf)
        buckets[k].moveTo(x + r, b)
        buckets[k].arc(x, b, r, 0, Math.PI * 2)
      }
    }
    // pale neutral first, called ones on top
    for (const k of [6, 2, 5, 3, 1, 4, 0]) {
      ctx.fillStyle = colors[k]
      ctx.fill(buckets[k])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, segs, colors, width, total, offsets, range, height])

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? segs.indexOf(called[cursor] ?? segs[0]) : selected)
  const focusOf = (i: number | null): CNFocus => (i == null || i < 0 || !segs[i] ? null : segs[i])
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, segs])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const x = ev.clientX - b.left
    const y = ev.clientY - b.top
    if (y > total - 20) return null
    // the segment under x; a called one wins over a neutral one it overlaps
    let best: number | null = null
    segs.forEach((s, i) => {
      const a = gx(s.chr, s.start) - 3
      const e = gx(s.chr, s.end) + 3
      if (x >= a && x <= e && (best == null || (segs[best].call === "neutral" && s.call !== "neutral"))) best = i
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(called.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(segs.indexOf(called[j]))
  }

  const mb = (v: number) => (v === 0 ? "0" : (v / 1e6).toFixed(v < 1e7 ? 2 : 1))
  const describe = (s: NonNullable<CNFocus>) => `chr${norm(s.chr)}:${mb(s.start)}–${mb(s.end)} Mb, ${CALL[s.call].name.toLowerCase()}, CN ${s.cn.toFixed(1)}, log₂ ${s.log2 >= 0 ? "+" : "−"}${Math.abs(s.log2).toFixed(2)}`
  const f = focusOf(selected ?? (focused ? segs.indexOf(called[cursor]) : null))
  const label =
    ariaLabel ??
    `Copy number${chr ? ` of chromosome ${norm(chr)}` : " along the genome"}: ${called.length} called segments${called.length ? `, ${called.slice(0, 8).map((s) => `${CALL[s.call].name.toLowerCase()} on chr${norm(s.chr)}`).join(", ")}${called.length > 8 ? ", …" : ""}` : ""}`
  const ticks1 = Array.from({ length: 2 * Math.floor(range) + 1 }, (_, i) => i - Math.floor(range))
  const mbTicks = chr
    ? (() => {
        const L = lengths[norm(chr)] ?? 0
        const step = [5e6, 10e6, 20e6, 25e6, 50e6].find((s) => (L / s) * 46 < iw) ?? 50e6
        return Array.from({ length: Math.floor(L / step) + 1 }, (_, i) => i * step)
      })()
    : []
  const present = calls.filter((c) => c !== "neutral" && segs.some((s) => s.call === c))

  return (
    <div data-slot="copy-number-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": Math.max(0, called.length - 1),
              "aria-valuenow": f ? called.indexOf(f as (typeof called)[number]) : 0,
              "aria-valuetext": f ? describe(f) : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                const j = i == null ? -1 : called.indexOf(segs[i])
                if (j >= 0) setCursor(j)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* chromosome bands, and LOH tinted in the BAF panel */}
            {chrs.map((c, i) => {
              const a = gx(c, 0)
              const e = gx(c, lengths[c] ?? 0)
              const show = chr || e - a > 13 || i < 12
              return (
                <g key={c}>
                  {(chr || i % 2 === 0) && (
                    <>
                      <rect x={a + 0.5} y={PAD.t - 4} width={Math.max(0, e - a - 1)} height={h1 + 8} rx={Math.min(8, (e - a) / 2)} fill="var(--surface-container)" />
                      <rect x={a + 0.5} y={top2 - 4} width={Math.max(0, e - a - 1)} height={h2 + 8} rx={Math.min(8, (e - a) / 2)} fill="var(--surface-container)" />
                    </>
                  )}
                  {!chr && show && (
                    <text x={(a + e) / 2} y={top2 + h2 + 20} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                      {c}
                    </text>
                  )}
                </g>
              )
            })}
            {segs
              .filter((s) => s.call === "loh")
              .map((s, i) => (
                <rect key={i} x={gx(s.chr, s.start)} y={top2 - 4} width={Math.max(2, gx(s.chr, s.end) - gx(s.chr, s.start))} height={h2 + 8} rx={6} fill="color-mix(in oklab, var(--purple) 14%, transparent)" />
              ))}
            {chr &&
              mbTicks.map((t) => (
                <text key={t} x={gx(chr, t)} y={top2 + h2 + 20} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                  {t / 1e6}
                </text>
              ))}
            {chr && (
              <text x={PAD.l + iw} dx={12} y={top2 + h2 + 20} className="fill-muted-foreground text-[0.6875rem] font-[520]">
                Mb
              </text>
            )}

            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              log₂ copy ratio{chr ? `, chromosome ${norm(chr)}` : ""}
            </text>
            <text x={PAD.l} y={top2 - 12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              B-allele frequency
            </text>
            {ticks1.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={y1(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t > 0 ? `+${t}` : t < 0 ? `−${-t}` : "0"}
              </text>
            ))}
            {[0, 0.5, 1].map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={y2(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y1(0)} y2={y1(0)} stroke="var(--outline-variant)" strokeWidth={1} strokeDasharray="2 4" />
          </svg>
        )}
        <canvas ref={canvas} className="pointer-events-none absolute inset-0" style={{ width, height: total }} aria-hidden />
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {segs.map((s, i) => {
              const a = gx(s.chr, s.start)
              const e = Math.max(a + 3, gx(s.chr, s.end))
              const y = y1(s.log2)
              const here = active === i
              return (
                <g key={i}>
                  {here && <rect x={a - 5} y={y - 7} width={e - a + 10} height={14} rx={7} fill="none" stroke="var(--foreground)" strokeWidth={2} />}
                  <rect x={a} y={y - 2.5} width={e - a} height={5} rx={2.5} fill={CALL[s.call].color} fillOpacity={s.call === "neutral" ? 0.75 : 1} />
                  {s.baf != null && s.call !== "neutral" && (
                    <>
                      <rect x={a} y={y2(s.baf) - 1.75} width={e - a} height={3.5} rx={1.75} fill={CALL[s.call].color} />
                      <rect x={a} y={y2(1 - s.baf) - 1.75} width={e - a} height={3.5} rx={1.75} fill={CALL[s.call].color} />
                    </>
                  )}
                </g>
              )
            })}
            {active != null &&
              segs[active] &&
              (() => {
                const s = segs[active]
                const text = describe(s)
                const w = text.length * 6.6 + 18
                const a = gx(s.chr, s.start)
                const e = gx(s.chr, s.end)
                const y = y1(s.log2)
                let lx = (a + e) / 2 - w / 2
                lx = Math.max(0, Math.min(width - w, lx))
                const ly = s.log2 > 0 ? y + 22 : y - 22
                return (
                  <g>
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
      {legend && present.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem] text-foreground" aria-hidden>
          {present.map((c) => (
            <span key={c} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="h-1.5 w-4 rounded-full" style={{ background: CALL[c].color }} />
              {CALL[c].name}
            </span>
          ))}
          {purity < 1 && <span className="inline-flex h-7 items-center rounded-full bg-surface-container px-3 text-muted-foreground tabular-nums">Purity {Math.round(purity * 100)}%</span>}
        </div>
      )}
    </div>
  )
}

export { CopyNumberPlot, type CopyNumberPlotProps }
