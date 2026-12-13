"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Structure Strip
 *
 * A protein's sequence with its secondary structure drawn beneath it, wrapped
 * into lines the way a sequence viewer sets it:
 *
 * - One letter per residue, numbered every ten above, and under the letters
 *   a band: helices as rounded pills, strands as pills with an arrowhead
 *   pointing along the chain, loops as a thin line.
 * - Pointing at a residue names it (`K14`) and its element; the whole
 *   element lights and the others fall pale. `selectable` makes the strip
 *   one keyboard stop where Left and Right walk the residues and Up and
 *   Down the elements; `onActiveChange` gets the residue.
 * - Chips count the residues in each kind of element.
 *
 *   <StructureStrip sequence="MRIILLGAPGAG…" secondary={[["E", 0, 5], ["H", 11, 22]]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type StructureElement = ["H" | "E", number, number]
export type StrandFocus = { index: number; number: number; letter: string; kind: "helix" | "strand" | "loop"; element: [number, number] } | null

type StructureStripProps = Omit<React.ComponentProps<"div">, "children"> & {
  sequence: string
  /** Helices (`"H"`) and strands (`"E"`) as [kind, first index, last index], indices counting from 0. Everything else is loop. */
  secondary: StructureElement[]
  /** Residue number of the first residue. Default 1. */
  firstNumber?: number
  /** Residue numbers when they are not consecutive. */
  numbers?: number[]
  colors?: { helix?: Color; strand?: Color }
  /** Residues per line. Default: as many as fit. */
  perLine?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: StrandFocus) => void
}

const CELL = 12
const LEFT = 40
const LINE = 74

