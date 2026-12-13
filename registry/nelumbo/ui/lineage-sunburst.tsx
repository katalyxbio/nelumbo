"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Lineage Sunburst
 *
 * A taxonomy as rings: the root in the middle, each rank one ring out, an
 * arc per lineage as wide as its share, drawn as rounded pills.
 *
 * - Each group below the first level (phyla, for a taxonomy from the
 *   kingdom down) has a hue, the largest first, and its descendants run lighter the further
 *   out they are; arcs too small to see are left out (`minArc`, px).
 * - Pointing at an arc lights its path from the root and pales the rest; the
 *   centre names it and gives its share of the whole. `selectable` walks the
 *   tree with the arrows (left and right between siblings, up to the parent,
 *   down to the largest child) and `onActiveChange` gets it.
 * - Chips under the plot list the first groups; pointing at one lights it.
 *
 *   <LineageSunburst data={{ name: "All", value: 1, children: [...] }} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type LineageNode = { name: string; value: number; children?: LineageNode[] }
export type LineageFocus = { path: string[]; name: string; value: number; share: number; depth: number } | null

const HUES: Color[] = ["amber", "pink", "purple", "orange", "cyan", "blue", "green", "red"]

type Arc = { node: LineageNode; depth: number; a0: number; a1: number; path: string[]; parent: number; kids: number[]; hue: number; sib: number }

type LineageSunburstProps = Omit<React.ComponentProps<"div">, "children"> & {
  data: LineageNode
  /** Size in px of the square plot. Default 440; it shrinks to fit. */
  size?: number
  /** Arcs narrower than this many px (at their ring's middle) are left out. Default 3. */
  minArc?: number
  /** Hue by the name of a group at the second level. */
  colors?: Record<string, Color>
  /** How many groups the chips list. Default 8; 0 hides them. */
  chips?: number
  /** The name given to the share in the centre. Default "of all". */
  unit?: string
  selectable?: boolean
  onActiveChange?: (focus: LineageFocus) => void
}

