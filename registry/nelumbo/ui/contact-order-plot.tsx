"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Contact Order Plot
 *
 * How far apart in the sequence the residues that touch each other are, for
 * a few proteins at once, and the relative contact order that summarizes it
 * (the mean separation of the contacts over the chain length: low for a
 * chain that folds from local helices, high for one that must bring distant
 * strands together).
 *
 * - A row per protein: its contacts counted in bins of separation over
 *   length as rounded bars, each row scaled to its tallest bin, and a pill
 *   marker where the relative contact order falls on the same axis.
 * - Rows run from the lowest contact order to the highest (`sort`).
 * - Pointing at a bar names its range and counts its contacts; pointing at a
 *   row lights the protein. `selectable` makes the plot one keyboard stop:
 *   Up and Down walk the proteins, Left and Right the bins, and
 *   `onActiveChange` gets the bar.
 *
 *   <ContactOrderPlot proteins={[{ name: "Ubiquitin", length: 76, bins }, …]} />
 *
 * Helper: `contactOrder` (from a list of contact separations).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ContactProtein = {
  name: string
  id?: string
  length: number
  /** Contacts per bin of separation / length, from 0 to 1. */
  bins: number[]
  /** Relative contact order. Default: from the bins, at their middles. */
  rco?: number
}
export type ContactFocus = { name: string; length: number; rco: number; bin: number | null; from: number; to: number; count: number; share: number; contacts: number } | null

/** Relative contact order of contacts at the given sequence separations in a chain of `length` residues. */
export function contactOrder(separations: number[], length: number) {
  return separations.length ? separations.reduce((s, v) => s + v, 0) / separations.length / length : 0
}

type ContactOrderPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  proteins: ContactProtein[]
  /** Order of rows. Default "rco" (lowest first); "none" keeps the given order. */
  sort?: "rco" | "none"
  color?: Color
  /** Row height in px. Default 64. */
  rowHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: ContactFocus) => void
}

const PAD = { r: 8, t: 26, b: 34 }

