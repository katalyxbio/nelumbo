"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Ti/Tv Plot
 *
 * The transition to transversion ratio of a call set, split by allele
 * frequency, the quickest test of whether rare variants are real, in the
 * chart family's language:
 *
 * - A point per frequency bin joined by a line, at the bin's Ti/Tv, on top
 *   of pale pill bars that show how many SNVs the bin holds, so a wobbly
 *   ratio in a thin bin is seen for what it is.
 * - The range the ratio should stay inside (2.0 to 2.1 for human whole
 *   genomes) shaded behind the line, with the call set's overall ratio in a
 *   pill; a bin outside the range is drawn in red.
 * - The value axis on the right, no grid. Pointing at a bin reads it off; a
 *   chip lights a series. `selectable` walks the bins with the arrows and
 *   `onActiveChange` gets the one in focus.
 *
 *   <TitvPlot series={[{ name: "Panel", bins: [{ label: "0.1%", ti: 306337, tv: 147645 }] }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "orange", "purple", "cyan"]

export type TitvBin = { label: string; ti: number; tv: number }
export type TitvSeries = { name: string; bins: TitvBin[]; color?: Color }
export type TitvFocus = { index: number; label: string; values: { name: string; ti: number; tv: number; ratio: number }[] } | null

type TitvPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: TitvSeries[]
  /** The range a clean call set stays inside. */
  expected?: [number, number]
  /** Axis title for the bins. */
  binLabel?: string
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: TitvFocus) => void
}

