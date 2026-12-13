"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Admixture Plot
 *
 * Ancestry proportions from ADMIXTURE, STRUCTURE or any model of K
 * ancestral populations, in the chart family's language:
 *
 * - One thin bar per individual, its K shares stacked to one, the
 *   individuals of each population side by side in a rounded block, sorted
 *   by their main ancestry so the block reads as a gradient.
 * - Several runs (K = 2, 3, 4, …) as rows, their clusters matched to the
 *   row above so a colour keeps its meaning as K grows, each row named at
 *   the right.
 * - Populations named in pills beneath. Pointing at an individual names it
 *   and lists its shares; pointing at a cluster's chip lights that cluster
 *   in every row and pales the rest. `selectable` walks the individuals with
 *   the arrows and `onActiveChange` gets the one in focus.
 *
 *   <AdmixturePlot samples={[{ name: "NA19238", group: "YRI" }]} runs={[{ k: 2, q: [[0.99, 0.01]] }]} />
 *
 * Helpers: `alignClusters` (match one run's clusters to another's),
 * `parseQ` (an ADMIXTURE .Q file's text to rows).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "amber", "green", "red", "purple", "cyan", "pink", "orange"]

export type AdmixtureSample = { name: string; group?: string }
export type AdmixtureRun = { k: number; q: number[][]; label?: string }
export type AdmixtureFocus = { sample: string; group: string | null; k: number; shares: number[] } | null

/** An ADMIXTURE .Q file (one line per individual, K shares) to rows. */
export function parseQ(text: string): number[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim().split(/\s+/).map(Number))
}

/**
 * Reorders the columns of `q` to best match `ref`'s (by the shares two
 * clusters have in common, greedily), so a cluster keeps its colour across
 * runs. Columns beyond the reference's count follow in their own order.
 */
export function alignClusters(ref: number[][], q: number[][]): number[][] {
  const kr = ref[0]?.length ?? 0
  const k = q[0]?.length ?? 0
  const sim: [number, number, number][] = []
  for (let a = 0; a < kr; a++)
    for (let b = 0; b < k; b++) {
      let s = 0
      for (let i = 0; i < q.length; i++) s += Math.min(ref[i][a], q[i][b])
      sim.push([s, a, b])
    }
  sim.sort((x, y) => y[0] - x[0])
  const map: number[] = new Array(kr).fill(-1)
  const used = new Set<number>()
  for (const [, a, b] of sim) {
    if (map[a] !== -1 || used.has(b)) continue
    map[a] = b
    used.add(b)
  }
  const order = [...map.filter((b) => b >= 0), ...Array.from({ length: k }, (_, b) => b).filter((b) => !used.has(b))]
  return q.map((row) => order.map((b) => row[b]))
}

type AdmixturePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: AdmixtureSample[]
  /** One or more runs, each a row of shares per sample in `samples`' order. Drawn in order, top down. */
  runs: AdmixtureRun[]
  /** Cluster names for the chips, by position after alignment. */
  clusters?: string[]
  colors?: Color[]
  /** Match each run's clusters to the run above. */
  align?: boolean
  /** Sort individuals within a population by their main cluster (in the last run). */
  sort?: boolean
  rowHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: AdmixtureFocus) => void
}

