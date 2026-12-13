"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Thermal Shift
 *
 * A differential scanning fluorimetry (DSF, thermal shift) run: dye
 * fluorescence against temperature for each condition, its first
 * derivative beneath, and the melting temperature of each read off the
 * derivative's peak, the way Protein Thermal Shift and DSFworld do:
 *
 * - Curves are 2.5px lines ramped in one hue across the conditions, in
 *   order (a ligand's concentrations from low to high); `normalize` scales
 *   each to its own minimum and maximum so the shapes compare.
 * - `meltingTemperature` smooths the derivative over five points and
 *   finds its highest peak, refined by a parabola through it and its two
 *   neighbours. A dotted line marks each Tm in both panels; give `range`
 *   to look for it in one transition only.
 * - Chips name each condition and its Tm; with `reference` (a condition's
 *   name) they give the shift ΔTm from it. Pointing at a chip lights its
 *   curve; pointing at the plot names the nearest curve and its value.
 *   `selectable` makes the plot one keyboard stop where ↑ ↓ pick a curve
 *   and ← → walk it; `onActiveChange` gets it.
 *
 *   <ThermalShift curves={[{ name: "Apo", points: [[25, 2388], [26, 2377], …] }]} reference="Apo" />
 *
 * Helpers: `meltingTemperature`, `derivative`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type MeltCurve = { name: string; points: [number, number][] }
export type ThermalFocus = { name: string; temperature: number; value: number; tm: number } | null

/** First derivative by central differences, smoothed by a moving average of `window` points. */
export function derivative(points: [number, number][], window = 5): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0])
  const d: [number, number][] = p.map(([t], i) => {
    const a = p[Math.max(0, i - 1)]
    const b = p[Math.min(p.length - 1, i + 1)]
    return [t, (b[1] - a[1]) / (b[0] - a[0] || 1)]
  })
  const h = Math.floor(window / 2)
  return d.map(([t], i) => {
    let s = 0
    let n = 0
    for (let j = Math.max(0, i - h); j <= Math.min(d.length - 1, i + h); j++) {
      s += d[j][1]
      n++
    }
    return [t, s / n]
  })
}

/** The temperature of the derivative's highest peak, refined by a parabola; within `range` if given. */
export function meltingTemperature(points: [number, number][], range?: [number, number]) {
  const d = derivative(points)
  let best = -1
  d.forEach(([t, v], i) => {
    if (i === 0 || i === d.length - 1) return
    if (range && (t < range[0] || t > range[1])) return
    if (best < 0 || v > d[best][1]) best = i
  })
  if (best < 0) return NaN
  const [t0, y0] = d[best - 1]
  const [t1, y1] = d[best]
  const [t2, y2] = d[best + 1]
  const den = y0 - 2 * y1 + y2
  const shift = den !== 0 ? (0.5 * (y0 - y2)) / den : 0
  return t1 + shift * ((t2 - t0) / 2)
}

type ThermalShiftProps = Omit<React.ComponentProps<"div">, "children"> & {
  curves: MeltCurve[]
  /** Scale each curve to its own range. Default true. */
  normalize?: boolean
  /** Draw the derivative panel. Default true. */
  showDerivative?: boolean
  /** Where to look for Tm, °C. */
  range?: [number, number]
  /** The condition ΔTm is measured from. */
  reference?: string
  color?: Color
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: ThermalFocus) => void
}

const PAD = { l: 8, r: 52, t: 30, b: 40 }
const GAP = 22

function niceStep(span: number, n: number) {
  const raw = span / n || 1
  const p = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= raw) ?? 10) * p
}

