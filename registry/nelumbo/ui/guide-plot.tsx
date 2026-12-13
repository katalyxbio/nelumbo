"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Guide Plot
 *
 * The guides behind each gene of a CRISPR screen: a row per gene, its
 * guides as dots along a shared log fold change axis, so a gene whose
 * guides agree is told from one that rests on a single guide.
 *
 * - A pale pill spans the gene's guides and a bar marks their mean; a gene
 *   that is a hit (FDR under `alpha`) is in color, enriched in `up` and
 *   depleted in `down`, any other gene in gray. The FDR is at the row's end.
 * - Pointing at a guide names its sequence and fold change; pointing at a
 *   row lights the gene. `selectable` makes the plot one keyboard stop:
 *   Left and Right walk a gene's guides, Up and Down the genes, and
 *   `onActiveChange` gets the guide.
 *
 *   <GuidePlot genes={[{ gene: "Jak1", fdr: 0.0003, guides: [{ id: "CGATG…", lfc: 9.1 }, …] }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type GuideGene = {
  gene: string
  /** FDR of the gene as a hit. */
  fdr?: number | null
  guides: { id?: string; lfc: number }[]
}
export type GuideFocus = { gene: string; guide: string; lfc: number; fdr?: number | null; mean: number; call: "up" | "down" | "none" } | null

type GuidePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  genes: GuideGene[]
  alpha?: number
  colors?: { up?: Color; down?: Color }
  /** Axis caption. Default "log2 fold change". */
  label?: string
  /** Row height in px. Default 34. */
  rowHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: GuideFocus) => void
}

const fmtP = (p: number) => (p < 0.001 ? p.toExponential(1) : p.toFixed(3))

