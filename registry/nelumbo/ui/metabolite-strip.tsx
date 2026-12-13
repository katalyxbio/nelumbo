"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Metabolite Strip
 *
 * Metabolites compared between groups, a small panel each: every sample a
 * dot, swarmed so none hide another, with each group's median as a pill
 * across its swarm. What a metabolomics study shows once a test has picked
 * its metabolites, so the reader can see the overlap a p value hides.
 *
 * - Each panel has its own scale, from 0 to its `clip` quantile (0.98 by
 *   default) of all values; samples above it sit on the top edge, drawn
 *   hollow, so one extreme sample does not flatten the rest.
 * - Groups in their hues (`colors`), in the order of the first metabolite.
 *   The panel's value axis is on its right, without grid.
 * - Pointing at a panel, or the arrows once `selectable` makes the grid a
 *   keyboard stop, focus a metabolite: its panel is tinted, an inverse pill
 *   gives the fold change of the medians, `onActiveChange` gets the medians.
 *
 *   <MetaboliteStrip metabolites={[{ name: "Citrate", p: 0.002, groups: { Control: [...], Case: [...] } }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type Metabolite = { name: string; p?: number; groups: Record<string, number[]> }
export type MetaboliteFocus = { name: string; p?: number; medians: Record<string, number>; fold: number } | null

type MetaboliteStripProps = Omit<React.ComponentProps<"div">, "children"> & {
  metabolites: Metabolite[]
  colors?: Color[]
  clip?: number
  panelHeight?: number
  minPanelWidth?: number
  selectable?: boolean
  onActiveChange?: (focus: MetaboliteFocus) => void
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const quantile = (v: number[], q: number) => {
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))]
}
function nice(max: number) {
  const e = 10 ** Math.floor(Math.log10(max || 1))
  const f = max / e
  const step = (f <= 1.5 ? 0.5 : f <= 3 ? 1 : f <= 6 ? 2 : 5) * e
  const ticks: number[] = []
  for (let t = 0; t <= max * 1.0001; t += step) ticks.push(t)
  return { ticks, top: Math.max(max, ticks[ticks.length - 1]) }
}
const fmt = (v: number) => (v === 0 ? "0" : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(1) : v.toPrecision(2).replace(/^0\./, ".").replace(/^-0\./, "-."))

/** Places dots of radius r along y, pushing each out from the centre line until it clears those placed before. */
function swarm(ys: number[], r: number, half: number) {
  const order = ys.map((y, i) => [y, i] as [number, number]).sort((a, b) => a[0] - b[0])
  const placed: [number, number][] = []
  const xs = new Array(ys.length).fill(0)
  for (const [y, i] of order) {
    let best = 0
    for (let k = 0; k < 200; k++) {
      const x = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (r * 0.9)
      if (Math.abs(x) > half) {
        // no free place: spread the rest evenly (golden-ratio steps) across the column
        best = (((i * 0.618034) % 1) * 2 - 1) * half
        break
      }
      if (placed.every(([px, py]) => (px - x) ** 2 + (py - y) ** 2 >= (2 * r) ** 2 * 0.92)) {
        best = x
        break
      }
    }
    xs[i] = best
    placed.push([best, y])
  }
  return xs
}