function ContactOrderPlot({
  proteins,
  sort = "rco",
  color = "blue",
  rowHeight = 64,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ContactOrderPlotProps) {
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

  const rows = React.useMemo(() => {
    const r = proteins.map((p) => {
      const total = p.bins.reduce((s, v) => s + v, 0)
      const k = p.bins.length
      const rco = p.rco ?? p.bins.reduce((s, v, i) => s + v * ((i + 0.5) / k), 0) / (total || 1)
      return { ...p, total, rco, max: Math.max(...p.bins, 1) }
    })
    return sort === "rco" ? r.sort((a, b) => a.rco - b.rco) : r
  }, [proteins, sort])
  const hue = `var(--${color})`

  const labelW = Math.max(90, Math.max(...rows.map((r) => r.name.length)) * 6.8 + 16)
  const rightW = 76
  const iw = Math.max(1, width - labelW - rightW - PAD.r)
  const height = PAD.t + rows.length * rowHeight + PAD.b
  const nb = rows[0]?.bins.length ?? 20
  const sx = (v: number) => labelW + v * iw
  const barH = rowHeight - 20
  const rowY = (i: number) => PAD.t + i * rowHeight

  type Id = [number, number | null]
  const [hover, setHover] = React.useState<Id | null>(null)
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (a: Id | null): ContactFocus => {
    if (!a || !rows[a[0]]) return null
    const r = rows[a[0]]
    const b = a[1]
    return {
      name: r.name,
      length: r.length,
      rco: r.rco,
      bin: b,
      from: b == null ? 0 : b / nb,
      to: b == null ? 1 : (b + 1) / nb,
      count: b == null ? r.total : r.bins[b],
      share: b == null ? 1 : r.bins[b] / (r.total || 1),
      contacts: r.total,
    }
  }
  const key = active ? `${active[0]}.${active[1]}` : ""
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const at = (ev: React.PointerEvent): Id | null => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    const i = Math.floor((my - PAD.t) / rowHeight)
    if (i < 0 || i >= rows.length) return null
    const bin = Math.floor(((mx - labelW) / iw) * nb)
    return [i, bin >= 0 && bin < nb ? bin : null]
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, b] = cursor
    if (ev.key === "ArrowRight") b = Math.min(nb - 1, b + 1)
    else if (ev.key === "ArrowLeft") b = Math.max(0, b - 1)
    else if (ev.key === "ArrowDown") i = Math.min(rows.length - 1, i + 1)
    else if (ev.key === "ArrowUp") i = Math.max(0, i - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([i, b])
    setSelected([i, b])
  }

  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `Contact order of ${rows.length} proteins, from ${rows[0]?.rco.toFixed(2)} to ${rows[rows.length - 1]?.rco.toFixed(2)}`
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const barW = iw / nb

  return (
    <div data-slot="contact-order-plot" className={cn("w-full", className)} {...props}>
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
              "aria-label": aria,
              "aria-valuemin": 1,
              "aria-valuemax": rows.length * nb,
              "aria-valuenow": cursor[0] * nb + cursor[1] + 1,
              "aria-valuetext": f ? `${f.name}, separation ${pct(f.from)} to ${pct(f.to)} of the chain: ${f.count} contacts` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a) setCursor([a[0], a[1] ?? cursor[1]])
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={labelW} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Contacts by separation over length
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <text
                key={t}
                x={sx(t)}
                y={height - 10}
                textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"}
                className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums"
              >
                {pct(t)}
              </text>
            ))}
            {rows.map((r, i) => {
              const y = rowY(i)
              const base = y + rowHeight - 8
              const on = active == null || active[0] === i
              return (
                <g key={r.name} opacity={on ? 1 : 0.4}>
                  <text x={labelW - 12} y={y + rowHeight / 2 - 6} textAnchor="end" className={cn("fill-foreground text-[0.75rem] font-[620]", active?.[0] === i && "font-[700]")}>
                    {r.name}
                  </text>
                  <text x={labelW - 12} y={y + rowHeight / 2 + 9} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    {r.id ? `${r.id}, ` : ""}
                    {r.length} residues
                  </text>
                  <line x1={labelW} x2={labelW + iw} y1={base + 3} y2={base + 3} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />
                  {r.bins.map((v, b) => {
                    const h = Math.max(v > 0 ? 4 : 0, (v / r.max) * barH)
                    const lit = active != null && active[0] === i && active[1] === b
                    return h ? (
                      <rect
                        key={b}
                        x={labelW + b * barW + 1.5}
                        y={base - h}
                        width={Math.max(2, barW - 3)}
                        height={h}
                        rx={Math.min(5, (barW - 3) / 2)}
                        fill={lit ? "var(--foreground)" : hue}
                        opacity={lit || active?.[0] !== i || active?.[1] == null ? 1 : 0.5}
                      />
                    ) : null
                  })}
                  {/* relative contact order, on the same axis */}
                  <rect x={sx(r.rco) - 1.75} y={y + 2} width={3.5} height={rowHeight - 6} rx={1.75} fill="var(--inverse-surface)" opacity={0.9} />
                  <text x={width - 6} y={y + rowHeight / 2 - 6} textAnchor="end" className="fill-foreground text-[0.8125rem] font-[640] tabular-nums">
                    {r.rco.toFixed(2)}
                  </text>
                  <text x={width - 6} y={y + rowHeight / 2 + 9} textAnchor="end" className="fill-muted-foreground text-[0.6875rem]">
                    contact order
                  </text>
                </g>
              )
            })}
            {active &&
              (() => {
                const fo = focusOf(active)
                if (!fo) return null
                const r = rows[active[0]]
                const x = active[1] == null ? sx(r.rco) : sx((active[1] + 0.5) / nb)
                const y = rowY(active[0])
                const text =
                  active[1] == null
                    ? `${fo.name}  ${fo.contacts} contacts  contact order ${fo.rco.toFixed(2)}`
                    : `${pct(fo.from)} to ${pct(fo.to)}  ${fo.count} contacts (${pct(fo.share)})`
                const w = text.length * 6.4 + 20
                const lx = Math.max(labelW, Math.min(width - w - 2, x - w / 2))
                return (
                  <g>
                    <rect x={lx} y={y - 8} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y + 3} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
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

export { ContactOrderPlot, type ContactOrderPlotProps }
