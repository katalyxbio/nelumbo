"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Genotype Summary Plot
 *
 * Every sample's heterozygous calls against its homozygous-alternate calls,
 * the check that a cohort's samples are alike and not mixed up, in the chart
 * family's language:
 *
 * - A dot per sample, in the colour of its group, at its count of hom-alt
 *   calls across and het calls up; samples of one group form one cloud, and
 *   a sample far from its group's cloud stands out as a possible
 *   contamination, a swap, or a different ancestry.
 * - Each group's mean het to hom-alt ratio (the number that tells ancestry
 *   groups apart in a human cohort) in a pill beside its cloud, and a faint
 *   ray from the origin at that ratio.
 * - The value axes on the right and below, no grid. Pointing at the plot
 *   picks the nearest sample, which is drawn in full with a tooltip; a chip
 *   lights a group. `selectable` walks the samples (ordered by ratio) with
 *   the arrows and `onActiveChange` gets the one in focus.
 *
 *   <GenotypeSummaryPlot groups={["AFR", "EUR"]} samples={[{ name: "HG00096", het: 31412, hom: 18412, group: 1 }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

export type GenotypeSample = {
  name: string
  /** Heterozygous calls. */
  het: number
  /** Homozygous-alternate calls. */
  hom: number
  /** Index into `groups`. */
  group: number
  /** Extra line in the tooltip. */
  note?: string
}
export type GenotypeFocus = (GenotypeSample & { ratio: number; groupName: string }) | null

type GenotypeSummaryPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: GenotypeSample[]
  groups: string[]
  colors?: Color[]
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: GenotypeFocus) => void
}

const fmtN = (v: number) => (v >= 1e4 ? `${(v / 1e3).toFixed(0)}k` : Math.round(v).toLocaleString("en-US"))

