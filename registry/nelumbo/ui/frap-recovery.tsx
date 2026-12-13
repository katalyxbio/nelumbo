"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo FRAP Recovery
 *
 * Fluorescence recovery after photobleaching, how fast and how far a
 * labelled molecule moves back into a bleached spot, in the chart family's
 * language:
 *
 * - Each condition's mean recovery as a line in its own hue with a soft band
 *   of ± SEM, normalised so the pre-bleach signal is 1 and the first frame
 *   after the bleach is 0.
 * - The fitted single exponential over it, and at its foot a dot at the half
 *   time; the bleach itself a pill on the time axis.
 * - The mobile fraction of each condition in a pill at the right, where its
 *   fit ends (or, when the fit is still far from levelling off, how much
 *   came back by the last frame), and the value axis on the right, no grid.
 * - Pointing at the plot lists every condition's value there; a condition's
 *   chip lights it and pales the rest. `selectable` walks the frames with
 *   the arrows and `onActiveChange` gets the one in focus.
 *
 *   <FrapRecovery groups={[{ name: "Wild type", time, mean, sem, fit: fitFrap(time, mean) }]} />
 *
 * Helpers: `normalizeFrap` (bleached spot, reference and background to a
 * double-normalised, full-scale curve), `fitFrap` (c + A(1 - e^(-t/τ)) by
 * least squares, with the mobile fraction and half time).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["green", "blue", "amber", "pink", "purple", "cyan"]

export type FrapFit = {
  /** Value at the bleach (t = 0). */
  start: number
  /** Recovered amplitude: the fit tends to start + amplitude. */
  amplitude: number
  /** Time constant, s. */
  tau: number
  /** amplitude / (1 - start): the share of the bleached signal that comes back. */
  mobile: number
  /** τ ln 2, s. */
  halfTime: number
}
export type FrapGroup = {
  name: string
  /** Seconds from the bleach: negative before it, 0 at the first frame after. */
  time: number[]
  mean: number[]
  sem?: number[]
  /** Cells averaged. */
  n?: number
  fit?: FrapFit
  color?: Color
}
export type FrapFocus = { index: number; time: number; values: { name: string; mean: number; sem?: number }[] } | null

/**
 * Double normalisation (Phair and Misteli): the bleached spot over the whole
 * reference region, both less the background, divided by its mean before the
 * bleach; then full scale, so the first frame after the bleach is 0 and the
 * pre-bleach level is 1. `bleachIndex` is the first frame after the bleach.
 */
export function normalizeFrap(spot: number[], reference: number[], background: number[], bleachIndex: number) {
  const ratio = spot.map((s, i) => (s - background[i]) / (reference[i] - background[i]))
  const pre = ratio.slice(0, bleachIndex)
  const preMean = pre.reduce((a, b) => a + b, 0) / Math.max(1, pre.length)
  const dn = ratio.map((r) => r / preMean)
  const first = dn[bleachIndex]
  return dn.map((v) => (v - first) / (1 - first))
}

/**
 * Least-squares fit of y = c + A(1 - e^(-t/τ)) to the points at t ≥ 0: for
 * each τ the best c and A are linear, so τ is searched (log grid, then golden
 * section) and c and A solved at each step.
 */
