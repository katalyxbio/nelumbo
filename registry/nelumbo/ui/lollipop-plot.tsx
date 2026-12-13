"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Lollipop Plot
 *
 * Where a protein is mutated across a cohort, in the chart family's
 * language:
 *
 * - The protein as a thin rounded backbone with its domains as rounded
 *   blocks, named where they have room.
 * - A lollipop per mutated residue, its height the number of samples, its
 *   head in the colour of the most common kind of change there (missense
 *   green, truncating dark, in-frame amber, splice orange, fusion purple)
 *   and a little larger the more samples it holds.
 * - The hotspots named in tonal pills with their count; the count on a
 *   value axis on the right, without a grid.
 * - `mirror` draws a second cohort (germline against somatic, say) hanging
 *   below the protein.
 * - Pointing at a lollipop names its changes; `selectable` walks the
 *   mutated residues with the arrows and `onActiveChange` gets the one in
 *   focus.
 *
 *   <LollipopPlot length={393} domains={[{ start: 102, end: 292, name: "DNA-binding" }]}
 *     mutations={[{ position: 175, label: "R175H", type: "missense", count: 12 }]} />
 *
 * Helpers: `byResidue` (mutations gathered by residue).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type MutationType = "missense" | "truncating" | "inframe" | "splice" | "fusion" | "other"
export type LollipopMutation = { position: number; type: MutationType; label?: string; count?: number }
export type LollipopDomain = { start: number; end: number; name: string; color?: Color }
export type LollipopResidue = { position: number; count: number; type: MutationType; changes: { label: string; type: MutationType; count: number }[] }
export type LollipopFocus = (LollipopResidue & { mirror: boolean }) | null

const TYPE: Record<MutationType, { name: string; color: string }> = {
  missense: { name: "Missense", color: "var(--green)" },
  truncating: { name: "Truncating", color: "var(--foreground)" },
  inframe: { name: "In-frame", color: "var(--amber)" },
  splice: { name: "Splice", color: "var(--orange)" },
  fusion: { name: "Fusion", color: "var(--purple)" },
  other: { name: "Other", color: "var(--outline)" },
}
const DOMAIN_ORDER: Color[] = ["blue", "purple", "cyan", "pink", "amber", "red"]

/** Mutations gathered by residue: the total, the most common type, and each change with its count, most common first. */
export function byResidue(mutations: LollipopMutation[]): LollipopResidue[] {
  const m = new Map<number, Map<string, { label: string; type: MutationType; count: number }>>()
  for (const x of mutations) {
    if (!m.has(x.position)) m.set(x.position, new Map())
    const label = x.label ?? `${x.position}`
    const k = `${label}\u0000${x.type}`
    const e = m.get(x.position)!.get(k)
    if (e) e.count += x.count ?? 1
    else m.get(x.position)!.set(k, { label, type: x.type, count: x.count ?? 1 })
  }
  return [...m.entries()]
    .map(([position, ch]) => {
      const changes = [...ch.values()].sort((a, b) => b.count - a.count)
      const byType = new Map<MutationType, number>()
      for (const c of changes) byType.set(c.type, (byType.get(c.type) ?? 0) + c.count)
      const type = [...byType.entries()].sort((a, b) => b[1] - a[1])[0][0]
      return { position, count: changes.reduce((s, c) => s + c.count, 0), type, changes }
    })
    .sort((a, b) => a.position - b.position)
}

type LollipopPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Residues. */
  length: number
  domains?: LollipopDomain[]
  mutations: LollipopMutation[]
  mirror?: LollipopMutation[]
  /** Names of the two cohorts, written beside each half. */
  names?: [string, string]
  /** How many hotspots are named. Default 5. */
  labels?: number
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: LollipopFocus) => void
}

function niceMax(v: number) {
  const steps = [1, 2, 4, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 300, 400, 500, 1000]
  return steps.find((s) => s >= v) ?? Math.ceil(v / 500) * 500
}

