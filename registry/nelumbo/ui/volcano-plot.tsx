"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Volcano Plot
 *
 * A differential expression result as most papers show it, each gene's fold
 * change across against the strength of its evidence (−log10 p) up, in the
 * chart family's language:
 *
 * - Genes are drawn on a canvas, so a whole transcriptome stays smooth: the
 *   ones that pass `alpha` and `lfcThreshold` in full color, up in red and
 *   down in blue, the rest in the outline color under them, the most
 *   significant on top.
 * - Fold change runs across, centred on zero; −log10 of the adjusted (or raw)
 *   p-value on a value axis on the right, with dotted lines at the
 *   thresholds. A gene past the top is drawn as a triangle at the edge.
 * - The most significant genes are named in pills placed so none overlap;
 *   `labels` takes a count or the genes to name.
 * - Pointing at a gene rings it and names it; `selectable` makes the plot
 *   one keyboard stop where Left and Right walk the significant genes by
 *   fold change, and `onActiveChange` gets the gene.
 *
 *   <VolcanoPlot genes={results} alpha={0.05} lfcThreshold={1} />
 *
 * Helpers: `volcanoCall` (up, down or not significant, for one gene).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type VolcanoGene = {
  gene: string
  /** log2 fold change. */
  lfc: number
  /** Raw p-value. */
  pvalue?: number | null
  /** Adjusted p-value; a gene without one (filtered) is never significant. */
  padj?: number | null
}

export type VolcanoFocus = (VolcanoGene & { call: "up" | "down" | "none" }) | null

const pOf = (g: VolcanoGene, by: "padj" | "pvalue") => (by === "padj" ? g.padj : g.pvalue)

/** Up, down or not significant: the p-value (adjusted by default) below alpha and |lfc| at least the threshold. */
export function volcanoCall(g: VolcanoGene, alpha = 0.05, lfcThreshold = 1, by: "padj" | "pvalue" = "padj"): "up" | "down" | "none" {
  const p = pOf(g, by)
  if (p == null || !(p < alpha) || Math.abs(g.lfc) < lfcThreshold) return "none"
  return g.lfc > 0 ? "up" : "down"
}

type VolcanoPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  genes: VolcanoGene[]
  alpha?: number
  /** Dotted lines at ± this log2 fold change, which a gene must also pass. Default 1. */
  lfcThreshold?: number
  /** Which p-value is drawn and tested. Default "padj". */
  by?: "padj" | "pvalue"
  /** Genes named in pills: the most significant N, or these names. Default 8. */
  labels?: number | string[]
  /** The fold change axis reaches ± this. Default: from the data, at least 2. */
  xLimit?: number
  /** The −log10 p axis reaches this; genes past it sit on the edge. Default: from the data. */
  yLimit?: number
  colors?: { up?: Color; down?: Color }
  /** Axis names. */
  xLabel?: string
  yLabel?: string
  /** Chips counting up, down and not significant. Default true. */
  legend?: boolean
  /** Point radius in px. Default: from the count, 1.4 to 3.5. */
  pointSize?: number
  /** Height in px. Default 360. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: VolcanoFocus) => void
  /** The gene lit at first. */
  defaultSelected?: string
}

const PAD = { l: 8, r: 44, t: 30, b: 40 }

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

const fmtP = (p: number) => (p < 0.001 ? p.toExponential(1).replace("e", "×10^") : p.toFixed(3))