export function fitFrap(time: number[], values: number[]): FrapFit {
  const t: number[] = []
  const y: number[] = []
  time.forEach((x, i) => {
    if (x >= 0 && Number.isFinite(values[i])) {
      t.push(x)
      y.push(values[i])
    }
  })
  const solve = (tau: number) => {
    // y = c + A u, u = 1 - e^(-t/τ)
    let su = 0, suu = 0, sy = 0, suy = 0
    const n = t.length
    for (let i = 0; i < n; i++) {
      const u = 1 - Math.exp(-t[i] / tau)
      su += u
      suu += u * u
      sy += y[i]
      suy += u * y[i]
    }
    const det = n * suu - su * su
    const A = det ? (n * suy - su * sy) / det : 0
    const c = (sy - A * su) / n
    let sse = 0
    for (let i = 0; i < n; i++) sse += (y[i] - c - A * (1 - Math.exp(-t[i] / tau))) ** 2
    return { c, A, sse }
  }
  const span = Math.max(...t) || 1
  let best = span
  let bestSse = Infinity
  for (let k = 0; k <= 120; k++) {
    const tau = (span / 200) * 2000 ** (k / 120)
    const s = solve(tau).sse
    if (s < bestSse) {
      bestSse = s
      best = tau
    }
  }
  let lo = best / 1.07
  let hi = best * 1.07
  const g = (Math.sqrt(5) - 1) / 2
  for (let k = 0; k < 60; k++) {
    const a = hi - g * (hi - lo)
    const b = lo + g * (hi - lo)
    if (solve(a).sse < solve(b).sse) hi = b
    else lo = a
  }
  const tau = (lo + hi) / 2
  const { c, A } = solve(tau)
  return { start: c, amplitude: A, tau, mobile: A / (1 - c || 1), halfTime: tau * Math.LN2 }
}

const curve = (f: FrapFit, t: number) => f.start + f.amplitude * (1 - Math.exp(-t / f.tau))

type FrapRecoveryProps = Omit<React.ComponentProps<"div">, "children"> & {
  groups: FrapGroup[]
  height?: number
  /** Draw the ± SEM bands. */
  bands?: boolean
  /** Draw each group's fit and its half time. */
  fits?: boolean
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: FrapFocus) => void
}

