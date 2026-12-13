"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo CD Spectrum
 *
 * Far-UV circular dichroism spectra overlaid, the way CD software and
 * PCDDB draw them, with the bands that say which secondary structure is
 * there:
 *
 * - Each spectrum is a 3px line in its hue against wavelength, falling to
 *   the right; zero is a quiet rule. The bands are dotted verticals named
 *   at the top: 222 and 208 nm (the two helix minima), 193 nm (the helix
 *   maximum) and 198 nm (where a disordered chain dips); `bands` changes
 *   them.
 * - Give a spectrum its `structure` (helix, sheet, turn, disorder as
 *   fractions, from DSSP or an analysis such as BeStSel) and its chip shows
 *   it as a segmented bar with the helix and sheet share.
 * - Pointing at the plot puts a rule at that wavelength and names every
 *   spectrum's value there; pointing at a chip lights its spectrum.
 *   `selectable` makes the plot one keyboard stop where ← → step 1 nm and
 *   `onActiveChange` gets the wavelength and the values.
 *
 *   <CdSpectrum series={[{ name: "Myoglobin", points: [[175, -2.1], [176, -1.2], …] }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SecondaryStructure = { helix: number; sheet: number; turn?: number; disorder?: number }
export type CdSeries = { name: string; points: [number, number][]; color?: Color; structure?: SecondaryStructure }
export type CdFocus = { wavelength: number; values: { name: string; value: number | null }[] } | null
export type CdBand = { nm: number; label: string }

type CdSpectrumProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: CdSeries[]
  /** The signal's caption. Default "Δε (M⁻¹ cm⁻¹)". */
  unit?: string
  bands?: CdBand[]
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: CdFocus) => void
}

const HUES: Color[] = ["blue", "orange", "green", "purple", "red", "cyan"]
const PAD = { l: 8, r: 52, t: 48, b: 40 }
const DEFAULT_BANDS: CdBand[] = [
  { nm: 193, label: "193" },
  { nm: 198, label: "198" },
  { nm: 208, label: "208" },
  { nm: 222, label: "222" },
]

function niceStep(span: number, n: number) {
  const raw = span / n || 1
  const p = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= raw) ?? 10) * p
}

/** The value at a wavelength, linear between measured points; null outside the spectrum. */
function valueAt(points: [number, number][], nm: number) {
  const pts = points
  if (!pts.length) return null
  const lo = Math.min(pts[0][0], pts[pts.length - 1][0])
  const hi = Math.max(pts[0][0], pts[pts.length - 1][0])
  if (nm < lo || nm > hi) return null
  for (let i = 1; i < pts.length; i++) {
    const [a, ya] = pts[i - 1]
    const [b, yb] = pts[i]
    if ((nm - a) * (nm - b) <= 0) return a === b ? ya : ya + ((yb - ya) * (nm - a)) / (b - a)
  }
  return null
}