function LollipopPlot({ length, domains = [], mutations, mirror, names, labels = 5, height, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: LollipopPlotProps) {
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

  const top = React.useMemo(() => byResidue(mutations), [mutations])
  const bottom = React.useMemo(() => (mirror ? byResidue(mirror) : []), [mirror])
  const maxTop = niceMax(Math.max(1, ...top.map((r) => r.count)))
  const maxBot = niceMax(Math.max(1, ...bottom.map((r) => r.count)))

  // ---- layout
  const total = height ?? (mirror ? 380 : 260)
  const PAD = { l: 8, r: 42, t: 30, b: 26 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const protH = 22
  const half = mirror ? (total - PAD.t - PAD.b - protH - 20) / 2 : total - PAD.t - PAD.b - protH - 16
  const protY = PAD.t + half + 8 // the protein's top
  const baseUp = protY - 2
  const baseDown = protY + protH + 2
  const x = (pos: number) => PAD.l + ((pos - 0.5) / length) * iw
  const yUp = (c: number) => baseUp - 8 - (c / maxTop) * (half - 22)
  const yDown = (c: number) => baseDown + 8 + (c / maxBot) * (half - 22)
  const rOf = (c: number, max: number) => 3.5 + 3.5 * Math.sqrt(c / max)

  type Item = LollipopResidue & { mirror: boolean }
  const items = React.useMemo<Item[]>(() => [...top.map((r) => ({ ...r, mirror: false })), ...bottom.map((r) => ({ ...r, mirror: true }))], [top, bottom])

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable && items.length ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null && items[active] ? items[active] : null)
  }, [active, items])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const low = !!mirror && my > protY + protH / 2
    let best: number | null = null
    let d = 10
    items.forEach((it, i) => {
      if (it.mirror !== low) return
      const e = Math.abs(x(it.position) - mx)
      if (e < d || (e === d && best != null && it.count > items[best].count)) {
        d = e
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(items.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = items.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  // ---- hotspot pills, strongest first, never overlapping
  const pills = React.useMemo(() => {
    if (!width) return []
    const out: { i: number; x0: number; x1: number; y: number; text: string }[] = []
    const place = (mirrored: boolean) => {
      const order = items
        .map((it, i) => ({ it, i }))
        .filter(({ it }) => it.mirror === mirrored)
        .sort((a, b) => b.it.count - a.it.count)
        .slice(0, mirrored ? Math.max(2, Math.floor(labels / 2)) : labels)
      for (const { it, i } of order) {
        const text = `${it.changes.length > 1 ? (it.changes[0].label.match(/^[A-Z*]?\d+/)?.[0] ?? it.changes[0].label) : it.changes[0].label} ${it.count}`
        const w = text.length * 6.4 + 14
        const cx = x(it.position)
        const head = mirrored ? yDown(it.count) : yUp(it.count)
        const r = rOf(it.count, mirrored ? maxBot : maxTop)
        let y = mirrored ? head + r + 4 : head - r - 22
        const x0 = Math.max(PAD.l, Math.min(PAD.l + iw - w, cx - w / 2))
        for (let k = 0; k < 4; k++) {
          const hit = out.find((q) => q.x0 < x0 + w + 4 && x0 < q.x1 + 4 && Math.abs(q.y - y) < 20)
          if (!hit) break
          y = mirrored ? Math.max(hit.y, y) + 21 : Math.min(hit.y, y) - 21
        }
        if (!mirrored && y < 2) continue
        if (mirrored && y > total - PAD.b - 4) continue
        out.push({ i, x0, x1: x0 + w, y, text })
      }
    }
    place(false)
    if (mirror) place(true)
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, width, total, labels, maxTop, maxBot])

  const ticks = (max: number) => [max, max / 2].map((v) => Math.round(v * 10) / 10)
  const rulerStep = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => (s / length) * iw >= 70) ?? 1000
  const ruler: number[] = [1]
  for (let v = rulerStep; v < length; v += rulerStep) ruler.push(v)
  ruler.push(length)

  const ai = active != null ? items[active] : null
  const say = (it: LollipopResidue) => `${it.changes.slice(0, 3).map((c) => `${c.label} ${c.count}`).join(", ")}${it.changes.length > 3 ? ", …" : ""}`
  const label =
    ariaLabel ??
    `Lollipop plot of ${mutations.reduce((s, m) => s + (m.count ?? 1), 0)} mutations over ${length} residues, at ${top.length} positions; most at ${[...top]
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((r) => `${r.changes[0].label} (${r.count})`)
      .join(", ")}`
  const types = (Object.keys(TYPE) as MutationType[]).filter((t) => items.some((it) => it.changes.some((c) => c.type === t)))

  return (
    <div data-slot="lollipop-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, items.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": ai ? `Residue ${ai.position}: ${ai.count} samples, ${say(ai)}` : label,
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
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {/* the count axes, on the right */}
            {ticks(maxTop).map((t) => (
              <text key={`u${t}`} x={PAD.l + iw + 12} y={yUp(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {t}
              </text>
            ))}
            {mirror &&
              ticks(maxBot).map((t) => (
                <text key={`d${t}`} x={PAD.l + iw + 12} y={yDown(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {t}
                </text>
              ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {names ? `${names[0]}, samples` : "Samples"}
            </text>
            {mirror && names && (
              <text x={PAD.l} y={total - 6} className="fill-muted-foreground text-[0.75rem] font-[520]">
                {names[1]}
              </text>
            )}

            {/* lollipops: stems, then heads, the largest last */}
            {[...items.keys()]
              .sort((a, b) => items[a].count - items[b].count)
              .map((i) => {
                const it = items[i]
                const cx = x(it.position)
                const head = it.mirror ? yDown(it.count) : yUp(it.count)
                const r = rOf(it.count, it.mirror ? maxBot : maxTop)
                const lit = active === i
                const dim = active != null && !lit
                const col = TYPE[it.type].color
                return (
                  <g key={i} opacity={dim ? 0.45 : 1}>
                    <line x1={cx} x2={cx} y1={it.mirror ? baseDown : baseUp} y2={head} stroke="var(--outline)" strokeWidth={lit ? 2 : 1.25} strokeLinecap="round" />
                    <circle cx={cx} cy={head} r={lit ? r + 1.5 : r} fill={col} />
                    {lit && <circle cx={cx} cy={head} r={r + 4.5} fill="none" stroke="var(--foreground)" strokeWidth={1.75} />}
                  </g>
                )
              })}

            {/* the protein */}
            <rect x={PAD.l} y={protY + protH / 2 - 4} width={iw} height={8} rx={4} fill="var(--surface-container-high)" />
            {domains.map((d, k) => {
              const c = `var(--${d.color ?? DOMAIN_ORDER[k % DOMAIN_ORDER.length]})`
              const x0 = x(d.start)
              const w = Math.max(4, x(d.end + 1) - x0)
              const fits = d.name.length * 6.3 + 12 < w
              return (
                <g key={k}>
                  <rect x={x0} y={protY} width={w} height={protH} rx={8} fill={`color-mix(in oklab, ${c} 30%, var(--${d.color ?? DOMAIN_ORDER[k % DOMAIN_ORDER.length]}-container))`} />
                  {fits && (
                    <text x={x0 + w / 2} y={protY + protH / 2} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600]">
                      {d.name}
                    </text>
                  )}
                </g>
              )
            })}
            {!mirror &&
              ruler.map((v) => (
                <text key={v} x={x(v)} y={protY + protH + 16} textAnchor={v === 1 ? "start" : v === length ? "end" : "middle"} className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                  {v}
                </text>
              ))}

            {/* hotspots */}
            {pills.map((p) => {
              const it = items[p.i]
              const col = TYPE[it.type].color
              return (
                <g key={p.i} opacity={active != null && active !== p.i ? 0.5 : 1}>
                  <rect x={p.x0} y={p.y} width={p.x1 - p.x0} height={18} rx={9} fill={`color-mix(in oklab, ${col} 16%, var(--background))`} />
                  <text x={(p.x0 + p.x1) / 2} y={p.y + 9} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {p.text}
                  </text>
                </g>
              )
            })}

            {/* the residue in focus */}
            {ai &&
              (() => {
                const text = `${ai.position}: ${say(ai)}`
                const w = text.length * 6.5 + 18
                const cx = x(ai.position)
                const head = ai.mirror ? yDown(ai.count) : yUp(ai.count)
                const xx = cx + 14 + w <= width ? cx + 14 : Math.max(0, cx - 14 - w)
                return (
                  <g>
                    <rect x={xx} y={head - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={xx + w / 2} y={head} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {types.map((t) => (
          <span key={t} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="size-2.5 rounded-full" style={{ background: TYPE[t].color }} />
            {TYPE[t].name}
          </span>
        ))}
      </div>
    </div>
  )
}

export { LollipopPlot, type LollipopPlotProps }
