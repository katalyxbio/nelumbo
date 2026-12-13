"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Interface Map
 *
 * The contacts between two molecules at a binding interface, residue by
 * residue: a binder's residues down the side, the target's across the top,
 * a rounded cell wherever a pair touches.
 *
 * - Rows come in groups (a chain, a CDR, a helix), each a rounded band with
 *   its name in a pill; columns are the target's residues in order.
 * - A cell is as strong as its value (an atom-contact count or a distance
 *   score; 1 when there is none) in the plot's color.
 * - Pointing at a cell names the pair and lights its row and column, so what
 *   else the binder residue touches and what else touches the target residue
 *   read together; `selectable` walks the cells with the arrows and
 *   `onActiveChange` gets them.
 * - Chips count the contacts, the residues on each side, and the busiest
 *   residue on each.
 *
 *   <InterfaceMap rows={paratope} columns={epitope} pairs={contacts} />
 *
 * Helper: `contactPairs` (pairs from two sets of positions under a cutoff).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
type Vec = [number, number, number]

export type InterfaceResidue = { id: string; label: string; group?: string }
export type InterfacePair = [string, string, number?]
export type InterfaceFocus = { row: InterfaceResidue; column: InterfaceResidue; value: number; rowTotal: number; columnTotal: number } | null

/** Every pair of residues with any two atoms within `cutoff` Å: `a` and `b` map a residue id to its atom positions. */
export function contactPairs(a: Record<string, Vec[]>, b: Record<string, Vec[]>, cutoff = 4.5): InterfacePair[] {
  const out: InterfacePair[] = []
  const c2 = cutoff * cutoff
  for (const [ia, pa] of Object.entries(a))
    for (const [ib, pb] of Object.entries(b)) {
      let n = 0
      for (const p of pa) for (const q of pb) if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < c2) n++
      if (n) out.push([ia, ib, n])
    }
  return out
}

type InterfaceMapProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The binder's residues, in order, with an optional group each. */
  rows: InterfaceResidue[]
  /** The target's residues, in order. */
  columns: InterfaceResidue[]
  /** [row id, column id, value?]. */
  pairs: InterfacePair[]
  color?: Color
  /** Names for the two sides, for the chips. Default "Binder" and "Target". */
  names?: [string, string]
  legend?: boolean
  /** A row's height in px. Default 20. */
  rowHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: InterfaceFocus) => void
}

const LEFT = 92
const TOP = 34
const GAP = 8

