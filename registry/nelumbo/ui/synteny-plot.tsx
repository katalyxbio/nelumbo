"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Synteny Plot
 *
 * Two genomes (or assemblies) laid against each other through the blocks
 * they share, in the chart family's language, two ways:
 *
 * - `layout="ribbon"`: each genome a row of chromosomes as rounded pills,
 *   one above the other, and each shared block a soft ribbon between them;
 *   blocks on the same strand in one colour, inverted ones in another and
 *   crossed, so fusions, fissions, translocations and inversions read as
 *   shapes.
 * - `layout="dot"`: a dot plot, genome A across and B up, each block a
 *   rounded stroke along its diagonal (rising for the same strand, falling
 *   for an inversion), chromosomes divided by hairlines and named at the
 *   edges.
 * - Pointing at a block names both its ends; pointing at a chromosome
 *   lights every block that touches it. `selectable` walks the chromosomes
 *   of genome A with the arrows, and `onActiveChange` gets the block or
 *   chromosome in focus.
 *
 *   <SyntenyPlot a={{ name: "Assembly", chromosomes: [{ name: "1", length: 2.4e8 }] }} b={…}
 *     blocks={[{ a: "1", aStart: 0, aEnd: 1e7, b: "3", bStart: 5e6, bEnd: 1.5e7, strand: "-" }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SyntenyGenome = { name: string; chromosomes: { name: string; length: number }[] }
export type SyntenyBlock = { a: string; aStart: number; aEnd: number; b: string; bStart: number; bEnd: number; strand?: "+" | "-"; identity?: number }
export type SyntenyFocus = { block: SyntenyBlock | null; chromosome: { genome: "a" | "b"; name: string } | null } | null

type SyntenyPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  a: SyntenyGenome
  b: SyntenyGenome
  blocks: SyntenyBlock[]
  layout?: "ribbon" | "dot"
  colors?: { same?: Color; inverted?: Color }
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: SyntenyFocus) => void
}

const fmtMb = (v: number) => (v >= 1e6 ? `${Number((v / 1e6).toFixed(v >= 1e8 ? 0 : 1))} Mb` : v >= 1e3 ? `${Number((v / 1e3).toFixed(0))} kb` : `${v} bp`)

