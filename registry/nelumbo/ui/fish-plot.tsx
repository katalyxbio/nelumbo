"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Fish Plot
 *
 * How a tumour's clones rise and fall over time, in the chart family's
 * language:
 *
 * - Each clone a smooth band as tall as its cell fraction, nested inside
 *   the clone it descends from, so a subclone grows out of its parent the
 *   way it did in the tumour.
 * - A clone that appears between two samples grows from a point, and one
 *   that is lost narrows to a point; bands are in the family's hues, the
 *   founding clone paler, a hair of the background between them.
 * - Sampling times as dashed lines with their names below.
 * - Pointing at a band lights that clone and pales the rest, and writes
 *   its fraction at each time; `selectable` walks the clones with the
 *   arrows and `onActiveChange` gets the one in focus.
 *
 *   <FishPlot times={[{ label: "Diagnosis", t: 0 }, { label: "Relapse", t: 400 }]}
 *     clones={[{ id: "1", name: "Founder", fractions: [98, 95] }, { id: "2", parent: "1", fractions: [0, 60] }]} />
 *
 * Fractions are cancer cell fractions in percent; a clone's must not exceed
 * its parent's, nor its siblings' sum their parent's (`checkClones` says
 * where they do).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "red", "amber", "green", "purple", "cyan", "pink", "orange"]

export type FishTime = { label: string; t: number }
export type FishClone = { id: string; parent?: string; name?: string; fractions: number[]; color?: Color }
export type FishFocus = FishClone | null

/** Where children outgrow their parent: one message per time and parent. */
export function checkClones(clones: FishClone[]) {
  const out: string[] = []
  for (const p of clones) {
    const kids = clones.filter((c) => c.parent === p.id)
    p.fractions.forEach((f, i) => {
      const sum = kids.reduce((s, c) => s + (c.fractions[i] ?? 0), 0)
      if (sum > f + 1e-9) out.push(`At time ${i + 1}, the clones of ${p.name ?? p.id} add up to ${sum}, more than its ${f}`)
    })
  }
  return out
}

type FishPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  times: FishTime[]
  clones: FishClone[]
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: FishFocus) => void
}

type Span = { lo: number; hi: number }