function VolcanoPlot({
  genes,
  alpha = 0.05,
  lfcThreshold = 1,
  by = "padj",
  labels = 8,
  xLimit,
  yLimit,
  colors,
  xLabel = "log2 fold change",
  yLabel,
  legend = true,
  pointSize,
  height = 360,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: VolcanoPlotProps) {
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

  const up = `var(--${colors?.up ?? "red"})`
  const down = `var(--${colors?.down ?? "blue"})`
  const calls = React.useMemo(() => genes.map((g) => volcanoCall(g, alpha, lfcThreshold, by)), [genes, alpha, lfcThreshold, by])
  const counts = { up: 0, down: 0, none: 0 }
  for (const c of calls) counts[c]++

  // ---- scales: fold change across, −log10 p up the right
  const nlp = React.useCallback((g: VolcanoGene) => -Math.log10(Math.max(1e-300, pOf(g, by) ?? 1)), [by])
  const xlim = React.useMemo(() => {
    if (xLimit) return xLimit
    const a = genes.map((g) => Math.abs(g.lfc)).filter(Number.isFinite).sort((p, q) => p - q)
    const q = a[Math.floor(a.length * 0.999)] ?? 2
    return Math.max(2, Math.ceil(q))
  }, [genes, xLimit])
  const ylim = React.useMemo(() => {
    if (yLimit) return yLimit
    const a = genes.map(nlp).filter(Number.isFinite).sort((p, q) => p - q)
    // the strongest gene, unless a few run far past the rest: then those sit on the edge
    const most = a[a.length - 1] ?? 5
    const tail = a[Math.floor(a.length * 0.999)] ?? most
    const top = Math.max(-Math.log10(alpha) * 1.5, Math.min(most, tail * 4) * 1.08)
    const step = top <= 6 ? 1 : top <= 15 ? 2 : top <= 40 ? 5 : top <= 80 ? 10 : 20
    return Math.ceil(top / step) * step
  }, [genes, yLimit, nlp, alpha])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = React.useCallback((lfc: number) => PAD.l + 6 + ((Math.max(-xlim, Math.min(xlim, lfc)) + xlim) / (2 * xlim)) * (iw - 12), [xlim, iw])
  const sy = React.useCallback((v: number) => PAD.t + ih - (Math.min(ylim, Math.max(0, v)) / ylim) * (ih - 4), [ih, ylim])
  const px = React.useCallback((g: VolcanoGene) => sx(g.lfc), [sx])
  const py = React.useCallback((g: VolcanoGene) => sy(nlp(g)), [sy, nlp])
  const r = pointSize ?? Math.max(1.4, Math.min(3.5, 90 / Math.sqrt(genes.length)))

  // draw order: the rest, then significant genes with the most significant last
  const order = React.useMemo(() => {
    const idx = genes.map((_, i) => i)
    const rank = (i: number) => (calls[i] === "none" ? -1 : nlp(genes[i]))
    return idx.sort((a, b) => rank(a) - rank(b))
  }, [genes, calls, nlp])

  const specs = React.useMemo(() => ["var(--outline-variant)", up, down, "var(--foreground)"], [up, down])
  const resolved = useResolved(wrap, specs)

  // ---- focus
  const significant = React.useMemo(() => order.filter((i) => calls[i] !== "none").sort((a, b) => genes[a].lfc - genes[b].lfc), [order, calls, genes])
  const byName = React.useMemo(() => new Map(genes.map((g, i) => [g.gene, i])), [genes])
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(defaultSelected ? (byName.get(defaultSelected) ?? null) : null)
  const [cursor, setCursor] = React.useState<number>(selected ?? significant[0] ?? 0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): VolcanoFocus => (i == null || !genes[i] ? null : { ...genes[i], call: calls[i] })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, genes])

  // ---- draw
  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || resolved.length !== specs.length) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(width * dpr)
    cv.height = Math.round(height * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    for (const i of order) {
      const g = genes[i]
      if (!Number.isFinite(g.lfc)) continue
      const c = calls[i]
      ctx.fillStyle = c === "up" ? resolved[1] : c === "down" ? resolved[2] : resolved[0]
      ctx.globalAlpha = c === "none" ? 0.7 : 0.9
      const x = px(g)
      const y = py(g)
      ctx.beginPath()
      if (nlp(g) > ylim) {
        // past the top: a triangle at the edge, pointing up
        const d = -1
        ctx.moveTo(x, y + d * r * 1.6)
        ctx.lineTo(x - r * 1.5, y - d * r * 0.9)
        ctx.lineTo(x + r * 1.5, y - d * r * 0.9)
        ctx.closePath()
      } else ctx.arc(x, y, c === "none" ? r : r * 1.15, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }, [width, height, resolved, specs.length, order, genes, calls, px, py, nlp, r, ylim])

  // ---- pointer: the nearest gene within 12px
  const grid = React.useMemo(() => {
    const cell = 12
    const m = new Map<string, number[]>()
    genes.forEach((g, i) => {
      const key = `${Math.floor(px(g) / cell)},${Math.floor(py(g) / cell)}`
      if (!m.has(key)) m.set(key, [])
      m.get(key)!.push(i)
    })
    return { cell, m }
  }, [genes, px, py])
  const nearest = (mx: number, my: number) => {
    const { cell, m } = grid
    const gx = Math.floor(mx / cell)
    const gy = Math.floor(my / cell)
    let best = -1
    let bd = 12 * 12
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const i of m.get(`${gx + dx},${gy + dy}`) ?? []) {
          // a significant gene wins over a nearer grey one only by a little
          const d = (px(genes[i]) - mx) ** 2 + (py(genes[i]) - my) ** 2 - (calls[i] !== "none" ? 20 : 0)
          if (d < bd) {
            bd = d
            best = i
          }
        }
    return best < 0 ? null : best
  }
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    return nearest(ev.clientX - b.left, ev.clientY - b.top)
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!significant.length) return
    const i = Math.max(0, significant.indexOf(cursor))
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = significant[(i + 1) % significant.length]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = significant[(i - 1 + significant.length) % significant.length]
    else if (ev.key === "Home") next = significant[0]
    else if (ev.key === "End") next = significant[significant.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  // ---- labels: the most significant genes, each tries above, right, left and below
  const placed = React.useMemo(() => {
    if (!width) return []
    const want =
      typeof labels === "number"
        ? [...order].reverse().filter((i) => calls[i] !== "none").slice(0, labels)
        : labels.map((n) => byName.get(n)).filter((i): i is number => i != null)
    const boxes: [number, number, number, number][] = []
    const out: { i: number; x: number; y: number; w: number }[] = []
    const h = 20
    for (const i of want) {
      const g = genes[i]
      const w = g.gene.length * 6.6 + 16
      const gx = px(g)
      const gy = py(g)
      const gap = 10
      // away from the middle first: a gene up goes right, a gene down left
      const side = g.lfc >= 0 ? 1 : -1
      const tries: [number, number][] = [
        [gx, gy - gap - h / 2],
        [gx + side * (gap + w / 2), gy],
        [gx - side * (gap + w / 2), gy],
        [gx + side * (gap + w / 2), gy - 18],
        [gx + side * (gap + w / 2), gy + 18],
        [gx, gy + gap + h / 2],
      ]
      const spot = tries.find(([x, y]) => {
        const b: [number, number, number, number] = [x - w / 2 - 2, y - h / 2 - 2, x + w / 2 + 2, y + h / 2 + 2]
        if (b[0] < 2 || b[2] > width - PAD.r + 6 || b[1] < 2 || b[3] > height - PAD.b) return false
        return !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])
      })
      if (!spot) continue
      boxes.push([spot[0] - w / 2 - 2, spot[1] - h / 2 - 2, spot[0] + w / 2 + 2, spot[1] + h / 2 + 2])
      out.push({ i, x: spot[0], y: spot[1], w })
    }
    return out
  }, [labels, order, calls, byName, genes, px, py, width, height])

  // ---- ticks
  const xStep = xlim <= 3 ? 1 : xlim <= 8 ? 2 : 5
  const xTicks: number[] = []
  for (let v = -Math.floor(xlim / xStep) * xStep; v <= xlim; v += xStep) xTicks.push(v)
  const yStep = ylim <= 6 ? 1 : ylim <= 15 ? 2 : ylim <= 40 ? 5 : ylim <= 80 ? 10 : 20
  const yTicks: number[] = []
  for (let v = 0; v <= ylim + 1e-9; v += yStep) yTicks.push(v)
  const pName = by === "padj" ? "adjusted p" : "p"

  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `Volcano plot of ${genes.length.toLocaleString("en-US")} genes: ${counts.up.toLocaleString("en-US")} up, ${counts.down.toLocaleString("en-US")} down at ${pName} below ${alpha}${lfcThreshold ? ` and a fold change of at least ${2 ** lfcThreshold}` : ""}`
  const colorOf = (i: number) => (calls[i] === "up" ? up : calls[i] === "down" ? down : "var(--muted-foreground)")
  const activeG = active != null ? genes[active] : undefined

  return (
    <div data-slot="volcano-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": Math.max(1, significant.length),
              "aria-valuenow": Math.max(1, significant.indexOf(cursor) + 1),
              "aria-valuetext": f ? `${f.gene}: log2 fold change ${f.lfc.toFixed(2)}, ${pName} ${pOf(f, by) != null ? fmtP(pOf(f, by)!) : "none"}` : label,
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
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* zero, the thresholds, and the axes' values */}
            <line x1={sx(0)} x2={sx(0)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {lfcThreshold > 0 &&
              [lfcThreshold, -lfcThreshold].map((t) => (
                <line key={t} x1={sx(t)} x2={sx(t)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
              ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={sy(-Math.log10(alpha))} y2={sy(-Math.log10(alpha))} stroke="var(--outline)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tracking-[0.02em] tabular-nums">
                {t}
              </text>
            ))}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={PAD.t + ih + 6} y2={PAD.t + ih + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={PAD.t + ih + 24} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {t > 0 ? `+${t}` : t}
                </text>
              </g>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {yLabel ?? `−log10 ${pName}`}
            </text>
            <text x={PAD.l + iw} y={height - 2} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {xLabel}
            </text>
          </svg>
        )}
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0" style={{ width, height }} />
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* named genes: tonal pills in their direction's color */}
            {placed.map(({ i, x, y, w }) =>
              active === i ? null : (
                <g key={i}>
                  <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={10} fill={`color-mix(in oklab, ${colorOf(i)} 16%, var(--background))`} />
                  <text x={x} y={y} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] italic">
                    {genes[i].gene}
                  </text>
                </g>
              )
            )}
            {/* the gene in focus: a ring, and its name in an inverse pill */}
            {activeG &&
              (() => {
                const x = px(activeG)
                const y = py(activeG)
                const text = `${activeG.gene}  ${activeG.lfc > 0 ? "+" : ""}${activeG.lfc.toFixed(2)}`
                const w = text.length * 6.6 + 16
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={r + 4} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <circle cx={x} cy={y} r={r + 1} fill={active != null ? colorOf(active) : undefined} />
                    <rect x={lx} y={y - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>

      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Genes">
          {(
            [
              ["Up", counts.up, up],
              ["Down", counts.down, down],
              ["Not significant", counts.none, "var(--outline-variant)"],
            ] as const
          ).map(([name, n, c]) => (
            <span key={name} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: c }} />
              {name}
              <span className="tabular-nums text-muted-foreground">{n.toLocaleString("en-US")}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { VolcanoPlot, type VolcanoPlotProps }