function SyntenyPlot({ a, b, blocks, layout = "ribbon", colors, height, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: SyntenyPlotProps) {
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

  const same = `var(--${colors?.same ?? "blue"})`
  const inv = `var(--${colors?.inverted ?? "orange"})`
  const total = height ?? (layout === "dot" ? Math.min(560, Math.max(300, width * 0.75)) : 260)

  // ---- positions along each genome: chromosomes end to end, a gap between them
  const lay = (g: SyntenyGenome, span: number, gapPx: number) => {
    const len = g.chromosomes.reduce((s, c) => s + c.length, 0)
    const k = (span - gapPx * (g.chromosomes.length - 1)) / len
    const off = new Map<string, number>()
    let x = 0
    for (const c of g.chromosomes) {
      off.set(c.name, x)
      x += c.length * k + gapPx
    }
    return { k, off, at: (chr: string, pos: number) => (off.get(chr) ?? 0) + pos * k }
  }

  // ---- focus
  const [hoverBlock, setHoverBlock] = React.useState<number | null>(null)
  const [hoverChr, setHoverChr] = React.useState<{ genome: "a" | "b"; name: string } | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const keyChr = focused && selectable ? cursor : selected
  const chrFocus = hoverChr ?? (keyChr != null && a.chromosomes[keyChr] ? { genome: "a" as const, name: a.chromosomes[keyChr].name } : null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    const bl = hoverBlock != null ? blocks[hoverBlock] : null
    cb.current?.(bl || chrFocus ? { block: bl ?? null, chromosome: bl ? null : chrFocus } : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverBlock, chrFocus?.genome, chrFocus?.name, blocks])
  const touches = (bl: SyntenyBlock) => (chrFocus ? (chrFocus.genome === "a" ? bl.a === chrFocus.name : bl.b === chrFocus.name) : false)
  const litOf = (i: number) => (hoverBlock != null ? hoverBlock === i : chrFocus ? touches(blocks[i]) : null)

  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(a.chromosomes.length - 1, j + 1)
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

  const say = (bl: SyntenyBlock) => `${a.name} ${bl.a}:${fmtMb(bl.aStart)}–${fmtMb(bl.aEnd)} and ${b.name} ${bl.b}:${fmtMb(bl.bStart)}–${fmtMb(bl.bEnd)}${bl.strand === "-" ? ", inverted" : ""}`
  const inverted = blocks.filter((x) => x.strand === "-").length
  const label = ariaLabel ?? `Synteny between ${a.name} (${a.chromosomes.length} chromosomes) and ${b.name} (${b.chromosomes.length}): ${blocks.length} shared blocks, ${inverted} inverted`

  // ---- the two layouts' geometry
  let body: React.ReactNode = null
  let pickBlock: (mx: number, my: number) => number | null = () => null
  let pickChr: (mx: number, my: number) => { genome: "a" | "b"; name: string } | null = () => null

  if (width > 0 && layout === "ribbon") {
    const PADX = 4
    const span = width - PADX * 2
    const LA = lay(a, span, 10)
    const LB = lay(b, span, 10)
    const yA = 34
    const yB = total - 50
    const barH = 14
    const ribbons = blocks.map((bl) => {
      const a0 = PADX + LA.at(bl.a, bl.aStart)
      let a1 = PADX + LA.at(bl.a, bl.aEnd)
      let b0 = PADX + LB.at(bl.b, bl.bStart)
      let b1 = PADX + LB.at(bl.b, bl.bEnd)
      if (bl.strand === "-") [b0, b1] = [b1, b0]
      if (a1 - a0 < 1.5) a1 = a0 + 1.5
      if (Math.abs(b1 - b0) < 1.5) b1 = b0 + (b1 >= b0 ? 1.5 : -1.5)
      const ya = yA + barH + 3
      const yb = yB - 3
      const ym = (ya + yb) / 2
      return { d: `M${a0},${ya}L${a1},${ya}C${a1},${ym} ${b1},${ym} ${b1},${yb}L${b0},${yb}C${b0},${ym} ${a0},${ym} ${a0},${ya}Z`, a0, a1, b0, b1 }
    })
    pickBlock = (mx, my) => {
      const ya = yA + barH + 3
      const yb = yB - 3
      if (my < ya || my > yb) return null
      const t = (my - ya) / (yb - ya)
      // the ribbons' edges follow a cubic in t; near enough with smoothstep
      const s = t * t * (3 - 2 * t)
      let best: number | null = null
      let w = Infinity
      ribbons.forEach((r, i) => {
        const l = r.a0 + (Math.min(r.b0, r.b1) - r.a0) * s
        const rr = r.a1 + (Math.max(r.b0, r.b1) - r.a1) * s
        const lo = Math.min(l, rr) - 1
        const hi = Math.max(l, rr) + 1
        if (mx >= lo && mx <= hi && hi - lo < w) {
          w = hi - lo
          best = i
        }
      })
      return best
    }
    const chrHit = (g: SyntenyGenome, L: ReturnType<typeof lay>, y: number, which: "a" | "b") => (mx: number, my: number) => {
      if (my < y - 4 || my > y + barH + 4) return null
      for (const c of g.chromosomes) {
        const x0 = PADX + (L.off.get(c.name) ?? 0)
        if (mx >= x0 && mx <= x0 + c.length * L.k) return { genome: which, name: c.name }
      }
      return null
    }
    const hitA = chrHit(a, LA, yA, "a")
    const hitB = chrHit(b, LB, yB, "b")
    pickChr = (mx, my) => hitA(mx, my) ?? hitB(mx, my)
    const bar = (g: SyntenyGenome, L: ReturnType<typeof lay>, y: number, which: "a" | "b", labelY: number) =>
      g.chromosomes.map((c) => {
        const x0 = PADX + (L.off.get(c.name) ?? 0)
        const w = c.length * L.k
        const lit = chrFocus?.genome === which && chrFocus.name === c.name
        return (
          <g key={`${which}${c.name}`}>
            <rect x={x0} y={y} width={w} height={barH} rx={barH / 2} fill={lit ? "color-mix(in oklab, var(--foreground) 75%, var(--surface-container-high))" : "var(--surface-container-high)"} />
            {w > c.name.length * 6.5 + 4 && (
              <text x={x0 + w / 2} y={labelY} dy="0.35em" textAnchor="middle" className={cn("text-[0.6875rem] tabular-nums", lit ? "fill-foreground font-[640]" : "fill-muted-foreground")}>
                {c.name}
              </text>
            )}
          </g>
        )
      })
    body = (
      <>
        <text x={PADX} y={10} className="fill-foreground text-[0.75rem] font-[600]">
          {a.name}
        </text>
        <text x={PADX} y={total - 6} className="fill-foreground text-[0.75rem] font-[600]">
          {b.name}
        </text>
        {ribbons.map((r, i) => {
          const lit = litOf(i)
          const col = blocks[i].strand === "-" ? inv : same
          return <path key={i} d={r.d} fill={lit === false ? `color-mix(in oklab, ${col} 12%, transparent)` : `color-mix(in oklab, ${col} ${lit ? 85 : 45}%, transparent)`} />
        })}
        {bar(a, LA, yA, "a", yA - 9)}
        {bar(b, LB, yB, "b", yB + barH + 10)}
      </>
    )
  }

  if (width > 0 && layout === "dot") {
    const nameW = 30
    const side = Math.min(width - nameW - 8, total - 28)
    const x0 = nameW
    const y0 = 4
    const LA = lay(a, side, 2)
    const LB = lay(b, side, 2)
    const X = (chr: string, p: number) => x0 + LA.at(chr, p)
    const Y = (chr: string, p: number) => y0 + side - LB.at(chr, p)
    const segs = blocks.map((bl) => {
      const xa = X(bl.a, bl.aStart)
      const xb = X(bl.a, bl.aEnd)
      const ya = bl.strand === "-" ? Y(bl.b, bl.bEnd) : Y(bl.b, bl.bStart)
      const yb = bl.strand === "-" ? Y(bl.b, bl.bStart) : Y(bl.b, bl.bEnd)
      return { xa, xb, ya, yb }
    })
    pickBlock = (mx, my) => {
      let best: number | null = null
      let d = 6
      segs.forEach((s, i) => {
        const L2 = (s.xb - s.xa) ** 2 + (s.yb - s.ya) ** 2 || 1
        const t = Math.max(0, Math.min(1, ((mx - s.xa) * (s.xb - s.xa) + (my - s.ya) * (s.yb - s.ya)) / L2))
        const e = Math.hypot(s.xa + t * (s.xb - s.xa) - mx, s.ya + t * (s.yb - s.ya) - my)
        if (e < d) {
          d = e
          best = i
        }
      })
      return best
    }
    pickChr = (mx, my) => {
      if (my > y0 + side && my < y0 + side + 24) {
        for (const c of a.chromosomes) {
          const s = x0 + (LA.off.get(c.name) ?? 0)
          if (mx >= s && mx <= s + c.length * LA.k) return { genome: "a", name: c.name }
        }
      }
      if (mx < x0 && mx > 0) {
        for (const c of b.chromosomes) {
          const s = y0 + side - (LB.off.get(c.name) ?? 0)
          if (my <= s && my >= s - c.length * LB.k) return { genome: "b", name: c.name }
        }
      }
      return null
    }
    body = (
      <>
        <rect x={x0} y={y0} width={side} height={side} rx={12} fill="var(--surface-container)" opacity={0.6} />
        {a.chromosomes.slice(1).map((c) => {
          const x = x0 + (LA.off.get(c.name) ?? 0) - 1
          return <line key={`va${c.name}`} x1={x} x2={x} y1={y0 + 4} y2={y0 + side - 4} stroke="var(--outline-variant)" strokeWidth={1} />
        })}
        {b.chromosomes.slice(1).map((c) => {
          const y = y0 + side - (LB.off.get(c.name) ?? 0) + 1
          return <line key={`hb${c.name}`} x1={x0 + 4} x2={x0 + side - 4} y1={y} y2={y} stroke="var(--outline-variant)" strokeWidth={1} />
        })}
        {segs.map((s, i) => {
          const lit = litOf(i)
          const col = blocks[i].strand === "-" ? inv : same
          return <line key={i} x1={s.xa} y1={s.ya} x2={s.xb} y2={s.yb} stroke={lit === false ? `color-mix(in oklab, ${col} 25%, var(--surface-container))` : col} strokeWidth={lit ? 4 : 2.5} strokeLinecap="round" />
        })}
        {a.chromosomes.map((c) => {
          const s = x0 + (LA.off.get(c.name) ?? 0)
          const w = c.length * LA.k
          const lit = chrFocus?.genome === "a" && chrFocus.name === c.name
          return w > 10 ? (
            <text key={`la${c.name}`} x={s + w / 2} y={y0 + side + 15} textAnchor="middle" className={cn("text-[0.6875rem] tabular-nums", lit ? "fill-foreground font-[640]" : "fill-muted-foreground")}>
              {c.name}
            </text>
          ) : null
        })}
        {b.chromosomes.map((c) => {
          const s = y0 + side - (LB.off.get(c.name) ?? 0)
          const h = c.length * LB.k
          const lit = chrFocus?.genome === "b" && chrFocus.name === c.name
          return h > 10 ? (
            <text key={`lb${c.name}`} x={x0 - 8} y={s - h / 2} dy="0.35em" textAnchor="end" className={cn("text-[0.6875rem] tabular-nums", lit ? "fill-foreground font-[640]" : "fill-muted-foreground")}>
              {c.name}
            </text>
          ) : null
        })}
        <text x={x0 + side} y={y0 + side + 15} dx={10} className="fill-foreground text-[0.75rem] font-[600]">
          {a.name}
        </text>
        <text x={x0 + 8} y={y0 + 16} className="fill-foreground text-[0.75rem] font-[600]">
          {b.name}
        </text>
      </>
    )
  }

  const hb = hoverBlock != null ? blocks[hoverBlock] : null

  return (
    <div data-slot="synteny-plot" className={cn("grid w-full gap-3", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => {
          const r = wrap.current!.getBoundingClientRect()
          const mx = ev.clientX - r.left
          const my = ev.clientY - r.top
          const c = pickChr(mx, my)
          setHoverChr(c)
          setHoverBlock(c ? null : pickBlock(mx, my))
        }}
        onPointerLeave={() => {
          setHoverBlock(null)
          setHoverChr(null)
        }}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, a.chromosomes.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": chrFocus ? `${a.name} ${chrFocus.name}: ${blocks.filter(touches).length} blocks` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const r = wrap.current!.getBoundingClientRect()
                const c = pickChr(ev.clientX - r.left, ev.clientY - r.top)
                const i = c && c.genome === "a" ? a.chromosomes.findIndex((x) => x.name === c.name) : -1
                setSelected(i >= 0 ? i : null)
                if (i >= 0) setCursor(i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {body}
          </svg>
        )}
        {hb && (
          <div style={{ top: layout === "ribbon" ? total / 2 - 12 : 0 }} className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-inverse-surface px-3 py-1 text-[0.75rem] font-[600] text-inverse-foreground tabular-nums">
            {say(hb)}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["Same strand", same],
            ["Inverted", inv],
          ] as const
        ).map(([n, c]) => (
          <span key={n} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="h-1 w-3 rounded-full" style={{ background: c }} />
            {n}
          </span>
        ))}
      </div>
    </div>
  )
}

export { SyntenyPlot, type SyntenyPlotProps }