function GenotypeSummaryPlot({
  samples,
  groups,
  colors,
  height = 320,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: GenotypeSummaryPlotProps) {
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

  const colOf = (g: number) => `var(--${colors?.[g] ?? HUES[g % HUES.length]})`
  const PAD = { l: 4, r: 48, t: 26, b: 52 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const nice = (v: number) => {
    const m = 10 ** Math.floor(Math.log10(v))
    return Math.ceil(v / (m / 2)) * (m / 2)
  }
  const xLo = Math.floor(Math.min(...samples.map((s) => s.hom)) / 2000) * 2000 - 1000
  const xHi = nice(Math.max(...samples.map((s) => s.hom)) * 1.04)
  const yLo = Math.floor(Math.min(...samples.map((s) => s.het)) / 2000) * 2000 - 2000
  const yHi = nice(Math.max(...samples.map((s) => s.het)) * 1.04)
  const x = (v: number) => PAD.l + ((v - xLo) / (xHi - xLo)) * iw
  const y = (v: number) => PAD.t + ih - ((v - yLo) / (yHi - yLo)) * ih

  const stats = React.useMemo(
    () =>
      groups.map((_, g) => {
        const r = samples.filter((s) => s.group === g)
        const mean = (f: (s: GenotypeSample) => number) => r.reduce((a, s) => a + f(s), 0) / Math.max(1, r.length)
        return { n: r.length, het: mean((s) => s.het), hom: mean((s) => s.hom), ratio: mean((s) => (s.hom ? s.het / s.hom : 0)) }
      }),
    [samples, groups],
  )
  const order = React.useMemo(() => samples.map((_, i) => i).sort((a, b) => samples[a].het / samples[a].hom - samples[b].het / samples[b].hom), [samples])

  const [hover, setHover] = React.useState<{ i: number | null; g: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? order[cursor] : selected)
  const activeG = hover?.g ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    const s = samples[active]
    cb.current?.({ ...s, ratio: s.hom ? s.het / s.hom : 0, groupName: groups[s.group] })
  }, [active, samples, groups])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l - 6 || mx > PAD.l + iw + 6 || my < PAD.t - 8 || my > PAD.t + ih + 8) return null
    let best = -1
    let bd = 16 * 16
    samples.forEach((s, i) => {
      const d = (x(s.hom) - mx) ** 2 + (y(s.het) - my) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best < 0 ? null : { i: best, g: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    const step = ev.shiftKey ? 50 : 1
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") j = Math.min(samples.length - 1, j + step)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") j = Math.max(0, j - step)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(order[j])
  }

  const label = ariaLabel ?? `Het against hom-alt calls of ${samples.length} samples: ${groups.map((g, i) => `${g} mean ratio ${stats[i].ratio.toFixed(2)}`).join("; ")}`
  const stepFor = (range: number) => {
    const raw = range / 7
    const m = 10 ** Math.floor(Math.log10(raw))
    return ([1, 2, 5, 10].find((k) => k * m >= raw) ?? 10) * m
  }
  const xStep = stepFor(xHi - xLo)
  const yStep = stepFor(yHi - yLo)
  const xTicks: number[] = []
  for (let v = Math.ceil(xLo / xStep) * xStep; v <= xHi; v += xStep) xTicks.push(v)
  const yTicks: number[] = []
  for (let v = Math.ceil(yLo / yStep) * yStep; v <= yHi; v += yStep) yTicks.push(v)

  // group pills beside their clouds, kept 24px apart
  const pills = stats
    .map((s, g) => ({ g, want: y(s.het) }))
    .sort((a, b) => a.want - b.want)
    .reduce<{ g: number; y: number }[]>((acc, p) => {
      const prev = acc[acc.length - 1]
      acc.push({ g: p.g, y: prev ? Math.max(p.want, prev.y + 26) : p.want })
      return acc
    }, [])

  return (
    <div data-slot="genotype-summary-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemin": 1,
              "aria-valuemax": samples.length,
              "aria-valuenow": cursor + 1,
              "aria-valuetext": active != null ? `${samples[active].name}, ${groups[samples[active].group]}: ${samples[active].het} het, ${samples[active].hom} hom-alt` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h?.i ?? null)
                if (h?.i != null) setCursor(order.indexOf(h.i))
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={PAD.t - 12} className="fill-muted-foreground text-[0.75rem] font-[500]">
              Heterozygous calls
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmtN(v)}
              </text>
            ))}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(yLo)} y2={y(yLo)} stroke="var(--outline)" />
            {xTicks.map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={y(yLo)} y2={y(yLo) + 5} stroke="var(--outline)" />
                <text x={x(v)} y={y(yLo) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {fmtN(v)}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(yLo) + 44} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Homozygous-alternate calls
            </text>
            {stats.map((s, g) => {
              if (!s.n) return null
              // a ray from the origin along the group's mean ratio
              const x1 = Math.max(xLo, yLo / s.ratio)
              const x2 = Math.min(xHi, yHi / s.ratio)
              return <line key={g} x1={x(x1)} y1={y(x1 * s.ratio)} x2={x(x2)} y2={y(x2 * s.ratio)} stroke={colOf(g)} strokeOpacity={activeG === g ? 0.5 : 0.18} strokeDasharray="3 5" />
            })}
            {samples.map((s, i) => {
              const dim = (activeG != null && s.group !== activeG) || (active != null && active !== i)
              if (active === i) return null
              return <circle key={s.name} cx={x(s.hom)} cy={y(s.het)} r={2.75} fill={colOf(s.group)} opacity={dim ? 0.08 : 0.6} />
            })}
            {pills.map(({ g, y: py }) => {
              const txt = `${groups[g]} ${stats[g].ratio.toFixed(2)}`
              const w = txt.length * 6.6 + 22
              const px = Math.min(PAD.l + iw - w, x(stats[g].hom) + 24)
              return (
                <g key={g} opacity={activeG != null && activeG !== g ? 0.3 : 1} pointerEvents="none">
                  <rect x={px} y={py - 11} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${colOf(g)} 20%, var(--background))`} stroke="var(--background)" strokeWidth={1.5} />
                  <text x={px + w / 2} y={py} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {txt}
                  </text>
                </g>
              )
            })}
            {active != null &&
              (() => {
                const s = samples[active]
                const cx = x(s.hom)
                const cy = y(s.het)
                const lines = [`${s.het.toLocaleString("en-US")} het`, `${s.hom.toLocaleString("en-US")} hom-alt`, ...(s.note ? [s.note] : [])]
                const tw = 190
                const th = 36 + lines.length * 18
                const tx = cx + 16 + tw > PAD.l + iw ? cx - 16 - tw : cx + 16
                const ty = Math.max(PAD.t, Math.min(PAD.t + ih - th, cy - th / 2))
                return (
                  <g pointerEvents="none">
                    <circle cx={cx} cy={cy} r={6} fill={colOf(s.group)} stroke="var(--background)" strokeWidth={2} />
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {s.name}
                    </text>
                    <text x={tx + tw - 12} y={ty + 19} textAnchor="end" className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)">
                      {`${groups[s.group]}, ratio ${(s.het / s.hom).toFixed(2)}`}
                    </text>
                    {lines.map((l, k) => (
                      <text key={k} x={tx + 12} y={ty + 38 + k * 18} dy="0.35em" className="text-[0.75rem] tabular-nums" fill="var(--inverse-foreground)" opacity={0.8}>
                        {l}
                      </text>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g, i) => (
            <span
              key={g}
              onPointerEnter={() => setHover({ i: null, g: i })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeG != null && activeG !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeG === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {g}
              <span className="text-muted-foreground tabular-nums">{`${stats[i].n}, ratio ${stats[i].ratio.toFixed(2)}`}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { GenotypeSummaryPlot, type GenotypeSummaryPlotProps }
