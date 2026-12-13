"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Screen Scatter
 *
 * Two screens, or one screen in two conditions, against each other as
 * MAGeCK-MLE results are read: each gene's selection score (beta) in the
 * control on the horizontal axis and in the treatment up the right-hand
 * axis, so a gene that matters only under treatment leaves the diagonal.
 *
 * - Genes are drawn on a canvas; the ones that pass `alpha` and sit at
 *   least `delta` from the diagonal in color (more selected under
 *   treatment in `up`, less in `down`), the rest pale beneath.
 * - The diagonal is a solid line and the `delta` band a dotted pair around
 *   it; a score past an axis is drawn as a triangle at its edge.
 * - The strongest hits are named in pills placed so none overlap; `labels`
 *   takes a count or the genes to name.
 * - Pointing at a gene rings and names it; `selectable` makes the plot one
 *   keyboard stop where Left and Right walk the hits by distance from the
 *   diagonal, and `onActiveChange` gets the gene.
 *
 *   <ScreenScatter genes={genes} xLabel="Control" yLabel="Treatment" />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ScatterGene = {
  gene: string
  /** Selection score in the first condition (horizontal). */
  x: number
  /** Selection score in the second condition (vertical). */
  y: number
  /** FDR of the difference or of the second condition; a gene without one is never a hit. */
  fdr?: number | null
}
export type ScatterFocus = (ScatterGene & { call: "up" | "down" | "none" }) | null

type ScreenScatterProps = Omit<React.ComponentProps<"div">, "children"> & {
  genes: ScatterGene[]
  alpha?: number
  /** How far from the diagonal (y - x) a hit must be. Default 0.5; the dotted band shows it. */
  delta?: number
  /** Genes named in pills: the strongest N, or these names. Default 8. */
  labels?: number | string[]
  colors?: { up?: Color; down?: Color }
  xLabel?: string
  yLabel?: string
  legend?: boolean
  pointSize?: number
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: ScatterFocus) => void
  defaultSelected?: string
}

const PAD = { l: 8, r: 48, t: 30, b: 40 }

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
        }),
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

const fmtP = (p: number) => (p < 0.001 ? p.toExponential(1) : p.toFixed(3))