function LineageSunburst({
  data,
  size = 440,
  minArc = 3,
  colors,
  chips = 8,
  unit = "of all",
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: LineageSunburstProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(size)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  const S = Math.max(180, Math.min(size, width || size))
  const R = S / 2 - 4
  const total = data.value

  const { arcs, depth } = React.useMemo(() => {
    const out: Arc[] = []
    let maxDepth = 0
    let nextHue = 0
    const walk = (node: LineageNode, d: number, a0: number, a1: number, path: string[], parent: number, hue: number, sib: number) => {
      const i = out.length
      out.push({ node, depth: d, a0, a1, path, parent, kids: [], hue, sib })
      if (parent >= 0) out[parent].kids.push(i)
      maxDepth = Math.max(maxDepth, d)
      let a = a0
      const kids = [...(node.children ?? [])].sort((p, q) => q.value - p.value)
      kids.forEach((k, j) => {
        const span = ((a1 - a0) * k.value) / (node.value || 1)
        const h = d === 1 ? (colors?.[k.name] ? HUES.indexOf(colors[k.name] as Color) : -1) : hue
        walk(k, d + 1, a, a + span, [...path, k.name], i, d === 1 && h < 0 ? nextHue++ % HUES.length : h, j)
        a += span
      })
    }
    // the root spans the circle; its children share it by their own values against the root's
    walk(data, 0, 0, Math.PI * 2, [data.name], -1, 0, 0)
    return { arcs: out, depth: maxDepth }
  }, [data, colors])

  const R0 = R * 0.3
  const ring = (R - R0) / Math.max(1, depth)
  const gap = 3
  const thick = ring - gap

  const [hover, setHover] = React.useState<number | null>(null)
  const [hoverChip, setHoverChip] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const top = React.useMemo(() => [...arcs.filter((a) => a.depth === 2)].slice(0, chips), [arcs, chips])
  const active = hover ?? (hoverChip != null ? top[hoverChip] && arcs.indexOf(top[hoverChip]) : null) ?? (focused && selectable ? cursor : selected)
  const lit = React.useMemo(() => {
    const s = new Set<number>()
    for (let i = active ?? -1; i >= 0; i = arcs[i].parent) s.add(i)
    return s
  }, [active, arcs])
  const focusOf = (i: number | null): LineageFocus => {
    if (i == null || !arcs[i]) return null
    const a = arcs[i]
    return { path: a.path, name: a.node.name, value: a.node.value, share: a.node.value / total, depth: a.depth }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const dx = ev.clientX - b.left - b.width / 2
    const dy = ev.clientY - b.top - S / 2
    const r = Math.hypot(dx, dy)
    if (r > R + 2) return null
    if (r < R0 - gap) return 0
    const d = Math.min(depth, Math.floor((r - R0) / ring) + 1)
    let a = Math.atan2(dx, -dy)
    if (a < 0) a += Math.PI * 2
    const hit = arcs.findIndex((q) => q.depth === d && a >= q.a0 && a < q.a1)
    return hit < 0 ? null : hit
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const a = arcs[cursor]
    let next = cursor
    const sibs = a.parent >= 0 ? arcs[a.parent].kids : [0]
    const k = sibs.indexOf(cursor)
    if (ev.key === "ArrowRight") next = sibs[(k + 1) % sibs.length]
    else if (ev.key === "ArrowLeft") next = sibs[(k - 1 + sibs.length) % sibs.length]
    else if (ev.key === "ArrowUp") next = a.parent >= 0 ? a.parent : cursor
    else if (ev.key === "ArrowDown") next = a.kids[0] ?? cursor
    else if (ev.key === "Home") next = 0
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  // a rounded pill along a ring: a thick stroke with round caps, its ends pulled in by the cap
  const pill = (a: Arc) => {
    const rm = R0 + (a.depth - 0.5) * ring
    const cap = thick / 2 / rm
    const lo = a.a0 + gap / 2 / rm + cap
    const hi = a.a1 - gap / 2 / rm - cap
    if ((a.a1 - a.a0) * rm < minArc) return null
    const pt = (t: number) => `${(S / 2 + rm * Math.sin(t)).toFixed(2)} ${(S / 2 - rm * Math.cos(t)).toFixed(2)}`
    if (hi <= lo) return { d: `M${pt((a.a0 + a.a1) / 2)}h0.01`, w: Math.min(thick, (a.a1 - a.a0) * rm - gap) }
    const large = hi - lo > Math.PI ? 1 : 0
    return { d: `M${pt(lo)}A${rm} ${rm} 0 ${large} 1 ${pt(hi)}`, w: thick }
  }
  const tint = (a: Arc, on: boolean) => {
    if (a.depth === 1) return `color-mix(in oklab, var(--foreground) ${on ? 30 : 8}%, var(--background))`
    const c = `var(--${HUES[a.hue]})`
    const mix = on ? Math.max(38, 100 - (a.depth - 2) * 17) : 12
    return `color-mix(in oklab, ${c} ${mix}%, var(--background))`
  }

  const f = focusOf(selected ?? (focused ? cursor : null))
  const shown = focusOf(active) ?? { path: [data.name], name: data.name, value: total, share: 1, depth: 0 }
  const pct = (v: number) => (v >= 0.1 ? `${(v * 100).toFixed(v > 0.995 && v < 1 ? 1 : 0)}%` : v >= 0.001 ? `${(v * 100).toFixed(1)}%` : "< 0.1%")
  const aria = ariaLabel ?? `Taxonomy of ${data.name}, ${depth} ranks`
  const words = shown.name.length > 18 ? shown.name.split(/(?<=[a-z])(?=[A-Z])| /) : [shown.name]
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : words

  return (
    <div data-slot="lineage-sunburst" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative mx-auto w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height: S, maxWidth: size }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": arcs.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${f.path.slice(1).join(", ")}, ${pct(f.share)}` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        <svg width="100%" height={S} viewBox={`0 0 ${S} ${S}`} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
          {arcs.map((a, i) => {
            if (a.depth === 0) return null
            const p = pill(a)
            if (!p) return null
            const on = active == null || lit.has(i) || (active != null && isUnder(arcs, i, active))
            return <path key={i} d={p.d} fill="none" stroke={tint(a, on)} strokeWidth={p.w} strokeLinecap="round" />
          })}
          <g textAnchor="middle">
            {lines.map((l, k) => (
              <text key={k} x={S / 2} y={S / 2 - 6 + (k - (lines.length - 1) / 2) * 15} className="fill-foreground text-[0.8125rem] font-[640]">
                {l}
              </text>
            ))}
            <text x={S / 2} y={S / 2 + 12 + (lines.length - 1) * 8} className="fill-muted-foreground text-[0.75rem] tabular-nums">
              {pct(shown.share)} {unit}
            </text>
          </g>
        </svg>
      </div>
      {chips > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5" role="list" aria-label="Groups">
          {top.map((a, k) => (
            <span
              key={a.node.name}
              role="listitem"
              onPointerEnter={() => setHoverChip(k)}
              onPointerLeave={() => setHoverChip(null)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-colors",
                hoverChip === k ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: `var(--${HUES[a.hue]})` }} />
              {a.node.name}
              <span className="tabular-nums text-muted-foreground">{pct(a.node.value / total)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Whether arc i lies beneath arc j in the tree. */
function isUnder(arcs: Arc[], i: number, j: number) {
  for (let p = arcs[i].parent; p >= 0; p = arcs[p].parent) if (p === j) return true
  return false
}

export { LineageSunburst, type LineageSunburstProps }