function StructureStrip({
  sequence,
  secondary,
  firstNumber = 1,
  numbers,
  colors,
  perLine,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: StructureStripProps) {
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

  const n = sequence.length
  const helix = `var(--${colors?.helix ?? "red"})`
  const strand = `var(--${colors?.strand ?? "blue"})`
  // each residue's element: index into `elements`, or -1 for loop
  const elements = React.useMemo(() => [...secondary].sort((a, b) => a[1] - b[1]), [secondary])
  const of = React.useMemo(() => {
    const m = new Array<number>(n).fill(-1)
    elements.forEach(([, a, b], k) => {
      for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) m[i] = k
    })
    return m
  }, [elements, n])
  const per = perLine ?? Math.max(10, Math.floor((width - LEFT - 8) / CELL / 10) * 10)
  const lines = Math.ceil(n / per)
  const height = lines * LINE + 6
  const numOf = (i: number) => numbers?.[i] ?? firstNumber + i
  const counts = { helix: 0, strand: 0, loop: 0 }
  of.forEach((k) => (k < 0 ? counts.loop++ : elements[k][0] === "H" ? counts.helix++ : counts.strand++))

  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const elOf = (i: number | null) => (i == null ? -2 : of[i])
  const focusOf = (i: number | null): StrandFocus => {
    if (i == null || i < 0 || i >= n) return null
    const k = of[i]
    return {
      index: i,
      number: numOf(i),
      letter: sequence[i],
      kind: k < 0 ? "loop" : elements[k][0] === "H" ? "helix" : "strand",
      element: k < 0 ? [i, i] : [elements[k][1], elements[k][2]],
    }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const pos = (i: number) => ({ line: Math.floor(i / per), col: i % per })
  const x = (col: number) => LEFT + col * CELL
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const col = Math.floor((ev.clientX - b.left - LEFT) / CELL)
    const line = Math.floor((ev.clientY - b.top) / LINE)
    const i = line * per + col
    return col < 0 || col >= per || line < 0 || line >= lines || i >= n ? null : i
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight") next = Math.min(n - 1, cursor + 1)
    else if (ev.key === "ArrowLeft") next = Math.max(0, cursor - 1)
    else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      // the next or previous element's first residue
      const dir = ev.key === "ArrowDown" ? 1 : -1
      const k = of[cursor]
      const here = k < 0 ? elements.findIndex((e) => e[1] > cursor) - (dir > 0 ? 0 : 1) : k
      const j = k < 0 ? (dir > 0 ? (elements.findIndex((e) => e[1] > cursor) < 0 ? elements.length - 1 : elements.findIndex((e) => e[1] > cursor)) : here) : k + dir
      const t = elements[Math.max(0, Math.min(elements.length - 1, j))]
      if (t) next = t[1]
    } else if (ev.key === "Home") next = 0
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

  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria = ariaLabel ?? `${n} residues: ${counts.helix} in helices, ${counts.strand} in strands`
  const colorOf = (k: number) => (k < 0 ? "var(--muted-foreground)" : elements[k][0] === "H" ? helix : strand)

  // the pieces of one element on each line it crosses
  const pieces: { k: number; line: number; a: number; b: number; head: boolean; tail: boolean }[] = []
  elements.forEach(([, a, b], k) => {
    const lo = Math.max(0, a)
    const hi = Math.min(n - 1, b)
    for (let l = pos(lo).line; l <= pos(hi).line; l++) {
      const s = Math.max(lo, l * per)
      const e = Math.min(hi, (l + 1) * per - 1)
      pieces.push({ k, line: l, a: pos(s).col, b: pos(e).col, tail: s === lo, head: e === hi })
    }
  })

  return (
    <div data-slot="structure-strip" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": n,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": f ? `${f.letter}${f.number}, ${f.kind}` : aria,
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
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {Array.from({ length: lines }, (_, l) => {
              const y0 = l * LINE
              const last = Math.min(n - 1, (l + 1) * per - 1)
              return (
                <g key={l}>
                  <text x={LEFT - 12} y={y0 + 36} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    {numOf(l * per)}
                  </text>
                  {/* loop line under the whole line of residues */}
                  <line
                    x1={x(0) + CELL / 2}
                    x2={x(last - l * per) + CELL / 2}
                    y1={y0 + 54}
                    y2={y0 + 54}
                    stroke="var(--outline)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    opacity={active == null || elOf(active) < 0 ? 1 : 0.45}
                  />
                </g>
              )
            })}
            {pieces.map((p, idx) => {
              const y0 = p.line * LINE
              const on = active == null || elOf(active) === p.k
              const c = colorOf(p.k)
              const x0 = x(p.a) + 1
              const x1 = x(p.b) + CELL - 1
              const isH = elements[p.k][0] === "H"
              const h = isH ? 16 : 18
              const cy = y0 + 54
              const fill = on ? c : `color-mix(in oklab, ${c} 22%, var(--background))`
              if (isH) return <rect key={idx} x={x0} y={cy - h / 2} width={x1 - x0} height={h} rx={h / 2} fill={fill} />
              // a strand: a rounded body, then an arrowhead where the strand ends
              const head = p.head ? 9 : 0
              return (
                <g key={idx} fill={fill}>
                  <rect x={x0} y={cy - 6} width={Math.max(2, x1 - x0 - head + 4)} height={12} rx={6} />
                  {p.head && <path d={`M${x1 - head - 1} ${cy - 10}L${x1} ${cy}L${x1 - head - 1} ${cy + 10}Z`} strokeLinejoin="round" stroke={fill} strokeWidth={3} />}
                </g>
              )
            })}
            {Array.from({ length: n }, (_, i) => {
              const { line, col } = pos(i)
              const y0 = line * LINE
              const on = active == null || elOf(active) === of[i]
              const dim = !on
              return (
                <g key={i}>
                  <text
                    x={x(col) + CELL / 2}
                    y={y0 + 30}
                    textAnchor="middle"
                    className={cn("font-mono text-[0.75rem]", active === i ? "fill-foreground font-[700]" : dim ? "fill-muted-foreground/60" : "fill-foreground")}
                  >
                    {sequence[i]}
                  </text>
                  {numOf(i) % 10 === 0 && (
                    <text x={x(col) + CELL / 2} y={y0 + 14} textAnchor="middle" className="fill-muted-foreground text-[0.625rem] tabular-nums">
                      {numOf(i)}
                    </text>
                  )}
                </g>
              )
            })}
            {active != null &&
              (() => {
                const fo = focusOf(active)!
                const { line, col } = pos(active)
                const px = x(col) + CELL / 2
                const py = line * LINE + 54
                const text = `${fo.letter}${fo.number}  ${fo.kind}`
                const w = text.length * 6.6 + 18
                let lx = px - w / 2
                lx = Math.max(2, Math.min(width - w - 2, lx))
                return (
                  <g>
                    <rect x={px - CELL / 2} y={line * LINE + 17} width={CELL} height={19} rx={5} fill="none" stroke="var(--foreground)" strokeWidth={1.5} />
                    <circle cx={px} cy={py} r={4} fill="var(--foreground)" />
                    <rect x={lx} y={py + 14} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={py + 25} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Elements">
          {(
            [
              ["Helix", counts.helix, helix],
              ["Strand", counts.strand, strand],
              ["Loop", counts.loop, "var(--muted-foreground)"],
            ] as const
          ).map(([name, c, col]) => (
            <span key={name} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: col }} />
              {name}
              <span className="tabular-nums text-muted-foreground">
                {c} <span className="opacity-70">{Math.round((c / n) * 100)}%</span>
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { StructureStrip, type StructureStripProps }