function ThermalShift({
  curves,
  normalize = true,
  showDerivative = true,
  range,
  reference,
  color = "orange",
  height = 440,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: ThermalShiftProps) {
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

  const shown = React.useMemo(
    () =>
      curves.map((c) => {
        const p = [...c.points].sort((a, b) => a[0] - b[0])
        if (!normalize) return p
        const lo = Math.min(...p.map((q) => q[1]))
        const hi = Math.max(...p.map((q) => q[1]))
        return p.map(([t, v]) => [t, (v - lo) / (hi - lo || 1)] as [number, number])
      }),
    [curves, normalize],
  )
  const derivs = React.useMemo(() => shown.map((p) => derivative(p)), [shown])
  const tms = React.useMemo(() => curves.map((c) => meltingTemperature(c.points, range)), [curves, range])
  const refIndex = reference == null ? -1 : curves.findIndex((c) => c.name === reference)
  const rank = (k: number) => k / Math.max(1, curves.length - 1)
  const colorOf = (k: number) => `color-mix(in oklab, var(--${color}) ${Math.round(35 + 65 * rank(k))}%, var(--${color}-container))`

  const all = shown.flat()
  const t0 = Math.min(...all.map((p) => p[0]))
  const t1 = Math.max(...all.map((p) => p[0]))
  const fLo = Math.min(...all.map((p) => p[1]))
  const fHi = Math.max(...all.map((p) => p[1]))
  const fStep = niceStep(fHi - fLo, 4)
  const fMin = Math.floor(fLo / fStep) * fStep
  const fMax = Math.ceil(fHi / fStep) * fStep
  const ds = derivs.flat().map((p) => p[1])
  const dHi = Math.max(0, ...ds)
  const dLo = Math.min(0, ...ds)
  const dStep = niceStep(dHi - dLo, 3)
  const dMin = Math.floor(dLo / dStep) * dStep
  const dMax = Math.ceil(dHi / dStep) * dStep

  const inner = height - PAD.t - PAD.b
  const top = showDerivative ? Math.round((inner - GAP) * 0.6) : inner
  const bottom = showDerivative ? inner - GAP - top : 0
  const y0b = PAD.t + top + GAP
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const sx = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * iw
  const sy = (v: number) => PAD.t + top - ((v - fMin) / (fMax - fMin || 1)) * top
  const dy = (v: number) => y0b + bottom - ((v - dMin) / (dMax - dMin || 1)) * bottom

  type Id = [number, number]
  const [hover, setHover] = React.useState<Id | null>(null)
  const [hoverCurve, setHoverCurve] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState<Id>([0, Math.floor((shown[0]?.length ?? 1) / 2)])
  const [selected, setSelected] = React.useState<Id | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const lit = hoverCurve ?? active?.[0] ?? null
  const focusOf = (a: Id | null): ThermalFocus => {
    if (!a) return null
    const [t, v] = curves[a[0]].points.slice().sort((p, q) => p[0] - q[0])[a[1]]
    return { name: curves[a[0]].name, temperature: t, value: v, tm: tms[a[0]] }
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
    if (mx < PAD.l - 4 || mx > width - PAD.r + 4) return null
    const inDeriv = showDerivative && my > y0b - GAP / 2
    let best: Id | null = null
    let bd = 26
    shown.forEach((p, k) => {
      let i = 0
      p.forEach((q, j) => {
        if (Math.abs(sx(q[0]) - mx) < Math.abs(sx(p[i][0]) - mx)) i = j
      })
      const y = inDeriv ? dy(derivs[k][i][1]) : sy(p[i][1])
      const d = Math.abs(y - my)
      if (d < bd) {
        bd = d
        best = [k, i]
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const [k, i] = cursor
    const n = shown[k].length
    let next: Id = cursor
    if (ev.key === "ArrowRight") next = [k, Math.min(n - 1, i + 1)]
    else if (ev.key === "ArrowLeft") next = [k, Math.max(0, i - 1)]
    else if (ev.key === "ArrowUp") next = [Math.min(curves.length - 1, k + 1), Math.min(shown[Math.min(curves.length - 1, k + 1)].length - 1, i)]
    else if (ev.key === "ArrowDown") next = [Math.max(0, k - 1), Math.min(shown[Math.max(0, k - 1)].length - 1, i)]
    else if (ev.key === "Home") next = [k, 0]
    else if (ev.key === "End") next = [k, n - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const path = (pts: [number, number][], y: (v: number) => number) => pts.map(([t, v], i) => `${i ? "L" : "M"}${sx(t).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  const tStep = niceStep(t1 - t0, 7)
  const tTicks: number[] = []
  for (let t = Math.ceil(t0 / tStep) * tStep; t <= t1 + 1e-9; t += tStep) tTicks.push(+t.toPrecision(6))
  const fTicks: number[] = []
  for (let v = fMin; v <= fMax + 1e-9; v += fStep) fTicks.push(+v.toPrecision(6))
  const f = focusOf(selectable && focused ? cursor : selected)
  const fmtT = (t: number) => (Number.isFinite(t) ? t.toFixed(1) : "–")
  const delta = (k: number) => (refIndex >= 0 && k !== refIndex ? tms[k] - tms[refIndex] : null)
  const aria =
    ariaLabel ?? `Thermal shift of ${curves.length} conditions: ${curves.map((c, k) => `${c.name} Tm ${fmtT(tms[k])} °C`).join(", ")}`
  const fmtY = (v: number) => (Math.abs(v) >= 1000 ? `${+(v / 1000).toPrecision(3)}k` : `${+v.toPrecision(3)}`)

  return (
    <div data-slot="thermal-shift" className={cn("grid w-full gap-4", className)} {...props}>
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
              role: "application",
              tabIndex: 0,
              "aria-roledescription": "thermal shift plot",
              "aria-label": aria,
              "aria-description": f ? `${f.name} at ${f.temperature} °C: ${f.value}` : undefined,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a) setCursor(a)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {normalize ? "Fluorescence (normalised)" : "Fluorescence (RFU)"}
            </text>
            {fTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {fmtY(t)}
              </text>
            ))}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(fMin)} y2={sy(fMin)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {showDerivative && (
              <g>
                <text x={PAD.l} y={y0b - 6} className="fill-muted-foreground text-[0.75rem] font-[520]">
                  dF/dT
                </text>
                <line x1={PAD.l} x2={width - PAD.r} y1={dy(0)} y2={dy(0)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />
              </g>
            )}
            {(showDerivative ? [y0b + bottom] : [sy(fMin)]).map((yb) => (
              <g key={yb}>
                {tTicks.map((t) => (
                  <g key={t}>
                    <line x1={sx(t)} x2={sx(t)} y1={yb + 6} y2={yb + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                    <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                      {t}
                    </text>
                  </g>
                ))}
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Temperature (°C)
            </text>
            {curves.map((c, k) => {
              const on = lit == null || lit === k
              const tm = tms[k]
              return (
                <g key={c.name} opacity={on ? 1 : 0.22}>
                  {Number.isFinite(tm) && on && lit != null && (
                    <line
                      x1={sx(tm)}
                      x2={sx(tm)}
                      y1={PAD.t}
                      y2={showDerivative ? y0b + bottom : sy(fMin)}
                      stroke={colorOf(k)}
                      strokeWidth={2}
                      strokeDasharray="0 5"
                      strokeLinecap="round"
                    />
                  )}
                  <path d={path(shown[k], sy)} fill="none" stroke={colorOf(k)} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  {showDerivative && <path d={path(derivs[k], dy)} fill="none" stroke={colorOf(k)} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />}
                  {showDerivative && Number.isFinite(tm) && (
                    <circle
                      cx={sx(tm)}
                      cy={dy(Math.max(...derivs[k].filter(([t]) => Math.abs(t - tm) <= 1).map((p) => p[1])))}
                      r={4}
                      fill="var(--background)"
                      stroke={colorOf(k)}
                      strokeWidth={2}
                    />
                  )}
                </g>
              )
            })}
            {lit != null &&
              Number.isFinite(tms[lit]) &&
              (() => {
                const label = `Tm ${fmtT(tms[lit])} °C`
                const w = label.length * 6.4 + 16
                const x = Math.min(width - PAD.r - w, sx(tms[lit]) + 8)
                return (
                  <g>
                    <rect x={x} y={PAD.t} width={w} height={20} rx={10} fill={`color-mix(in oklab, ${colorOf(lit)} 22%, var(--background))`} />
                    <text x={x + w / 2} y={PAD.t + 10} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                      {label}
                    </text>
                  </g>
                )
              })()}
            {active &&
              (() => {
                const [k, i] = active
                const [t, v] = shown[k][i]
                const x = sx(t)
                const y = sy(v)
                const raw = curves[k].points.slice().sort((p, q) => p[0] - q[0])[i][1]
                const text = `${curves[k].name}  ${t} °C  ${fmtY(raw)}`
                const w = text.length * 6.2 + 20
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={5} fill={colorOf(k)} stroke="var(--background)" strokeWidth={2} />
                    <circle cx={x} cy={y} r={10} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={y - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Conditions">
          {curves.map((c, k) => {
            const d = delta(k)
            return (
              <span
                key={c.name}
                role="listitem"
                onPointerEnter={() => setHoverCurve(k)}
                onPointerLeave={() => setHoverCurve(null)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground tabular-nums transition-colors",
                  lit === k ? "bg-surface-container-high" : "bg-surface-container",
                )}
              >
                <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
                {c.name}
                <span className="text-muted-foreground">
                  Tm {fmtT(tms[k])}
                  {d != null && `, ΔTm ${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}`}
                </span>
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

export { ThermalShift, type ThermalShiftProps }