function CdSpectrum({
  series,
  unit = "Δε (M⁻¹ cm⁻¹)",
  bands = DEFAULT_BANDS,
  height = 360,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: CdSpectrumProps) {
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

  const sorted = React.useMemo(() => series.map((s) => ({ ...s, points: [...s.points].sort((a, b) => a[0] - b[0]) })), [series])
  const colorOf = (k: number) => `var(--${series[k].color ?? HUES[k % HUES.length]})`
  const all = sorted.flatMap((s) => s.points)
  const x0 = Math.min(...all.map((p) => p[0]))
  const x1 = Math.max(...all.map((p) => p[0]))
  const yLo = Math.min(0, ...all.map((p) => p[1]))
  const yHi = Math.max(0, ...all.map((p) => p[1]))
  const yStep = niceStep(yHi - yLo, 5)
  const yMin = Math.floor(yLo / yStep) * yStep
  const yMax = Math.ceil(yHi / yStep) * yStep
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const sx = (nm: number) => PAD.l + ((nm - x0) / (x1 - x0 || 1)) * iw
  const sy = (v: number) => PAD.t + ih - ((v - yMin) / (yMax - yMin || 1)) * ih

  const [hover, setHover] = React.useState<number | null>(null)
  const [hoverSeries, setHoverSeries] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(Math.round((x0 + x1) / 2))
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (nm: number | null): CdFocus => (nm == null ? null : { wavelength: nm, values: sorted.map((s) => ({ name: s.name, value: valueAt(s.points, nm) })) })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    if (mx < PAD.l - 4 || mx > width - PAD.r + 4) return null
    return Math.max(x0, Math.min(x1, Math.round(x0 + ((mx - PAD.l) / iw) * (x1 - x0))))
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") next = Math.min(x1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") next = Math.max(x0, cursor - 1)
    else if (ev.key === "PageUp") next = Math.min(x1, cursor + 10)
    else if (ev.key === "PageDown") next = Math.max(x0, cursor - 10)
    else if (ev.key === "Home") next = x0
    else if (ev.key === "End") next = x1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const lit = hoverSeries
  const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join("")
  const xTicks: number[] = []
  for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) xTicks.push(x)
  const yTicks: number[] = []
  for (let y = yMin; y <= yMax + 1e-9; y += yStep) yTicks.push(+y.toPrecision(6))
  const f = focusOf(selected ?? (focused ? cursor : null))
  const aria =
    ariaLabel ??
    `CD spectra of ${series.length} samples, ${x0} to ${x1} nm${series.some((s) => s.structure) ? `: ${series.filter((s) => s.structure).map((s) => `${s.name} ${Math.round(s.structure!.helix * 100)}% helix, ${Math.round(s.structure!.sheet * 100)}% sheet`).join("; ")}` : ""}`
  const pct = (v: number | undefined) => `${Math.round((v ?? 0) * 100)}%`

  return (
    <div data-slot="cd-spectrum" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemin": x0,
              "aria-valuemax": x1,
              "aria-valuenow": cursor,
              "aria-valuetext": f ? `${f.wavelength} nm: ${f.values.map((v) => `${v.name} ${v.value == null ? "none" : v.value.toFixed(2)}`).join(", ")}` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const a = at(ev)
                setSelected(a)
                if (a != null) setCursor(a)
              },
            }
          : { role: "img", "aria-label": aria })}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {unit}
            </text>
            {bands
              .filter((b) => b.nm >= x0 && b.nm <= x1)
              .map((b) => (
                <g key={b.nm}>
                  <line x1={sx(b.nm)} x2={sx(b.nm)} y1={PAD.t - 4} y2={PAD.t + ih} stroke="var(--outline-variant)" strokeWidth={1.5} strokeDasharray="0 4" strokeLinecap="round" />
                  <rect x={sx(b.nm) - 17} y={PAD.t - 22} width={34} height={18} rx={9} fill="var(--surface-container, var(--muted))" />
                  <text x={sx(b.nm)} y={PAD.t - 13} dy="0.35em" textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[620] tabular-nums">
                    {b.label}
                  </text>
                </g>
              ))}
            {yTicks.map((t) => (
              <text key={t} x={width - PAD.r + 14} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {+t.toPrecision(4)}
              </text>
            ))}
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(0)} y2={sy(0)} stroke="var(--outline-variant)" strokeWidth={1.5} strokeLinecap="round" />
            <line x1={PAD.l} x2={width - PAD.r} y1={sy(yMin)} y2={sy(yMin)} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={sy(yMin) + 6} y2={sy(yMin) + 10} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeLinecap="round" />
                <text x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Wavelength (nm)
            </text>
            {active != null && <line x1={sx(active)} x2={sx(active)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--foreground)" strokeOpacity={0.5} strokeWidth={1.5} />}
            {sorted.map((s, k) => (
              <path
                key={s.name}
                d={path(s.points)}
                fill="none"
                stroke={colorOf(k)}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={lit == null || lit === k ? 1 : 0.25}
              />
            ))}
            {active != null &&
              (() => {
                const fo = focusOf(active)!
                const rows = fo.values.map((v, k) => ({ ...v, k })).filter((v) => v.value != null)
                const right = sx(active) < width / 2
                const w = Math.max(...rows.map((r) => r.name.length + r.value!.toFixed(2).length), 6) * 6.6 + 40
                const x = right ? sx(active) + 12 : sx(active) - 12 - w
                const h = 26 + rows.length * 20
                return (
                  <g>
                    {rows.map((r) => (
                      <circle key={r.k} cx={sx(active)} cy={sy(r.value!)} r={5} fill={colorOf(r.k)} stroke="var(--background)" strokeWidth={2} />
                    ))}
                    <rect x={x} y={PAD.t + 4} width={w} height={h} rx={14} fill="var(--inverse-surface)" />
                    <text x={x + 14} y={PAD.t + 20} className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {active} nm
                    </text>
                    {rows.map((r, i) => (
                      <g key={r.k}>
                        <circle cx={x + 18} cy={PAD.t + 39 + i * 20} r={4} fill={colorOf(r.k)} />
                        <text x={x + 28} y={PAD.t + 39 + i * 20} dy="0.35em" className="fill-inverse-foreground text-[0.75rem] font-[520] tabular-nums">
                          {r.name}
                        </text>
                        <text x={x + w - 14} y={PAD.t + 39 + i * 20} dy="0.35em" textAnchor="end" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                          {r.value!.toFixed(2)}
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
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Spectra">
          {series.map((s, k) => (
            <span
              key={s.name}
              role="listitem"
              onPointerEnter={() => setHoverSeries(k)}
              onPointerLeave={() => setHoverSeries(null)}
              className={cn(
                "inline-flex h-7 items-center gap-2 rounded-full px-2.5 text-[0.75rem] text-foreground tabular-nums transition-colors",
                lit === k ? "bg-surface-container-high" : "bg-surface-container",
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
              {s.name}
              {s.structure && (
                <>
                  <span className="flex h-2 w-14 gap-px overflow-hidden rounded-full" aria-hidden>
                    {(["helix", "sheet", "turn", "disorder"] as const).map((key, i) => (
                      <span
                        key={key}
                        style={{
                          width: `${(s.structure![key] ?? 0) * 100}%`,
                          background: `color-mix(in oklab, ${colorOf(k)} ${[100, 62, 34, 16][i]}%, var(--surface-container-highest))`,
                        }}
                      />
                    ))}
                  </span>
                  <span className="text-muted-foreground">
                    α {pct(s.structure.helix)}, β {pct(s.structure.sheet)}
                  </span>
                </>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { CdSpectrum, type CdSpectrumProps }