function GuidePlot({
  genes,
  alpha = 0.05,
  colors,
  label = "log2 fold change",
  rowHeight = 34,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: GuidePlotProps) {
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

  const up = `var(--${colors?.up ?? "blue"})`
  const down = `var(--${colors?.down ?? "orange"})`
  const rows = React.useMemo(
    () =>
      genes.map((g) => {
        const guides = [...g.guides].sort((a, b) => a.lfc - b.lfc)
        const mean = guides.reduce((s, q) => s + q.lfc, 0) / (guides.length || 1)
        const call: "up" | "down" | "none" = g.fdr == null || !(g.fdr < alpha) ? "none" : mean > 0 ? "up" : "down"
        return { ...g, guides, mean, call }
      }),
    [genes, alpha],
  )
  const colorOf = (c: "up" | "down" | "none") => (c === "up" ? up : c === "down" ? down : "var(--muted-foreground)")

  const nameW = Math.max(40, Math.max(...rows.map((r) => r.gene.length)) * 7 + 12)
  const fdrW = 76
  const PAD = { t: 28, b: 34, l: nameW + 8, r: fdrW + 8 }
  const height = PAD.t + rows.length * rowHeight + PAD.b
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const [x0, x1] = React.useMemo<[number, number]>(() => {
    const all = rows.flatMap((r) => r.guides.map((q) => q.lfc))
    const lo = Math.min(0, ...all)
    const hi = Math.max(0, ...all)
    const step = hi - lo <= 6 ? 1 : hi - lo <= 14 ? 2 : 5
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step || step]
  }, [rows])
  const sx = (v: number) => PAD.l + 6 + ((v - x0) / (x1 - x0 || 1)) * (iw - 12)
  const cy = (i: number) => PAD.t + i * rowHeight + rowHeight / 2
  const step = x1 - x0 <= 6 ? 1 : x1 - x0 <= 14 ? 2 : 5
  const ticks: number[] = []
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) ticks.push(v)

  type Id = [number, number]
  const flat = React.useMemo(() => rows.flatMap((r, i) => r.guides.map((_, j) => [i, j] as Id)), [rows])
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverRow, setHoverRow] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [cursor, setCursor] = React.useState<Id>([0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const litRow = hoverRow ?? active?.[0] ?? null
  const focusOf = (a: Id | null): GuideFocus => {
    if (!a) return null
    const r = rows[a[0]]
    const q = r?.guides[a[1]]
    return q ? { gene: r.gene, guide: q.id ?? `Guide ${a[1] + 1}`, lfc: q.lfc, fdr: r.fdr, mean: r.mean, call: r.call } : null
  }
  const key = active ? `${active[0]}.${active[1]}` : ""
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const at = (ev: React.PointerEvent): { dot: Id | null; row: number | null } => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const i = Math.floor((my - PAD.t) / rowHeight)
    if (i < 0 || i >= rows.length) return { dot: null, row: null }
    let best: Id | null = null
    let bd = 12 * 12
    rows[i].guides.forEach((q, j) => {
      const d = (sx(q.lfc) - mx) ** 2 + (cy(i) - my) ** 2
      if (d < bd) {
        bd = d
        best = [i, j]
      }
    })
    return { dot: best, row: i }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(rows[i].guides.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "ArrowDown") i = Math.min(rows.length - 1, i + 1)
    else if (ev.key === "ArrowUp") i = Math.max(0, i - 1)
    else if (ev.key === "Home") [i, j] = [0, 0]
    else if (ev.key === "End") [i, j] = flat[flat.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    j = Math.min(j, rows[i].guides.length - 1)
    setCursor([i, j])
    setSelected([i, j])
  }

  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `${rows.length} genes, each with its guides: ${rows.filter((r) => r.call !== "none").length} hits at FDR below ${alpha}`

  return (
    <div data-slot="guide-plot" className={cn("w-full", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height }}
        onPointerMove={(ev) => {
          const { dot, row } = at(ev)
          setHover(dot)
          setHoverRow(row)
        }}
        onPointerLeave={() => {
          setHover(null)
          setHoverRow(null)
        }}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": flat.length,
              "aria-valuenow": Math.max(1, flat.findIndex(([i, j]) => i === cursor[0] && j === cursor[1]) + 1),
              "aria-valuetext": f ? `${f.gene}, ${f.guide}: log2 fold change ${f.lfc.toFixed(2)}${f.fdr != null ? `, gene FDR ${fmtP(f.fdr)}` : ""}` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const { dot } = at(ev)
                setSelected(dot)
                if (dot) setCursor(dot)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {label}
            </text>
            {x0 < 0 && x1 > 0 && <line x1={sx(0)} x2={sx(0)} y1={PAD.t - 4} y2={PAD.t + rows.length * rowHeight} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />}
            {ticks.map((t) => (
              <text key={t} x={sx(t)} y={height - 12} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t > 0 ? `+${t}` : t}
              </text>
            ))}
            {rows.map((r, i) => {
              const on = litRow == null || litRow === i
              const c = colorOf(r.call)
              const lo = sx(r.guides[0].lfc)
              const hi = sx(r.guides[r.guides.length - 1].lfc)
              return (
                <g key={r.gene} opacity={on ? 1 : 0.4}>
                  <text x={PAD.l - 10} y={cy(i)} dy="0.35em" textAnchor="end" className={cn("fill-foreground text-[0.75rem] font-[620] italic", litRow === i && "font-[700]")}>
                    {r.gene}
                  </text>
                  <rect x={lo - 10} y={cy(i) - 11} width={hi - lo + 20} height={22} rx={11} fill={`color-mix(in oklab, ${c} 16%, var(--background))`} />
                  <rect x={sx(r.mean) - 1.75} y={cy(i) - 8} width={3.5} height={16} rx={1.75} fill={c} opacity={0.55} />
                  {r.guides.map((q, j) => (
                    <circle
                      key={j}
                      cx={sx(q.lfc)}
                      cy={cy(i)}
                      r={active && active[0] === i && active[1] === j ? 6.5 : 5}
                      fill={c}
                      stroke={active && active[0] === i && active[1] === j ? "var(--background)" : "none"}
                      strokeWidth={2}
                    />
                  ))}
                  <text x={width - 6} y={cy(i)} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    {r.fdr != null ? `FDR ${fmtP(r.fdr)}` : ""}
                  </text>
                </g>
              )
            })}
            {active &&
              (() => {
                const fo = focusOf(active)
                if (!fo) return null
                const x = sx(fo.lfc)
                const y = cy(active[0])
                const text = `${fo.guide}  ${fo.lfc > 0 ? "+" : ""}${fo.lfc.toFixed(2)}`
                const w = text.length * 6.6 + 18
                let lx = x - w / 2
                lx = Math.max(PAD.l - 6, Math.min(width - PAD.r + 40 - w, lx))
                const above = y - 30 > PAD.t - 12
                const ly = above ? y - 28 : y + 28
                return (
                  <g>
                    <circle cx={x} cy={y} r={10} fill="none" stroke="var(--foreground)" strokeWidth={2} />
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
    </div>
  )
}

export { GuidePlot, type GuidePlotProps }