const ratio = (b: TitvBin) => (b.tv ? b.ti / b.tv : 0)
const fmtN = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(0)}k` : Math.round(v).toLocaleString("en-US"))

function TitvPlot({
  series,
  expected = [2.0, 2.1],
  binLabel = "Non-reference allele frequency",
  height = 260,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: TitvPlotProps) {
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

  const colOf = (i: number) => `var(--${series[i].color ?? HUES[i % HUES.length]})`
  const n = Math.max(...series.map((s) => s.bins.length))
  const labels = series.find((s) => s.bins.length === n)!.bins.map((b) => b.label)
  const PAD = { l: 4, r: 44, t: 26, b: 52 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const all = series.flatMap((s) => s.bins.map(ratio))
  const lo = Math.max(0, Math.floor(Math.min(...all, expected[0] - 0.3) * 4) / 4)
  const hi = Math.ceil(Math.max(...all, expected[1] + 0.3) * 4) / 4
  const maxN = Math.max(1, ...series.flatMap((s) => s.bins.map((b) => b.ti + b.tv)))
  const slot = iw / n
  const x = (i: number) => PAD.l + i * slot + slot / 2
  const y = (v: number) => PAD.t + ih - ((v - lo) / (hi - lo)) * ih
  const bh = (c: number) => Math.max(3, (c / maxN) * ih * 0.28)

  const [hover, setHover] = React.useState<{ i: number | null; s: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeS = hover?.s ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({
      index: active,
      label: labels[active],
      values: series.filter((s) => s.bins[active]).map((s) => ({ name: s.name, ti: s.bins[active].ti, tv: s.bins[active].tv, ratio: ratio(s.bins[active]) })),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, series])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < PAD.t - 8 || my > PAD.t + ih + 24) return null
    return { i: Math.max(0, Math.min(n - 1, Math.floor((mx - PAD.l) / slot))), s: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const overall = series.map((s) => {
    const ti = s.bins.reduce((a, b) => a + b.ti, 0)
    const tv = s.bins.reduce((a, b) => a + b.tv, 0)
    return { ti, tv, r: tv ? ti / tv : 0 }
  })
  const outside = (r: number) => r < expected[0] - 0.1 || r > expected[1] + 0.1
  const label = ariaLabel ?? `Ti/Tv by ${binLabel.toLowerCase()}: ${series.map((s, i) => `${s.name} ${overall[i].r.toFixed(2)} overall`).join("; ")}`
  const yTicks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += 0.5) yTicks.push(+v.toFixed(2))

  return (
    <div data-slot="titv-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": n - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `${labels[active]}: ${series.map((s) => `${s.name} ${s.bins[active] ? ratio(s.bins[active]).toFixed(2) : "–"}`).join(", ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.i ?? null)
                if (h?.i != null) setCursor(h.i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Transitions per transversion
            </text>
            <rect x={PAD.l} y={y(expected[1])} width={iw} height={y(expected[0]) - y(expected[1])} rx={8} fill="color-mix(in oklab, var(--green) 12%, transparent)" />
            <text x={PAD.l + 10} y={y(expected[0]) + 16} className="text-[0.6875rem] font-[600]" fill="color-mix(in oklab, var(--green) 80%, var(--foreground))" opacity={0.85}>
              {`Expected ${expected[0]} to ${expected[1]}`}
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {v.toFixed(1)}
              </text>
            ))}
            {active != null && <rect x={PAD.l + active * slot + 2} y={PAD.t} width={slot - 4} height={ih + 28} rx={12} fill="var(--surface-container-high)" />}
            {series.map((s, si) => {
              const dim = activeS != null && activeS !== si
              const bw = Math.min(slot * 0.5, 36) / series.length
              return (
                <g key={s.name} opacity={dim ? 0.15 : 1}>
                  {s.bins.map((b, i) => (
                    <rect
                      key={b.label}
                      x={x(i) - (bw * series.length) / 2 + si * bw + 1}
                      y={y(lo) - bh(b.ti + b.tv)}
                      width={Math.max(1, bw - 2)}
                      height={bh(b.ti + b.tv)}
                      rx={Math.min((bw - 2) / 2, 6)}
                      fill={`color-mix(in oklab, ${colOf(si)} 28%, transparent)`}
                    />
                  ))}
                  <path d={s.bins.map((b, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(ratio(b)).toFixed(1)}`).join("")} fill="none" stroke={colOf(si)} strokeWidth={2} strokeLinejoin="round" />
                  {s.bins.map((b, i) => (
                    <circle key={b.label} cx={x(i)} cy={y(ratio(b))} r={outside(ratio(b)) ? 6 : 4.5} fill={outside(ratio(b)) ? "var(--red)" : colOf(si)} stroke="var(--background)" strokeWidth={1.5} />
                  ))}
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(lo)} y2={y(lo)} stroke="var(--outline)" />
            {labels.map((l, i) => (
              <text key={l} x={x(i)} y={y(lo) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {l}
              </text>
            ))}
            <text x={PAD.l + iw} y={y(lo) + 44} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`${binLabel}, bars: SNVs in the bin`}
            </text>
            {series.map((s, si) => {
              const txt = `${s.name}: ${overall[si].r.toFixed(2)} overall`
              const w = txt.length * 6.6 + 24
              return (
                <g key={s.name} opacity={activeS != null && activeS !== si ? 0.3 : 1}>
                  <rect x={PAD.l + iw - w} y={PAD.t + 4 + si * 26} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${colOf(si)} 18%, var(--background))`} />
                  <circle cx={PAD.l + iw - w + 12} cy={PAD.t + 15 + si * 26} r={4} fill={colOf(si)} />
                  <text x={PAD.l + iw - w + 21} y={PAD.t + 15 + si * 26} dy="0.35em" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {txt}
                  </text>
                </g>
              )
            })}
            {active != null &&
              (() => {
                const cx = x(active)
                const shown = series.map((s, i) => ({ s, i })).filter(({ s }) => s.bins[active])
                const tw = 216
                const th = 30 + shown.length * 36
                const tx = cx + slot / 2 + 8 + tw > PAD.l + iw ? cx - slot / 2 - 8 - tw : cx + slot / 2 + 8
                const ty = PAD.t + ih / 2 - th / 2
                return (
                  <g>
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {labels[active]}
                    </text>
                    {shown.map(({ s, i }, k) => {
                      const b = s.bins[active]
                      return (
                        <g key={s.name}>
                          <circle cx={tx + 17} cy={ty + 38 + k * 36} r={4} fill={colOf(i)} />
                          <text x={tx + 28} y={ty + 38 + k * 36} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                            {s.name}
                          </text>
                          <text x={tx + tw - 12} y={ty + 38 + k * 36} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                            {ratio(b).toFixed(2)}
                          </text>
                          <text x={tx + 28} y={ty + 55 + k * 36} dy="0.35em" className="text-[0.6875rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.7}>
                            {`${b.ti.toLocaleString("en-US")} Ti, ${b.tv.toLocaleString("en-US")} Tv`}
                          </text>
                        </g>
                      )
                    })}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && series.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {series.map((s, i) => (
            <span
              key={s.name}
              onPointerEnter={() => setHover({ i: null, s: i })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeS != null && activeS !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeS === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {s.name}
              <span className="text-muted-foreground tabular-nums">{`${fmtN(overall[i].ti + overall[i].tv)} SNVs`}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { TitvPlot, type TitvPlotProps }