function InterfaceMap({
  rows,
  columns,
  pairs,
  color = "blue",
  names = ["Binder", "Target"],
  legend = true,
  rowHeight = 20,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: InterfaceMapProps) {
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

  // groups in order, with a gap between
  const layout = React.useMemo(() => {
    let y = TOP
    let prev: string | undefined
    const ys = rows.map((r, i) => {
      if (i > 0 && r.group !== prev) y += GAP
      prev = r.group
      const at = y
      y += rowHeight
      return at
    })
    const groups: { name: string; y0: number; y1: number }[] = []
    rows.forEach((r, i) => {
      const g = groups[groups.length - 1]
      if (g && g.name === (r.group ?? "")) g.y1 = ys[i] + rowHeight
      else groups.push({ name: r.group ?? "", y0: ys[i], y1: ys[i] + rowHeight })
    })
    return { ys, groups, height: y + 8 }
  }, [rows, rowHeight])
  const iw = Math.max(1, width - LEFT - 6)
  const cw = Math.min(26, iw / Math.max(1, columns.length))
  const ox = LEFT + Math.max(0, (iw - cw * columns.length) / 2)

  const rowIndex = React.useMemo(() => new Map(rows.map((r, i) => [r.id, i])), [rows])
  const colIndex = React.useMemo(() => new Map(columns.map((c, i) => [c.id, i])), [columns])
  const cells = React.useMemo(() => {
    const m = new Map<string, number>()
    for (const [a, b, v] of pairs) if (rowIndex.has(a) && colIndex.has(b)) m.set(`${rowIndex.get(a)},${colIndex.get(b)}`, v ?? 1)
    return m
  }, [pairs, rowIndex, colIndex])
  const rowTotals = React.useMemo(() => rows.map((_, i) => columns.reduce((s, _c, j) => s + (cells.has(`${i},${j}`) ? 1 : 0), 0)), [rows, columns, cells])
  const colTotals = React.useMemo(() => columns.map((_, j) => rows.reduce((s, _r, i) => s + (cells.has(`${i},${j}`) ? 1 : 0), 0)), [rows, columns, cells])
  const vmax = Math.max(1, ...cells.values())
  const list = React.useMemo(() => [...cells.keys()].map((k) => k.split(",").map(Number) as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [cells])

  const hue = `var(--${color})`
  const fillOf = (v: number) => `color-mix(in oklab, ${hue} ${Math.round(38 + 62 * Math.min(1, v / vmax))}%, var(--surface-container))`

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>(list[0] ?? [0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (c: [number, number] | null): InterfaceFocus =>
    !c || !rows[c[0]] || !columns[c[1]]
      ? null
      : { row: rows[c[0]], column: columns[c[1]], value: cells.get(`${c[0]},${c[1]}`) ?? 0, rowTotal: rowTotals[c[0]], columnTotal: colTotals[c[1]] }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], pairs])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const x = ev.clientX - b.left - ox
    const y = ev.clientY - b.top
    const j = Math.floor(x / cw)
    const i = layout.ys.findIndex((yy) => y >= yy && y < yy + rowHeight)
    return i >= 0 && j >= 0 && j < columns.length ? [i, j] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const k = Math.max(
      0,
      list.findIndex(([i, j]) => i === cursor[0] && j === cursor[1]),
    )
    let next = cursor
    if (ev.key === "ArrowRight") next = list[Math.min(list.length - 1, k + 1)]
    else if (ev.key === "ArrowLeft") next = list[Math.max(0, k - 1)]
    else if (ev.key === "ArrowDown") next = list.find(([i, j]) => i > cursor[0] && Math.abs(j - cursor[1]) < columns.length) ?? cursor
    else if (ev.key === "ArrowUp") next = [...list].reverse().find(([i]) => i < cursor[0]) ?? cursor
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    if (!next) return
    setCursor(next)
    setSelected(next)
  }

  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<InterfaceFocus>) => `${fo.row.label}  ${fo.column.label}${fo.value > 1 ? `  ${fo.value} atom pairs` : ""}`
  const busiestRow = rowTotals.reduce((b, v, i) => (v > rowTotals[b] ? i : b), 0)
  const busiestCol = colTotals.reduce((b, v, j) => (v > colTotals[b] ? j : b), 0)
  const label =
    ariaLabel ??
    `Interface map: ${cells.size} contacts between ${rowTotals.filter(Boolean).length} ${names[0].toLowerCase()} residues and ${colTotals.filter(Boolean).length} ${names[1].toLowerCase()} residues`
  const height = layout.height

  return (
    <div data-slot="interface-map" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": Math.max(1, list.length),
              "aria-valuenow": Math.max(1, list.findIndex(([i, j]) => i === cursor[0] && j === cursor[1]) + 1),
              "aria-valuetext": f ? say(f) : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const c = at(ev)
                setSelected(c)
                if (c) setCursor(c)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {/* group bands behind the cells, named at the left */}
            {layout.groups.map((g, k) => (
              <g key={k}>
                <rect x={LEFT - 4} y={g.y0 - 1} width={cw * columns.length + 8} height={g.y1 - g.y0 + 2} rx={Math.min(12, (g.y1 - g.y0) / 2 + 1)} fill="var(--surface-container)" />
                {g.name && (
                  <g>
                    <rect x={0} y={(g.y0 + g.y1) / 2 - 10} width={g.name.length * 6.6 + 16} height={20} rx={10} fill="var(--surface-container-high)" />
                    <text x={(g.name.length * 6.6 + 16) / 2} y={(g.y0 + g.y1) / 2} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620]">
                      {g.name}
                    </text>
                  </g>
                )}
              </g>
            ))}
            {/* the lit row and column */}
            {active && (
              <g>
                <rect x={LEFT - 4} y={layout.ys[active[0]]} width={cw * columns.length + 8} height={rowHeight} rx={6} fill="var(--foreground)" fillOpacity={0.08} />
                <rect x={ox + active[1] * cw} y={TOP - 2} width={cw} height={height - TOP - 4} rx={6} fill="var(--foreground)" fillOpacity={0.08} />
              </g>
            )}
            {columns.map((c, j) => (
              <text
                key={c.id}
                x={ox + (j + 0.5) * cw}
                y={TOP - 8}
                textAnchor="middle"
                transform={`rotate(-90 ${ox + (j + 0.5) * cw} ${TOP - 8})`}
                dy="0.35em"
                className="fill-muted-foreground font-mono text-[0.625rem] font-[600]"
                textLength={undefined}
              >
                {cw >= 11 ? c.label : ""}
              </text>
            ))}
            {rows.map((r, i) => (
              <text key={r.id} x={LEFT - 10} y={layout.ys[i] + rowHeight / 2} dy="0.35em" textAnchor="end" className="fill-muted-foreground font-mono text-[0.625rem] font-[600]">
                {r.label}
              </text>
            ))}
            {[...cells].map(([k, v]) => {
              const [i, j] = k.split(",").map(Number)
              return (
                <rect
                  key={k}
                  x={ox + j * cw + 1}
                  y={layout.ys[i] + 1.5}
                  width={Math.max(2, cw - 2)}
                  height={rowHeight - 3}
                  rx={Math.min(6, (rowHeight - 3) / 2, (cw - 2) / 2)}
                  fill={fillOf(v)}
                />
              )
            })}
            {active &&
              (() => {
                const [i, j] = active
                const fo = focusOf(active)!
                const text = say(fo)
                const w = text.length * 6.5 + 18
                const cx = ox + (j + 0.5) * cw
                const cy = layout.ys[i] + rowHeight / 2
                let lx = cx + 14
                if (lx + w > width - 2) lx = cx - 14 - w
                return (
                  <g>
                    {cells.has(`${i},${j}`) && (
                      <rect
                        x={ox + j * cw - 0.5}
                        y={layout.ys[i] + 0.5}
                        width={cw + 1}
                        height={rowHeight - 1}
                        rx={Math.min(7, rowHeight / 2)}
                        fill="none"
                        stroke="var(--foreground)"
                        strokeWidth={2}
                      />
                    )}
                    <rect x={lx} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Interface">
          {(
            [
              ["Contacts", String(cells.size)],
              [names[0], `${rowTotals.filter(Boolean).length} residues`],
              [names[1], `${colTotals.filter(Boolean).length} residues`],
              [`Busiest ${names[0].toLowerCase()}`, rows[busiestRow] ? `${rows[busiestRow].label}, ${rowTotals[busiestRow]}` : "–"],
              [`Busiest ${names[1].toLowerCase()}`, columns[busiestCol] ? `${columns[busiestCol].label}, ${colTotals[busiestCol]}` : "–"],
            ] as const
          ).map(([name, v]) => (
            <span key={name} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              {name}
              <span className="tabular-nums text-muted-foreground">{v}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { InterfaceMap, type InterfaceMapProps }
