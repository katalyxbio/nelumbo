"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { fitLogLogistic, type LogLogistic } from "@/registry/nelumbo/ui/dose-response-plot"
import { doseFor } from "@/registry/nelumbo/ui/synergy-plot"

/**
 * Nelumbo Isobologram
 *
 * Whether two drugs in a fixed-ratio mixture act together, apart or alike,
 * drawn the way Loewe's additivity is tested, in the chart family's
 * language:
 *
 * - Each ray of the experiment (a share of drug A in the mix, all the way
 *   from A alone to B alone) is fitted with a four-parameter log-logistic
 *   and the total dose that gives the chosen effect (ED50 by default) read
 *   off it. Both axes are in units of what that drug needs alone, so the
 *   line of additivity is the straight line from 1 on one axis to 1 on the
 *   other.
 * - A point per mixture at its two doses, the area under the line tinted as
 *   synergy and the area over it as antagonism, with the combination index
 *   (the sum of the two normalized doses: under 1 synergistic, over 1
 *   antagonistic) beside each ray in a list.
 * - Pointing at a point lights its ray, and `selectable` walks the rays
 *   with the arrows; `onActiveChange` gets the one in focus.
 *
 *   <Isobologram rays={[{ fraction: 1, points: [[0, 100], [10, 70], [100, 20]] }, { fraction: 0, points: [[0, 100], [5, 60], [50, 15]] }, { fraction: 0.5, points: [[0, 100], [4, 60], [40, 10]] }]} />
 *
 * `isobole(rays, level)` is the arithmetic on its own.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type Ray = {
  /** Share of drug A in the mixture, 0 (B alone) to 1 (A alone). */
  fraction: number
  /** Total dose and response as a percentage of untreated, the untreated wells at dose 0. */
  points: [number, number][]
  name?: string
}
export type IsoPoint = { fraction: number; name: string; doseA: number; doseB: number; x: number; y: number; ci: number; fit: LogLogistic } | null
export type IsoFocus = Exclude<IsoPoint, null> | null

type IsobologramProps = Omit<React.ComponentProps<"div">, "children"> & {
  rays: Ray[]
  /** Percent effect the doses are read at, 50 for ED50. */
  level?: number
  drugA?: string
  drugB?: string
  unit?: string
  /** Hues for synergy and antagonism. */
  colors?: [Color, Color]
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: IsoFocus) => void
}

/** Doses of both drugs, normalized by what each needs alone, at the level on every ray; rays that never reach it are null. */
export function isobole(rays: Ray[], level = 50): { points: IsoPoint[]; doseA: number | null; doseB: number | null } {
  const fits = rays.map((r) => fitLogLogistic(r.points))
  const ed = fits.map((f) => doseFor(f, 100 - level))
  const ia = rays.findIndex((r) => r.fraction === 1)
  const ib = rays.findIndex((r) => r.fraction === 0)
  const doseA = ia >= 0 ? ed[ia] : null
  const doseB = ib >= 0 ? ed[ib] : null
  const points = rays.map((r, i) => {
    const d = ed[i]
    if (!d || !doseA || !doseB) return null
    const a = d * r.fraction
    const b = d * (1 - r.fraction)
    const x = a / doseA
    const y = b / doseB
    return { fraction: r.fraction, name: r.name ?? `${Math.round(r.fraction * 100)}% A`, doseA: a, doseB: b, x, y, ci: x + y, fit: fits[i] }
  })
  return { points, doseA, doseB }
}

const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toPrecision(2))