function ScreenScatter({
  genes: input,
  alpha = 0.05,
  delta = 0.5,
  labels = 8,
  colors,
  xLabel = "Control",
  yLabel = "Treatment",
  legend = true,
  pointSize,
  height = 360,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: ScreenScatterProps) {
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

  const up = `var(--${colors?.up ?? "blue"})`
  const down = `var(--${colors?.down ?? "orange"})`
  // below, mean carries x and lfc carries y
  const genes = React.useMemo(() => input.map((g) => ({ gene: g.gene, mean: g.x, lfc: g.y, padj: g.fdr })), [input])
  const calls = React.useMemo(
    () => genes.map((g): "up" | "down" | "none" => (g.padj == null || !(g.padj < alpha) || Math.abs(g.lfc - g.mean) < delta ? "none" : g.lfc > g.mean ? "up" : "down")),
    [genes, alpha, delta],
  )
  const counts = { up: 0, down: 0, none: 0 }
  for (const c of calls) counts[c]++

  // ---- scales: log10 mean across, fold change up the right
  const ext = React.useMemo(() => {
    const q = (v: number[], f: number) => {
      const a = v.filter(Number.isFinite).sort((p, r) => p - r)
      return a[Math.min(a.length - 1, Math.max(0, Math.floor(a.length * f)))] ?? 0
    }
    const xs = genes.map((g) => g.mean)
    const ys = genes.map((g) => g.lfc)
    const lo = (v: number) => Math.floor(v * 2) / 2
    const hi = (v: number) => Math.ceil(v * 2) / 2
    return { x0: Math.min(-0.5, lo(q(xs, 0.0005))), x1: Math.max(0.5, hi(q(xs, 0.9995))), y0: Math.min(-0.5, lo(q(ys, 0.0005))), y1: Math.max(0.5, hi(q(ys, 0.9985))) }
  }, [genes])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = React.useCallback((mean: number) => PAD.l + 4 + ((Math.max(ext.x0, Math.min(ext.x1, mean)) - ext.x0) / (ext.x1 - ext.x0)) * (iw - 8), [ext, iw])
  const sy = React.useCallback((lfc: number) => PAD.t + 4 + ((ext.y1 - Math.max(ext.y0, Math.min(ext.y1, lfc))) / (ext.y1 - ext.y0)) * (ih - 8), [ih, ext])
  const r = pointSize ?? Math.max(1.4, Math.min(3.5, 90 / Math.sqrt(genes.length)))

  // draw order: the rest, then significant genes with the most significant last
  const order = React.useMemo(() => {
    const idx = genes.map((_, i) => i)
    const rank = (i: number) => (calls[i] === "none" ? -1 : Math.abs(genes[i].lfc - genes[i].mean))
    return idx.sort((a, b) => rank(a) - rank(b))
  }, [genes, calls])

  const specs = React.useMemo(() => ["var(--outline-variant)", up, down, "var(--foreground)"], [up, down])
  const resolved = useResolved(wrap, specs)

  // ---- focus
  const significant = React.useMemo(
    () => order.filter((i) => calls[i] !== "none").sort((a, b) => genes[a].lfc - genes[a].mean - (genes[b].lfc - genes[b].mean)),
    [order, calls, genes],
  )
  const byName = React.useMemo(() => new Map(genes.map((g, i) => [g.gene, i])), [genes])
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(defaultSelected ? (byName.get(defaultSelected) ?? null) : null)
  const [cursor, setCursor] = React.useState<number>(selected ?? significant[0] ?? 0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): ScatterFocus =>
    i == null || !genes[i] ? null : { gene: genes[i].gene, x: genes[i].mean, y: genes[i].lfc, fdr: genes[i].padj, call: calls[i] }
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
      const x = sx(g.mean)
      const y = sy(g.lfc)
      ctx.beginPath()
      if (g.lfc > ext.y1 || g.lfc < ext.y0) {
        // past the axis: a triangle at the edge, pointing the way it went
        const d = g.lfc > 0 ? -1 : 1
        ctx.moveTo(x, y + d * r * 1.6)
        ctx.lineTo(x - r * 1.5, y - d * r * 0.9)
        ctx.lineTo(x + r * 1.5, y - d * r * 0.9)
        ctx.closePath()
      } else ctx.arc(x, y, c === "none" ? r : r * 1.15, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }, [width, height, resolved, specs.length, order, genes, calls, sx, sy, r, ext])

  // ---- pointer: the nearest gene within 12px
  const grid = React.useMemo(() => {
    const cell = 12
    const m = new Map<string, number[]>()
    genes.forEach((g, i) => {
      const key = `${Math.floor(sx(g.mean) / cell)},${Math.floor(sy(g.lfc) / cell)}`
      if (!m.has(key)) m.set(key, [])
      m.get(key)!.push(i)
    })
    return { cell, m }
  }, [genes, sx, sy])
  const nearest = (px: number, py: number) => {
    const { cell, m } = grid
    const gx = Math.floor(px / cell)
    const gy = Math.floor(py / cell)
    let best = -1
    let bd = 12 * 12
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const i of m.get(`${gx + dx},${gy + dy}`) ?? []) {
          // a significant gene wins over a nearer grey one only by a little
          const d = (sx(genes[i].mean) - px) ** 2 + (sy(genes[i].lfc) - py) ** 2 - (calls[i] !== "none" ? 20 : 0)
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
        ? [...order]
            .reverse()
            .filter((i) => calls[i] !== "none")
            .slice(0, labels)
        : labels.map((n) => byName.get(n)).filter((i): i is number => i != null)
    const boxes: [number, number, number, number][] = []
    const out: { i: number; x: number; y: number; w: number }[] = []
    const h = 20
    for (const i of want) {
      const g = genes[i]
      const w = g.gene.length * 6.6 + 16
      const px = sx(g.mean)
      const py = sy(g.lfc)
      const gap = 10
      const tries: [number, number][] = [
        [px, py - gap - h / 2],
        [px + gap + w / 2, py],
        [px - gap - w / 2, py],
        [px, py + gap + h / 2],
        [px + gap + w / 2, py - 18],
        [px - gap - w / 2, py + 18],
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
  }, [labels, order, calls, byName, genes, sx, sy, width, height])

  // ---- ticks
  const ticksOf = (lo: number, hi: number) => {
    const step = hi - lo <= 4 ? 0.5 : hi - lo <= 8 ? 1 : hi - lo <= 16 ? 2 : 5
    const out: number[] = []
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v)
    return out
  }
  const xTicks = ticksOf(ext.x0, ext.x1)
  const yTicks = ticksOf(ext.y0, ext.y1)

  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `${genes.length.toLocaleString("en-US")} genes in two conditions: ${counts.up.toLocaleString("en-US")} more selected and ${counts.down.toLocaleString("en-US")} less selected under ${yLabel} at FDR below ${alpha}`
  const colorOf = (i: number) => (calls[i] === "up" ? up : calls[i] === "down" ? down : "var(--muted-foreground)")
  const activeG = active != null ? genes[active] : undefined

  return (
    <div data-slot="screen-scatter" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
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
              "aria-valuetext": f ? `${f.gene}: ${xLabel} ${f.x.toFixed(2)}, ${yLabel} ${f.y.toFixed(2)}, FDR ${f.fdr != null ? fmtP(f.fdr) : "none"}` : label,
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
            {ext.x0 < 0 && ext.x1 > 0 && <line x1={sx(0)} x2={sx(0)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--outline-variant)" strokeDasharray="2 5" strokeLinecap="round" />}
            {ext.y0 < 0 && ext.y1 > 0 && <line x1={PAD.l} x2={PAD.l + iw} y1={sy(0)} y2={sy(0)} stroke="var(--outline-variant)" strokeDasharray="2 5" strokeLinecap="round" />}
            {(() => {
              // the diagonal y = x over the part of the plot it crosses, and the dotted band of delta around it
              const lo = Math.max(ext.x0, ext.y0)
              const hi = Math.min(ext.x1, ext.y1)
              const line = (d: number, dash?: string) => {
                const a = Math.max(lo, ext.y0 - d, ext.x0)
                const b = Math.min(hi, ext.y1 - d, ext.x1)
                if (a >= b) return null
                return (
                  <line
                    key={d}
                    x1={sx(a)}
                    y1={sy(a + d)}
                    x2={sx(b)}
                    y2={sy(b + d)}
                    stroke="var(--outline)"
                    strokeWidth={dash ? 2 : 1.5}
                    strokeDasharray={dash}
                    strokeLinecap="round"
                  />
                )
              }
              return [line(0), delta > 0 ? line(delta, "0 6") : null, delta > 0 ? line(-delta, "0 6") : null]
            })()}
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tracking-[0.02em] tabular-nums">
                {t > 0 ? `+${t}` : t}
              </text>
            ))}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={PAD.t + ih + 6} y2={PAD.t + ih + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={PAD.t + ih + 24} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {`↑ ${yLabel}`}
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
              ),
            )}
            {/* the gene in focus: a ring, and its name in an inverse pill */}
            {activeG &&
              (() => {
                const x = sx(activeG.mean)
                const y = sy(activeG.lfc)
                const text = `${activeG.gene}  ${activeG.mean.toFixed(2)} → ${activeG.lfc.toFixed(2)}`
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
              ["More selected", counts.up, up],
              ["Less selected", counts.down, down],
              ["Unchanged", counts.none, "var(--outline-variant)"],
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

export { ScreenScatter, type ScreenScatterProps }
