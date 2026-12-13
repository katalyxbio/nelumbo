"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Surface Track
 *
 * A per-residue value along one or more chains, with the regions beneath:
 * the usual picture of how much surface each residue buries in a complex
 * (in Å²), or of any score that runs along a sequence.
 *
 * - A rounded bar per residue on a scale shared by the chains, the right
 *   axis valued; bars inside a named region in the chain's color, the rest
 *   pale, so where the interface sits against the CDRs or domains reads at
 *   once.
 * - Regions as rounded pills under each track, named when wide enough.
 * - Chips give each chain's total and the share inside its regions. Pointing
 *   at a residue names it with its value; `selectable` walks the residues
 *   with the arrows and `onActiveChange` gets them.
 *
 *   <SurfaceTrack chains={[{ id: "H", sequence, values, regions }]} unit="Å²" />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type TrackRegion = { name: string; start: number; end: number }
export type TrackChain = { id: string; label?: string; sequence?: string; values: number[]; regions?: TrackRegion[]; start?: number; color?: Color }
export type TrackFocus = { chain: string; index: number; number: number; residue?: string; value: number; region?: string } | null

type SurfaceTrackProps = Omit<React.ComponentProps<"div">, "children"> & {
  chains: TrackChain[]
  /** Only regions named like this count as "in" (drawn in color). Default: names starting "CDR". Pass /./ for all. */
  highlight?: RegExp
  unit?: string
  /** The axis' top. Default the largest value, rounded up. */
  max?: number
  legend?: boolean
  /** A track's height in px. Default 110. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: TrackFocus) => void
}

const PAD = { l: 30, r: 44 }
const REGION_H = 16
const GAP = 18

function SurfaceTrack({
  chains,
  highlight = /^cdr/i,
  unit = "Å²",
  max,
  legend = true,
  height = 110,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SurfaceTrackProps) {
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

  const longest = Math.max(1, ...chains.map((c) => c.values.length))
  const top = React.useMemo(() => {
    const m = max ?? Math.max(1, ...chains.flatMap((c) => c.values))
    const step = m <= 20 ? 5 : m <= 60 ? 10 : m <= 120 ? 20 : m <= 300 ? 50 : 100
    return max ?? Math.ceil(m / step) * step
  }, [chains, max])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const step = iw / longest
  const trackH = height + REGION_H + 10
  const rowY = (k: number) => 20 + k * (trackH + GAP)
  const total = 20 + chains.length * (trackH + GAP) - GAP + 8
  const y = (k: number, v: number) => rowY(k) + height - (Math.max(0, Math.min(top, v)) / top) * height
  const colorOf = (k: number) => `var(--${chains[k].color ?? (k === 0 ? "blue" : "purple")})`
  const num = (k: number, i: number) => i + (chains[k].start ?? 1)
  const regionAt = (k: number, i: number) => chains[k].regions?.find((r) => i >= r.start && i < r.end)
  const inside = (k: number, i: number) => {
    if (!chains[k].regions?.length) return true
    const r = regionAt(k, i)
    return !!r && highlight.test(r.name)
  }
  const x = (i: number) => PAD.l + (i + 0.5) * step
  const bw = Math.max(1.5, Math.min(12, step - Math.max(1, step * 0.25)))

  // ---- focus
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (c: [number, number] | null): TrackFocus => {
    if (!c || chains[c[0]]?.values[c[1]] == null) return null
    const [k, i] = c
    return { chain: chains[k].id, index: i, number: num(k, i), residue: chains[k].sequence?.[i], value: chains[k].values[i], region: regionAt(k, i)?.name }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], chains])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left - PAD.l
    const my = ev.clientY - b.top
    const k = chains.findIndex((_, q) => my >= rowY(q) - 8 && my <= rowY(q) + trackH)
    if (k < 0) return null
    const i = Math.floor(mx / step)
    return i >= 0 && i < chains[k].values.length ? [k, i] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [k, i] = cursor
    if (ev.key === "ArrowRight") i = Math.min(chains[k].values.length - 1, i + 1)
    else if (ev.key === "ArrowLeft") i = Math.max(0, i - 1)
    else if (ev.key === "ArrowDown") k = Math.min(chains.length - 1, k + 1)
    else if (ev.key === "ArrowUp") k = Math.max(0, k - 1)
    else if (ev.key === "PageDown") i = Math.min(chains[k].values.length - 1, i + 10)
    else if (ev.key === "PageUp") i = Math.max(0, i - 10)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    i = Math.min(i, chains[k].values.length - 1)
    setCursor([k, i])
    setSelected([k, i])
  }

  const stats = chains.map((c, k) => {
    let all = 0
    let inn = 0
    c.values.forEach((v, i) => {
      all += v
      if (inside(k, i)) inn += v
    })
    return { all, inn, residues: c.values.filter((v) => v > 0).length }
  })
  const grand = stats.reduce((s, c) => s + c.all, 0)
  const tickStep = [10, 20, 25, 50, 100].find((s) => s * step >= 44) ?? 200
  const fmt = (v: number) => `${(top < 20 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString("en-US")} ${unit}`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<TrackFocus>) => `${fo.chain} ${fo.residue ?? ""}${fo.number}${fo.region ? `  ${fo.region}` : ""}  ${fmt(fo.value)}`
  const label = ariaLabel ?? `Surface track: ${chains.map((c, k) => `${c.label ?? c.id} ${fmt(stats[k].all)} over ${stats[k].residues} residues`).join(", ")}`
  const axis = [0, top / 2, top]

  return (
    <div data-slot="surface-track" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": chains.reduce((s, c) => s + c.values.length, 0),
              "aria-valuenow": 1 + chains.slice(0, cursor[0]).reduce((s, c) => s + c.values.length, 0) + cursor[1],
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
          <svg width={width} height={total} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={10} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {unit === "Å²" ? "Buried area, Å²" : unit}
            </text>
            {chains.map((c, k) => {
              const y0 = rowY(k)
              return (
                <g key={c.id}>
                  <text x={0} y={y0 + height / 2} dy="0.35em" className="fill-foreground text-[0.8125rem] font-[620]">
                    {c.label ?? c.id}
                  </text>
                  {axis.map((t) => (
                    <g key={t}>
                      <line
                        x1={PAD.l}
                        x2={PAD.l + iw}
                        y1={y(k, t)}
                        y2={y(k, t)}
                        stroke="var(--outline-variant)"
                        strokeWidth={t === 0 ? 1.5 : 2}
                        strokeDasharray={t === 0 ? undefined : "0 6"}
                        strokeLinecap="round"
                      />
                      <text x={PAD.l + iw + 12} y={y(k, t)} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                        {top < 20 ? Math.round(t * 10) / 10 : Math.round(t)}
                      </text>
                    </g>
                  ))}
                  <g opacity={active && active[0] === k ? 0.55 : 1}>
                    {c.values.map((v, i) => {
                      if (v <= 0) return null
                      const h = Math.max(bw, y(k, 0) - y(k, v))
                      return (
                        <rect
                          key={i}
                          x={x(i) - bw / 2}
                          y={y(k, 0) - h}
                          width={bw}
                          height={h}
                          rx={bw / 2}
                          fill={inside(k, i) ? colorOf(k) : `color-mix(in oklab, ${colorOf(k)} 30%, var(--surface-container-high))`}
                        />
                      )
                    })}
                  </g>
                  {c.regions?.map((r) => {
                    const x0 = PAD.l + r.start * step
                    const w = (r.end - r.start) * step
                    const hi = highlight.test(r.name)
                    return (
                      <g key={r.name}>
                        <rect
                          x={x0 + 1}
                          y={y0 + height + 8}
                          width={Math.max(2, w - 2)}
                          height={REGION_H - 2}
                          rx={(REGION_H - 2) / 2}
                          fill={hi ? `color-mix(in oklab, ${colorOf(k)} 22%, var(--background))` : "var(--surface-container)"}
                        />
                        {w > r.name.length * 6 + 10 && (
                          <text x={x0 + w / 2} y={y0 + height + 8 + (REGION_H - 2) / 2} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.625rem] font-[700]">
                            {r.name}
                          </text>
                        )}
                      </g>
                    )
                  })}
                  {Array.from({ length: c.values.length }, (_, i) =>
                    num(k, i) % tickStep === 0 && !c.regions?.length ? (
                      <text key={i} x={x(i)} y={y0 + height + 22} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                        {num(k, i)}
                      </text>
                    ) : null,
                  )}
                </g>
              )
            })}
            {active &&
              chains[active[0]]?.values[active[1]] != null &&
              (() => {
                const [k, i] = active
                const v = chains[k].values[i]
                const cx = x(i)
                const text = say(focusOf(active)!)
                const w = text.length * 6.5 + 18
                const ty = Math.max(rowY(k) - 6, y(k, v) - 24)
                let lx = cx - w / 2
                lx = Math.max(0, Math.min(lx, width - w))
                return (
                  <g>
                    <rect
                      x={cx - bw / 2 - 3}
                      y={Math.min(y(k, v), y(k, 0) - bw) - 3}
                      width={bw + 6}
                      height={Math.max(bw, y(k, 0) - y(k, v)) + 6}
                      rx={(bw + 6) / 2}
                      fill="none"
                      stroke="var(--foreground)"
                      strokeWidth={2}
                    />
                    <rect x={lx} y={ty - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ty} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Totals">
          <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground">
            Total <span className="tabular-nums">{fmt(grand)}</span>
          </span>
          {chains.map((c, k) => (
            <span key={c.id} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
              {c.label ?? c.id}
              <span className="tabular-nums text-muted-foreground">
                {fmt(stats[k].all)}
                {c.regions?.length
                  ? `, ${stats[k].all ? Math.round((100 * stats[k].inn) / stats[k].all) : 0}% in ${c.regions.some((r) => /^cdr/i.test(r.name)) ? "CDRs" : "regions"}`
                  : ""}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { SurfaceTrack, type SurfaceTrackProps }