function FishPlot({ times, clones, height = 300, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: FishPlotProps) {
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

  const PAD = { l: 16, r: 16, t: 8, b: 34 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const t0 = Math.min(...times.map((t) => t.t))
  const t1 = Math.max(...times.map((t) => t.t))
  // a little room before the first sample so the founders grow in
  const lead = (t1 - t0) * 0.08
  const X = (t: number) => PAD.l + ((t - t0 + lead) / (t1 - t0 + lead) || 0) * iw
  const mid = PAD.t + ih / 2
  const H = ih / 100 // px per percent

  // ---- depth-first order, and each clone's span at each time
  const order = React.useMemo(() => {
    const out: FishClone[] = []
    const walk = (parent?: string) => {
      for (const c of clones.filter((x) => x.parent === parent)) {
        out.push(c)
        walk(c.id)
      }
    }
    walk(undefined)
    return out
  }, [clones])
  const colorOf = (c: FishClone) => {
    const i = order.indexOf(c)
    return `var(--${c.color ?? HUES[i % HUES.length]})`
  }

  const spans = React.useMemo(() => {
    const m = new Map<string, Span[]>()
    times.forEach((_, ti) => {
      const place = (kids: FishClone[], lo: number, hi: number) => {
        const used = kids.reduce((s, c) => s + (c.fractions[ti] ?? 0) * H, 0)
        const gap = (hi - lo - used) / (kids.length + 1)
        let y = lo + gap
        for (const c of kids) {
          const h = (c.fractions[ti] ?? 0) * H
          if (!m.has(c.id)) m.set(c.id, [])
          m.get(c.id)![ti] = { lo: y, hi: y + h }
          place(
            clones.filter((x) => x.parent === c.id),
            y,
            y + h
          )
          y += h + gap
        }
      }
      const roots = clones.filter((c) => !c.parent)
      const total = roots.reduce((s, c) => s + (c.fractions[ti] ?? 0), 0) * H
      place(roots, mid - total / 2 - (roots.length > 1 ? 4 : 0), mid + total / 2 + (roots.length > 1 ? 4 : 0))
    })
    return m
  }, [times, clones, H, mid])

  // each clone's outline: its spans where present, pinched to a point halfway to a time where it is absent
  const shapes = React.useMemo(
    () =>
      order.map((c) => {
        const sp = spans.get(c.id) ?? []
        const pts: { x: number; lo: number; hi: number }[] = []
        times.forEach((tm, i) => {
          const f = c.fractions[i] ?? 0
          if (f > 0) {
            const prev = i > 0 ? (c.fractions[i - 1] ?? 0) : 0
            if (prev <= 0) {
              const xa = i > 0 ? X(times[i - 1].t) + (X(tm.t) - X(times[i - 1].t)) * 0.45 : PAD.l
              const cy = (sp[i].lo + sp[i].hi) / 2
              pts.push({ x: xa, lo: cy, hi: cy })
            }
            pts.push({ x: X(tm.t), lo: sp[i].lo, hi: sp[i].hi })
            const next = i < times.length - 1 ? (c.fractions[i + 1] ?? 0) : f
            if (next <= 0 && i < times.length - 1) {
              const xb = X(tm.t) + (X(times[i + 1].t) - X(tm.t)) * 0.55
              const cy = (sp[i].lo + sp[i].hi) / 2
              pts.push({ x: xb, lo: cy, hi: cy })
            }
          }
        })
        if (!pts.length) return ""
        // horizontal tangents at every point: S-curves between them
        const curve = (ys: number[], xs: number[]) => {
          let d = ""
          for (let k = 1; k < xs.length; k++) {
            const mx = (xs[k - 1] + xs[k]) / 2
            d += `C${mx},${ys[k - 1]} ${mx},${ys[k]} ${xs[k]},${ys[k]}`
          }
          return d
        }
        const xs = pts.map((p) => p.x)
        const last = pts[pts.length - 1]
        // a clone still present at the end runs to the edge
        const tailX = PAD.l + iw
        const top = [...pts.map((p) => p.lo), ...(last.lo !== last.hi ? [last.lo] : [])]
        const topX = [...xs, ...(last.lo !== last.hi ? [tailX] : [])]
        const bot = [...pts.map((p) => p.hi), ...(last.lo !== last.hi ? [last.hi] : [])].reverse()
        const botX = [...xs, ...(last.lo !== last.hi ? [tailX] : [])].reverse()
        return `M${topX[0]},${top[0]}${curve(top, topX)}L${botX[0]},${bot[0]}${curve(bot, botX)}Z`
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, spans, times, width, height]
  )

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null ? (order[active] ?? null) : null)
  }, [active, order])

  const svgRef = React.useRef<SVGSVGElement>(null)
  const at = (ev: React.PointerEvent) => {
    // the deepest clone whose shape holds the pointer
    const svg = svgRef.current
    if (!svg) return null
    const els = svg.querySelectorAll<SVGPathElement>("path[data-clone]")
    const b = wrap.current!.getBoundingClientRect()
    const pt = new DOMPoint(ev.clientX - b.left, ev.clientY - b.top)
    let hit: number | null = null
    els.forEach((el) => {
      if (el.isPointInFill(pt)) hit = Number(el.dataset.clone)
    })
    return hit
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") j = Math.min(order.length - 1, j + 1)
    else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const nameOf = (c: FishClone) => c.name ?? `Clone ${c.id}`
  const say = (c: FishClone) => times.map((tm, i) => `${tm.label} ${Math.round(c.fractions[i] ?? 0)}%`).join(", ")
  const label = ariaLabel ?? `Fish plot of ${order.length} clones over ${times.length} samples: ${order.map((c) => `${nameOf(c)} (${say(c)})`).join("; ")}`
  const ac = active != null ? order[active] : null

  return (
    <div data-slot="fish-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuetext": ac ? `${nameOf(ac)}: ${say(ac)}` : label,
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
          <svg ref={svgRef} width={width} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {order.map((c, i) => {
              const lit = active === i
              const dim = active != null && !lit
              const col = colorOf(c)
              const root = !c.parent
              const fill = root ? `color-mix(in oklab, ${col} 30%, var(--surface-container-high))` : col
              return (
                <path
                  key={c.id}
                  data-clone={i}
                  d={shapes[i]}
                  fill={dim ? `color-mix(in oklab, ${fill} 30%, var(--surface-container))` : fill}
                  stroke="var(--background)"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                />
              )
            })}
            {times.map((tm) => (
              <g key={tm.label}>
                <line x1={X(tm.t)} x2={X(tm.t)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--foreground)" strokeWidth={1.25} strokeDasharray="2 5" strokeLinecap="round" opacity={0.55} />
                <text x={X(tm.t)} y={height - 12} textAnchor={X(tm.t) > PAD.l + iw - 30 ? "end" : "middle"} className="fill-foreground text-[0.75rem] font-[560]">
                  {tm.label}
                </text>
              </g>
            ))}
            {ac &&
              times.map((tm, i) => {
                const f = ac.fractions[i] ?? 0
                const sp = spans.get(ac.id)?.[i]
                const text = `${Math.round(f * 10) / 10}%`
                const w = text.length * 6.6 + 16
                const cy = sp && f > 0 ? (sp.lo + sp.hi) / 2 : mid
                const x0 = Math.max(0, Math.min(width - w, X(tm.t) - w / 2))
                return (
                  <g key={tm.label}>
                    <rect x={x0} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {order.map((c, i) => (
          <span
            key={c.id}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
            className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", active != null && active !== i && "opacity-45")}
            style={{ background: `color-mix(in oklab, ${colorOf(c)} 14%, transparent)` }}
          >
            <span className="size-2.5 rounded-full" style={{ background: c.parent ? colorOf(c) : `color-mix(in oklab, ${colorOf(c)} 30%, var(--surface-container-high))` }} />
            {nameOf(c)}
            {c.parent && <span className="text-muted-foreground">from {nameOf(clones.find((x) => x.id === c.parent) ?? c)}</span>}
          </span>
        ))}
      </div>
    </div>
  )
}

export { FishPlot, type FishPlotProps }