function Isobologram({
  rays,
  level = 50,
  drugA = "Drug A",
  drugB = "Drug B",
  unit = "",
  colors = ["blue", "orange"],
  height = 380,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: IsobologramProps) {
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

  const syn = `var(--${colors[0]})`
  const ant = `var(--${colors[1]})`
  const iso = React.useMemo(() => isobole(rays, level), [rays, level])
  const mixes = iso.points.filter((p): p is Exclude<IsoPoint, null> => !!p && p.fraction > 0 && p.fraction < 1).sort((a, b) => b.fraction - a.fraction)
  const meanCi = mixes.length ? mixes.reduce((s, p) => s + p.ci, 0) / mixes.length : null

  const PAD = { l: 52, r: 16, t: 34, b: 50 }
  const size = Math.max(240, Math.min(height, width - PAD.l - PAD.r))
  const axMax = Math.max(1.5, Math.ceil(Math.max(1, ...mixes.flatMap((p) => [p.x, p.y])) * 4 + 0.5) / 4)
  const sx = (v: number) => PAD.l + (v / axMax) * size
  const sy = (v: number) => PAD.t + size - (v / axMax) * size
  const total = PAD.t + size + PAD.b

  const [hover, setHover] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : mixes[active] ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, iso])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    let best: number | null = null
    let bd = 22
    mixes.forEach((p, i) => {
      const d = Math.hypot(mx - sx(p.x), my - sy(p.y))
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") j = Math.min(mixes.length - 1, j + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const ticks: number[] = []
  for (let v = 0; v <= axMax + 1e-9; v += 0.5) ticks.push(v)
  const tone = (ci: number) => (ci < 0.9 ? syn : ci > 1.1 ? ant : "var(--outline)")
  const verdict = (ci: number) => (ci < 0.9 ? "synergy" : ci > 1.1 ? "antagonism" : "additive")
  const label = ariaLabel ?? `Isobologram of ${drugA} and ${drugB} at ED${level}${meanCi != null ? `, mean combination index ${meanCi.toFixed(2)}` : ""}`
  const act = active != null ? mixes[active] : null
  const fa = `${unit ? " " + unit : ""}`

  return (
    <div data-slot="isobologram" className={cn("flex w-full flex-wrap items-start gap-x-8 gap-y-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative min-w-[300px] flex-[1_1_380px] select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: total }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, mixes.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": act ? `${act.name}: combination index ${act.ci.toFixed(2)}, ${verdict(act.ci)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h)
                if (h != null) setCursor(h)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <path d={`M${sx(0)} ${sy(0)}L${sx(1)} ${sy(0)}L${sx(0)} ${sy(1)}Z`} fill={`color-mix(in oklab, ${syn} 14%, transparent)`} />
            <path d={`M${sx(1)} ${sy(0)}L${sx(axMax)} ${sy(0)}L${sx(axMax)} ${sy(axMax)}L${sx(0)} ${sy(axMax)}L${sx(0)} ${sy(1)}Z`} fill={`color-mix(in oklab, ${ant} 10%, transparent)`} />
            <text x={sx(0.06)} y={sy(0.06)} dy="-0.2em" className="text-[0.6875rem] font-[600]" fill={`color-mix(in oklab, ${syn} 80%, var(--foreground))`}>
              Synergy
            </text>
            <text x={sx(axMax) - 8} y={sy(axMax) + 20} textAnchor="end" className="text-[0.6875rem] font-[600]" fill={`color-mix(in oklab, ${ant} 80%, var(--foreground))`}>
              Antagonism
            </text>
            {ticks.map((v) => (
              <g key={v}>
                <text x={sx(v)} y={sy(0) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {v}
                </text>
                <text x={sx(0) - 10} y={sy(v)} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {v}
                </text>
              </g>
            ))}
            <line x1={sx(0)} x2={sx(axMax)} y1={sy(0)} y2={sy(0)} stroke="var(--outline)" />
            <line x1={sx(0)} x2={sx(0)} y1={sy(0)} y2={sy(axMax)} stroke="var(--outline)" />
            <line x1={sx(1)} x2={sx(0)} y1={sy(0)} y2={sy(1)} stroke="var(--foreground)" strokeWidth={2} strokeDasharray="7 5" strokeLinecap="round" />
            <text x={sx(0.52) + 8} y={sy(0.52) - 8} className="fill-muted-foreground text-[0.6875rem]" transform={`rotate(-45 ${sx(0.52) + 8} ${sy(0.52) - 8})`}>
              Additivity
            </text>
            <text x={sx(axMax)} y={sy(0) + 42} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {`${drugA}, in its own ED${level}`}
            </text>
            <text x={PAD.l - 10} y={PAD.t - 18} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              {drugB}
            </text>
            {mixes.length > 1 && <path d={mixes.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join("")} fill="none" stroke="var(--outline)" strokeWidth={1.5} strokeLinejoin="round" opacity={0.6} />}
            {mixes.map((p, i) => (
              <g key={p.fraction} opacity={active != null && active !== i ? 0.4 : 1}>
                <circle cx={sx(p.x)} cy={sy(p.y)} r={active === i ? 9 : 7} fill={tone(p.ci)} stroke="var(--background)" strokeWidth={2} />
              </g>
            ))}
            <circle cx={sx(1)} cy={sy(0)} r={5} fill="var(--foreground)" />
            <circle cx={sx(0)} cy={sy(1)} r={5} fill="var(--foreground)" />
            {act &&
              (() => {
                const tw = 214
                const th = 90
                let tx = sx(act.x) + 16
                if (tx + tw > width) tx = sx(act.x) - tw - 16
                const ty = Math.max(0, Math.min(total - th, sy(act.y) - th / 2))
                const rows: [string, string][] = [
                  [drugA, `${fmt(act.doseA)}${fa}`],
                  [drugB, `${fmt(act.doseB)}${fa}`],
                  ["Combination index", act.ci.toFixed(2)],
                ]
                return (
                  <g>
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 20} className="text-[0.75rem] font-[600]" fill="var(--inverse-foreground)">
                      {`${act.name} at ED${level}`}
                    </text>
                    {rows.map(([k, v], r) => (
                      <g key={k}>
                        <text x={tx + 12} y={ty + 42 + r * 18} className="text-[0.6875rem]" fill="var(--inverse-foreground)" opacity={0.75}>
                          {k}
                        </text>
                        <text x={tx + tw - 12} y={ty + 42 + r * 18} textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {v}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      <div className="grid min-w-[240px] flex-[0_1_300px] gap-1.5 pt-1">
        <div className="flex items-center justify-between px-1 text-[0.75rem] text-muted-foreground">
          <span>{`Mixture at ED${level}`}</span>
          <span>Combination index</span>
        </div>
        {mixes.map((p, i) => (
          <div
            key={p.fraction}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
            className={cn("flex h-10 items-center justify-between rounded-2xl px-3 text-[0.8125rem] transition-opacity", active != null && active !== i && "opacity-45")}
            style={{ background: `color-mix(in oklab, ${tone(p.ci)} ${active === i ? 22 : 12}%, transparent)` }}
          >
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: tone(p.ci) }} />
              {p.name}
            </span>
            <span className="tabular-nums">
              <span className="font-[600]">{p.ci.toFixed(2)}</span> <span className="text-muted-foreground">{verdict(p.ci)}</span>
            </span>
          </div>
        ))}
        {iso.doseA && iso.doseB && (
          <div className="px-1 pt-1 text-[0.75rem] text-muted-foreground tabular-nums">
            {`Alone: ${drugA} ${fmt(iso.doseA)}${fa}, ${drugB} ${fmt(iso.doseB)}${fa}`}
          </div>
        )}
        {meanCi != null && <div className="px-1 text-[0.75rem] text-muted-foreground tabular-nums">{`Mean index ${meanCi.toFixed(2)}`}</div>}
      </div>
    </div>
  )
}

export { Isobologram, type IsobologramProps }