function AdmixturePlot({
  samples,
  runs,
  clusters,
  colors,
  align = true,
  sort = true,
  rowHeight = 96,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: AdmixturePlotProps) {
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

  // clusters matched row to row, smallest K first, then put back in the given order
  const aligned = React.useMemo(() => {
    if (!align) return runs.map((r) => r.q)
    const idx = runs.map((_, i) => i).sort((a, b) => runs[a].k - runs[b].k)
    const out: number[][][] = new Array(runs.length)
    let prev: number[][] | null = null
    for (const i of idx) {
      const q: number[][] = prev ? alignClusters(prev, runs[i].q) : runs[i].q
      out[i] = q
      prev = q
    }
    return out
  }, [runs, align])
  const kMax = Math.max(1, ...runs.map((r) => r.k))
  const colOf = (c: number) => `var(--${(colors ?? HUES)[c % (colors ?? HUES).length]})`

  // groups in order of first appearance; individuals sorted within each
  const groups = React.useMemo(() => {
    const out: { name: string; idx: number[] }[] = []
    samples.forEach((s, i) => {
      const g = s.group ?? ""
      let e = out.find((o) => o.name === g)
      if (!e) out.push((e = { name: g, idx: [] }))
      e.idx.push(i)
    })
    if (sort && aligned.length) {
      const q = aligned[aligned.length - 1]
      for (const g of out) {
        const mean = q[0].map((_, c) => g.idx.reduce((s, i) => s + q[i][c], 0) / g.idx.length)
        const main = mean.indexOf(Math.max(...mean))
        g.idx.sort((a, b) => q[b][main] - q[a][main])
      }
    }
    return out
  }, [samples, aligned, sort])
  const order = groups.flatMap((g) => g.idx)
  const hasGroups = groups.some((g) => g.name)

  // ---- layout
  const PAD = { l: 4, r: 56, t: 4, b: hasGroups ? 40 : 8 }
  const rowGap = 12
  const groupGap = 6
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const slot = (iw - groupGap * (groups.length - 1)) / Math.max(1, samples.length)
  const height = PAD.t + runs.length * rowHeight + (runs.length - 1) * rowGap + PAD.b
  const starts: number[] = []
  {
    let n = 0
    groups.forEach((g, gi) => {
      starts.push(PAD.l + gi * groupGap + n * slot)
      n += g.idx.length
    })
  }
  const pos = new Map<number, number>() // sample -> x
  groups.forEach((g, gi) => g.idx.forEach((si, j) => pos.set(si, starts[gi] + j * slot)))
  const rowY = (r: number) => PAD.t + r * (rowHeight + rowGap)

  // ---- focus
  const [hover, setHover] = React.useState<{ s: number | null; r: number; c: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const activeS = hover ? hover.s : focused && selectable ? order[cursor] : selected
  const activeR = hover?.r ?? runs.length - 1
  const activeC = hover && hover.s == null ? hover.c : null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (activeS == null || !samples[activeS]) return cb.current?.(null)
    cb.current?.({ sample: samples[activeS].name, group: samples[activeS].group ?? null, k: runs[activeR].k, shares: aligned[activeR][activeS] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeS, activeR, samples, aligned])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const r = runs.findIndex((_, i) => my >= rowY(i) && my <= rowY(i) + rowHeight)
    if (r < 0) return null
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi]
      const x0 = starts[gi]
      if (mx >= x0 && mx < x0 + g.idx.length * slot) return { s: g.idx[Math.min(g.idx.length - 1, Math.floor((mx - x0) / slot))], r, c: null }
    }
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(order.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "PageDown") j = Math.min(order.length - 1, j + 10)
    else if (ev.key === "PageUp") j = Math.max(0, j - 10)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = order.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(order[j])
  }

  const pct = (v: number) => `${Math.round(v * 100)}%`
  const nameOf = (c: number) => clusters?.[c] ?? `Cluster ${c + 1}`
  const groupMean = (g: { idx: number[] }, r: number) => aligned[r][0].map((_, c) => g.idx.reduce((s, i) => s + aligned[r][i][c], 0) / g.idx.length)
  const label =
    ariaLabel ??
    `Admixture of ${samples.length} individuals in ${groups.length} populations, K ${runs.map((r) => r.k).join(", ")}; mean shares at K ${runs[runs.length - 1]?.k}: ${groups
      .map((g) => `${g.name || "all"} ${groupMean(g, runs.length - 1).map((v, c) => `${nameOf(c)} ${pct(v)}`).join(" ")}`)
      .join("; ")}`

  return (
    <div data-slot="admixture-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, order.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext":
                activeS != null
                  ? `${samples[activeS].name}${samples[activeS].group ? `, ${samples[activeS].group}` : ""}: ${aligned[activeR][activeS].map((v, c) => `${nameOf(c)} ${pct(v)}`).join(", ")}`
                  : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.s ?? null)
                if (h?.s != null) setCursor(order.indexOf(h.s))
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              {runs.map((_, r) =>
                groups.map((g, gi) => (
                  <clipPath key={`${r}-${gi}`} id={`adm-${r}-${gi}`}>
                    <rect x={starts[gi]} y={rowY(r)} width={g.idx.length * slot} height={rowHeight} rx={Math.min(10, (g.idx.length * slot) / 2)} />
                  </clipPath>
                ))
              )}
            </defs>
            {runs.map((run, r) => (
              <g key={r}>
                {groups.map((g, gi) => (
                  <g key={gi} clipPath={`url(#adm-${r}-${gi})`}>
                    {g.idx.map((si) => {
                      let acc = 0
                      const x = pos.get(si)!
                      return aligned[r][si].map((v, c) => {
                        const y0 = rowY(r) + acc * rowHeight
                        acc += v
                        const h = v * rowHeight
                        if (h <= 0.05) return null
                        const dim = (activeC != null && activeC !== c) || (activeS != null && activeS !== si)
                        return (
                          <rect
                            key={c}
                            x={x}
                            y={y0}
                            width={slot + 0.35}
                            height={h + 0.35}
                            fill={dim ? `color-mix(in oklab, ${colOf(c)} 30%, var(--surface-container-high))` : colOf(c)}
                          />
                        )
                      })
                    })}
                  </g>
                ))}
                <text x={PAD.l + iw + 12} y={rowY(r) + rowHeight / 2} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[500] tabular-nums">
                  {run.label ?? `K = ${run.k}`}
                </text>
              </g>
            ))}
            {activeS != null &&
              (() => {
                const x = pos.get(activeS)!
                return runs.map((_, r) => (
                  <rect key={r} x={x - 1} y={rowY(r) - 3} width={slot + 2} height={rowHeight + 6} rx={Math.min(3, slot / 2 + 1)} fill="none" stroke="var(--foreground)" strokeWidth={1.25} />
                ))
              })()}
            {hasGroups &&
              groups.map((g, gi) => {
                const x0 = starts[gi]
                const w = g.idx.length * slot
                const text = g.name
                const tw = text.length * 6.6 + 16
                const pw = Math.max(Math.min(w, tw), Math.min(tw, w + groupGap))
                const cx = x0 + w / 2
                const y = height - 30
                const hot = activeS != null && samples[activeS].group === g.name
                return (
                  <g key={g.name}>
                    {tw <= w + groupGap ? (
                      <>
                        <rect x={cx - pw / 2} y={y} width={pw} height={22} rx={11} fill={hot ? "var(--surface-container-highest)" : "var(--surface-container)"} />
                        <text x={cx} y={y + 11} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                          {text}
                        </text>
                      </>
                    ) : (
                      <text x={cx} y={y + 11} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.625rem] font-[600]">
                        {text}
                      </text>
                    )}
                  </g>
                )
              })}
            {activeS != null &&
              hover?.s != null &&
              (() => {
                const s = samples[activeS]
                const shares = aligned[activeR][activeS]
                const lines = shares.map((v, c) => ({ c, v })).filter((e) => e.v >= 0.005).sort((a, b) => b.v - a.v)
                const w = 150
                const h = 30 + lines.length * 18
                const x = pos.get(activeS)!
                const x0 = x + slot + 12 + w > width ? x - 12 - w : x + slot + 12
                const y0 = Math.max(0, Math.min(height - h, rowY(activeR) + rowHeight / 2 - h / 2))
                return (
                  <g>
                    <rect x={x0} y={y0} width={w} height={h} rx={12} fill="var(--inverse-surface)" />
                    <text x={x0 + 12} y={y0 + 18} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {s.name}
                      {s.group && <tspan opacity={0.7} fontWeight={500}>{`  ${s.group}`}</tspan>}
                    </text>
                    {lines.map((e, j) => (
                      <g key={e.c}>
                        <circle cx={x0 + 17} cy={y0 + 34 + j * 18} r={4} fill={colOf(e.c)} />
                        <text x={x0 + 28} y={y0 + 34 + j * 18} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {nameOf(e.c)}
                        </text>
                        <text x={x0 + w - 12} y={y0 + 34 + j * 18} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {pct(e.v)}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: kMax }, (_, c) => (
          <span
            key={c}
            onPointerEnter={() => setHover({ s: null, r: runs.length - 1, c })}
            onPointerLeave={() => setHover(null)}
            className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeC != null && activeC !== c && "opacity-45")}
            style={{ background: `color-mix(in oklab, ${colOf(c)} ${activeC === c ? 26 : 14}%, transparent)` }}
          >
            <span className="size-2.5 rounded-full" style={{ background: colOf(c) }} />
            {nameOf(c)}
          </span>
        ))}
      </div>
    </div>
  )
}

export { AdmixturePlot, type AdmixturePlotProps }