function FrapRecovery({
  groups,
  height = 280,
  bands = true,
  fits = true,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: FrapRecoveryProps) {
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

  const colOf = (i: number) => `var(--${groups[i].color ?? HUES[i % HUES.length]})`
  const time = groups[0]?.time ?? []
  const n = time.length
  const t0 = Math.min(...groups.map((g) => g.time[0]))
  const t1 = Math.max(...groups.map((g) => g.time[g.time.length - 1]))
  const pills = fits && groups.some((g) => g.fit)
  const PAD = { l: 4, r: pills ? 132 : 48, t: 26, b: 44 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const lo = Math.min(0, ...groups.flatMap((g) => g.mean.map((v, i) => v - (bands ? g.sem?.[i] ?? 0 : 0))))
  const hi = Math.max(1, ...groups.flatMap((g) => g.mean.map((v, i) => v + (bands ? g.sem?.[i] ?? 0 : 0))))
  const yLo = Math.floor((lo + 0.04) / 0.25) * 0.25
  const yHi = Math.ceil((hi - 0.04) / 0.25) * 0.25
  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * iw
  const y = (v: number) => PAD.t + ih - ((v - yLo) / (yHi - yLo || 1)) * ih

  const [hover, setHover] = React.useState<{ i: number | null; g: number | null } | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeG = hover?.g ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ index: active, time: time[active], values: groups.map((g) => ({ name: g.name, mean: g.mean[active], sem: g.sem?.[active] })) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, groups])

  const nearest = (t: number) => {
    let b = 0
    for (let i = 1; i < n; i++) if (Math.abs(time[i] - t) < Math.abs(time[b] - t)) b = i
    return b
  }
  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l - 4 || mx > PAD.l + iw + 4 || my < PAD.t - 8 || my > PAD.t + ih + 8) return null
    return { i: nearest(t0 + ((mx - PAD.l) / iw) * (t1 - t0)), g: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "PageUp") j = Math.min(n - 1, j + 10)
    else if (ev.key === "PageDown") j = Math.max(0, j - 10)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const tStep = [5, 10, 15, 20, 30, 60, 120, 300].find((s) => (t1 - t0) / s <= 8) ?? 600
  const tTicks: number[] = []
  for (let t = Math.ceil(t0 / tStep) * tStep; t <= t1 + 1e-9; t += tStep) tTicks.push(t)
  const yTicks: number[] = []
  for (let v = yLo; v <= yHi + 1e-9; v += 0.25) yTicks.push(+v.toFixed(2))
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const fmtT = (s: number) => (Math.abs(s) >= 10 ? s.toFixed(0) : s.toFixed(1))
  const label =
    ariaLabel ??
    `FRAP recovery of ${groups.length} conditions: ${groups
      .map((g) => (g.fit ? `${g.name} mobile ${pct(g.fit.mobile)}, half time ${fmtT(g.fit.halfTime)} s` : g.name))
      .join("; ")}`

  // mobile-fraction pills at the right, kept 26 px apart
  const tags = groups
    .map((g, i) => ({ i, want: g.fit ? y(g.fit.start + g.fit.amplitude * (1 - Math.exp(-t1 / g.fit.tau))) : NaN }))
    .filter((p) => Number.isFinite(p.want))
    .sort((a, b) => a.want - b.want)
  const placed: { i: number; y: number }[] = []
  for (const p of tags) {
    const prev = placed[placed.length - 1]
    placed.push({ i: p.i, y: Math.max(PAD.t + 11, prev ? Math.max(p.want, prev.y + 26) : p.want) })
  }
  const over = placed.length ? placed[placed.length - 1].y - (PAD.t + ih - 11) : 0
  if (over > 0) placed.forEach((p) => (p.y -= over))

  return (
    <div data-slot="frap-recovery" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": Math.max(0, n - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `${fmtT(time[active])} s: ${groups.map((g) => `${g.name} ${g.mean[active].toFixed(2)}`).join(", ")}` : label,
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
              Recovery (pre-bleach = 1)
            </text>
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {String(v)}
              </text>
            ))}
            {[0, 1].map((v) => (
              <line key={v} x1={PAD.l} x2={PAD.l + iw} y1={y(v)} y2={y(v)} stroke="var(--outline-variant)" strokeDasharray={v ? "3 4" : undefined} />
            ))}
            {groups.map((g, gi) => {
              const dim = activeG != null && activeG !== gi
              const pts = g.time.map((t, i) => [x(t), g.mean[i]] as const)
              // the line breaks across the bleach, where no frames were taken
              const post = g.time.findIndex((t) => t >= 0)
              const seg = (a: number, b: number, f: (i: number) => number) =>
                pts
                  .slice(a, b)
                  .map(([px], k) => `${k ? "L" : "M"}${px.toFixed(1)} ${y(f(a + k)).toFixed(1)}`)
                  .join("")
              const parts = post > 0 ? [[0, post], [post, pts.length]] : [[0, pts.length]]
              return (
                <g key={g.name} opacity={dim ? 0.2 : 1}>
                  {bands &&
                    g.sem &&
                    parts.map(([a, b]) => {
                      const up = seg(a, b, (i) => g.mean[i] + g.sem![i])
                      const down = pts
                        .slice(a, b)
                        .map(([px], k) => [px, y(g.mean[a + k] - g.sem![a + k])] as const)
                        .reverse()
                        .map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`)
                        .join("")
                      return <path key={a} d={`${up}${down}Z`} fill={`color-mix(in oklab, ${colOf(gi)} 20%, transparent)`} />
                    })}
                  {parts.map(([a, b]) => (
                    <path key={a} d={seg(a, b, (i) => g.mean[i])} fill="none" stroke={colOf(gi)} strokeWidth={fits && g.fit ? 1.25 : 1.75} strokeLinejoin="round" />
                  ))}
                  {fits &&
                    g.fit &&
                    (() => {
                      const f = g.fit
                      const d = Array.from({ length: 81 }, (_, k) => {
                        const t = (t1 * k) / 80
                        return `${k ? "L" : "M"}${x(t).toFixed(1)} ${y(curve(f, t)).toFixed(1)}`
                      }).join("")
                      const th = f.halfTime
                      return (
                        <g>
                          <path d={d} fill="none" stroke="var(--background)" strokeWidth={5} strokeOpacity={0.7} strokeLinecap="round" />
                          <path d={d} fill="none" stroke={colOf(gi)} strokeWidth={2.5} strokeLinecap="round" />
                          {th <= t1 && (
                            <g>
                              <line x1={x(th)} x2={x(th)} y1={y(curve(f, th))} y2={y(yLo)} stroke={colOf(gi)} strokeDasharray="2 3" strokeOpacity={0.7} />
                              <circle cx={x(th)} cy={y(curve(f, th))} r={4.5} fill={colOf(gi)} stroke="var(--background)" strokeWidth={1.5} />
                            </g>
                          )}
                        </g>
                      )
                    })()}
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(yLo)} y2={y(yLo)} stroke="var(--outline)" />
            {tTicks.map((t) => (
              <g key={t} display={t === 0 && t0 < 0 ? "none" : undefined}>
                <line x1={x(t)} x2={x(t)} y1={y(yLo)} y2={y(yLo) + 5} stroke="var(--outline)" />
                <text x={x(t)} y={y(yLo) + 19} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(yLo) + 38} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Time after bleach (s)
            </text>
            {t0 < 0 && (
              <g>
                <line x1={x(0)} x2={x(0)} y1={PAD.t} y2={y(yLo)} stroke="var(--outline)" strokeDasharray="2 3" />
                <rect x={Math.max(PAD.l, x(0) - 26)} y={y(yLo) + 8} width={52} height={20} rx={10} fill="var(--inverse-surface)" />
                <text x={Math.max(PAD.l, x(0) - 26) + 26} y={y(yLo) + 18} dy="0.35em" textAnchor="middle" className="text-[0.6875rem] font-[600]" fill="var(--inverse-foreground)">
                  Bleach
                </text>
              </g>
            )}
            {fits &&
              placed.map((p) => {
                const g = groups[p.i]
                const dim = activeG != null && activeG !== p.i
                return (
                  <g key={g.name} opacity={dim ? 0.3 : 1}>
                    <rect x={PAD.l + iw + 44} y={p.y - 11} width={84} height={22} rx={11} fill={`color-mix(in oklab, ${colOf(p.i)} 18%, var(--background))`} />
                    <text x={PAD.l + iw + 86} y={p.y} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[600] tabular-nums">
                      {g.fit!.tau > t1 ? `${pct(curve(g.fit!, t1))} so far` : `${pct(g.fit!.mobile)} mobile`}
                    </text>
                  </g>
                )
              })}
            {active != null &&
              (() => {
                const cx = x(time[active])
                const tw = Math.max(170, Math.max(...groups.map((g) => g.name.length)) * 7 + 100)
                const th = 30 + groups.length * 20
                const tx = cx + 14 + tw > width ? cx - 14 - tw : cx + 14
                const ty = PAD.t + 26
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(yLo)} stroke="var(--outline)" />
                    {groups.map((g, gi) => (
                      <circle key={g.name} cx={x(g.time[active])} cy={y(g.mean[active])} r={4} fill={colOf(gi)} stroke="var(--background)" strokeWidth={1.5} />
                    ))}
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${fmtT(time[active])} s`}
                    </text>
                    {groups.map((g, k) => (
                      <g key={g.name}>
                        <circle cx={tx + 17} cy={ty + 38 + k * 20} r={4} fill={colOf(k)} />
                        <text x={tx + 28} y={ty + 38 + k * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {g.name}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + k * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                          {g.mean[active].toFixed(2)}
                          {g.sem ? ` ± ${g.sem[active].toFixed(2)}` : ""}
                        </text>
                      </g>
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
              key={g.name}
              onPointerEnter={() => setHover({ i: null, g: i })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeG != null && activeG !== i && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${colOf(i)} ${activeG === i ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: colOf(i) }} />
              {g.name}
              {g.n != null && <span className="text-muted-foreground tabular-nums">{`n ${g.n}`}</span>}
              {g.fit && <span className="text-muted-foreground tabular-nums">{g.fit.halfTime <= t1 ? `t½ ${fmtT(g.fit.halfTime)} s` : "t½ past the run"}</span>}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { FrapRecovery, type FrapRecoveryProps }