function Panel({
  m,
  names,
  colors,
  clip,
  height,
  width,
  active,
}: {
  m: Metabolite
  names: string[]
  colors: Color[]
  clip: number
  height: number
  width: number
  active: boolean
}) {
  const all = names.flatMap((g) => m.groups[g] ?? [])
  const { ticks, top } = nice(quantile(all, clip) * 1.05)
  const pad = { t: 10, b: 26, l: 8, r: 36 }
  const ih = height - pad.t - pad.b
  const sy = (v: number) => pad.t + ih - (Math.min(v, top) / top) * ih
  const col = (width - pad.l - pad.r) / names.length
  const most = Math.max(...names.map((g) => (m.groups[g] ?? []).length))
  const r = Math.max(2, Math.min(3.6, col / 22, (col * ih) / (most * 60)))
  return (
    <svg width={width} height={height} aria-hidden className="block overflow-visible">
      <line x1={pad.l} x2={width - pad.r + 4} y1={sy(0) + r + 3} y2={sy(0) + r + 3} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
      {ticks.map((t) => (
        <text key={t} x={width - pad.r + 10} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
          {fmt(t)}
        </text>
      ))}
      {names.map((g, gi) => {
        const v = m.groups[g] ?? []
        const cx = pad.l + col * (gi + 0.5)
        const xs = swarm(
          v.map((y) => sy(y)),
          r,
          col / 2 - r - 4,
        )
        const hue = `var(--${colors[gi % colors.length]})`
        const med = median(v)
        const w = Math.min(col - 12, 64)
        return (
          <g key={g}>
            {v.map((y, i) => {
              const over = y > top
              return <circle key={i} cx={cx + xs[i]} cy={sy(y)} r={r} fill={over ? "none" : hue} stroke={over ? hue : "none"} strokeWidth={1.5} opacity={active ? 0.9 : 0.75} />
            })}
            <rect x={cx - w / 2} y={sy(med) - 3} width={w} height={6} rx={3} fill="var(--foreground)" stroke="var(--background)" strokeWidth={1.5} />
            <text x={cx} y={height - 6} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {g}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function MetaboliteStrip({
  metabolites,
  colors = ["blue", "orange", "green", "purple"],
  clip = 0.98,
  panelHeight = 220,
  minPanelWidth = 190,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: MetaboliteStripProps) {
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
  const names = React.useMemo(() => Object.keys(metabolites[0]?.groups ?? {}), [metabolites])
  const gap = 12
  const cols = Math.max(1, Math.min(metabolites.length, Math.floor((width + gap) / (minPanelWidth + gap))))
  const pw = Math.floor((width - gap * (cols - 1)) / cols) - 16

  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = React.useCallback(
    (i: number | null): MetaboliteFocus => {
      if (i == null) return null
      const m = metabolites[i]
      const medians = Object.fromEntries(names.map((g) => [g, median(m.groups[g] ?? [])]))
      const a = medians[names[0]]
      const b = medians[names[1] ?? names[0]]
      return { name: m.name, p: m.p, medians, fold: a ? b / a : NaN }
    },
    [metabolites, names],
  )
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
  }, [active, focusOf])

  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    const n = metabolites.length
    if (ev.key === "ArrowRight") next = Math.min(n - 1, cursor + 1)
    else if (ev.key === "ArrowLeft") next = Math.max(0, cursor - 1)
    else if (ev.key === "ArrowDown") next = Math.min(n - 1, cursor + cols)
    else if (ev.key === "ArrowUp") next = Math.max(0, cursor - cols)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = n - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }
  const aria = ariaLabel ?? `${metabolites.length} metabolites compared between ${names.join(" and ")}`

  return (
    <div data-slot="metabolite-strip" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("grid w-full outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap }}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "listbox",
              tabIndex: 0,
              "aria-label": aria,
              "aria-activedescendant": active != null ? `metabolite-${active}` : undefined,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 &&
          metabolites.map((m, i) => {
            const isActive = active === i
            const f = isActive ? focusOf(i) : null
            return (
              <div
                key={m.name}
                id={`metabolite-${i}`}
                role={selectable ? "option" : undefined}
                aria-selected={selectable ? isActive : undefined}
                className={cn("relative rounded-2xl p-2 pt-2.5", isActive ? "bg-surface-container" : "bg-transparent")}
                onPointerEnter={() => setHover(i)}
                onPointerDown={() => {
                  setSelected(i)
                  setCursor(i)
                }}
              >
                <div className="mb-1 flex items-baseline justify-between gap-2 px-1">
                  <span className="truncate text-[0.8125rem] font-[600] text-foreground">{m.name}</span>
                  {m.p != null && (
                    <span className="shrink-0 text-[0.6875rem] font-[560] tabular-nums text-muted-foreground">p {m.p < 0.001 ? m.p.toExponential(1) : m.p.toPrecision(2)}</span>
                  )}
                </div>
                <Panel m={m} names={names} colors={colors} clip={clip} height={panelHeight} width={pw} active={isActive} />
                {f && Number.isFinite(f.fold) && (
                  <span className="pointer-events-none absolute left-1/2 top-9 -translate-x-1/2 whitespace-nowrap rounded-full bg-inverse-surface px-2.5 py-1 text-[0.75rem] font-[620] tabular-nums text-inverse-foreground">
                    {names[1]} {f.fold.toFixed(2)}× {names[0]}
                  </span>
                )}
              </div>
            )
          })}
      </div>
      <div className="flex flex-wrap gap-1.5" role="list" aria-label="Groups">
        {names.map((g, gi) => (
          <span key={g} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="size-2.5 rounded-full" style={{ background: `var(--${colors[gi % colors.length]})` }} />
            {g}
            <span className="tabular-nums text-muted-foreground">{metabolites[0]?.groups[g]?.length ?? 0} samples</span>
          </span>
        ))}
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
          <span className="h-1.5 w-4 rounded-full bg-foreground" />
          median
        </span>
      </div>
    </div>
  )
}

export { MetaboliteStrip, type MetaboliteStripProps }
