"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Frequency Spectrum
 *
 * The site frequency spectrum: how many variants are carried once, twice,
 * and so on, in the chart family's language:
 *
 * - Pill bars, one per class and series, side by side, a share of each
 *   series' sites (or counts) on a value axis on the right without grid.
 * - Up to `exact` classes each get a column; past it they are binned on a
 *   log scale (singletons, doubletons, 3–5, 6–10, …), which is where a
 *   spectrum's shape is.
 * - `neutral` draws what a constant-size population under no selection
 *   would give (θ/i, folded where the spectrum is) as a line of dots,
 *   so an excess of rare variants (growth, purifying selection) reads as
 *   bars above it.
 * - Each series is named with its Tajima's D; pointing at a class lights
 *   its bars and names each share; `selectable` makes it one keyboard
 *   stop.
 *
 *   <FrequencySpectrum n={200} series={[{ name: "Synonymous", sfs: syn }, { name: "Missense", sfs: mis }]} />
 *
 * Helpers: `siteFrequencySpectrum` (from allele counts), `tajimasD`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SpectrumSeries = {
  name: string
  /** Sites per allele count: sfs[i] is the number carried i times, i from 1 (sfs[0] is ignored). */
  sfs: ArrayLike<number>
  color?: Color
}
export type SpectrumFocus = { label: string; from: number; to: number; values: { name: string; sites: number; share: number }[] } | null

/** Sites per derived (or minor, when folded) allele count, from each site's count of the allele among n chromosomes. */
export function siteFrequencySpectrum(counts: ArrayLike<number>, n: number, folded = false) {
  const top = folded ? Math.floor(n / 2) : n - 1
  const sfs = new Array(top + 1).fill(0)
  for (let k = 0; k < counts.length; k++) {
    let c = Math.round(counts[k])
    if (folded) c = Math.min(c, n - c)
    if (c >= 1 && c <= top) sfs[c]++
  }
  return sfs
}

/** Tajima's D from an unfolded spectrum (or folded: then θπ is computed on minor counts, which is the same). */
export function tajimasD(sfs: ArrayLike<number>, n: number) {
  let S = 0
  let pi = 0
  for (let i = 1; i < sfs.length; i++) {
    S += sfs[i]
    pi += sfs[i] * i * (n - i)
  }
  if (S === 0 || n < 4) return 0
  pi /= (n * (n - 1)) / 2
  let a1 = 0
  let a2 = 0
  for (let i = 1; i < n; i++) {
    a1 += 1 / i
    a2 += 1 / (i * i)
  }
  const b1 = (n + 1) / (3 * (n - 1))
  const b2 = (2 * (n * n + n + 3)) / (9 * n * (n - 1))
  const c1 = b1 - 1 / a1
  const c2 = b2 - (n + 2) / (a1 * n) + a2 / (a1 * a1)
  const e1 = c1 / a1
  const e2 = c2 / (a1 * a1 + a2)
  return (pi - S / a1) / Math.sqrt(e1 * S + e2 * S * (S - 1))
}

type FrequencySpectrumProps = Omit<React.ComponentProps<"div">, "children"> & {
  series: SpectrumSeries[]
  /** Chromosomes sampled (twice the people, for a diploid). */
  n: number
  /** The spectrum counts minor alleles, so it stops at n / 2. Default false. */
  folded?: boolean
  /** Shares of each series' sites, or counts. Default "share". */
  scale?: "share" | "count"
  /** Classes shown one by one up to this many; binned past it. Default 20. */
  exact?: number
  /** The neutral expectation as dots. Default true. */
  neutral?: boolean
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: SpectrumFocus) => void
}

const ORDER: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

function binsFor(top: number, exact: number) {
  if (top <= exact) return Array.from({ length: top }, (_, i) => [i + 1, i + 1] as [number, number])
  const edges = [1, 2, 3, 6, 11, 21, 51, 101, 201, 501, 1001, 2001, 5001, 10001, 20001, 50001, 100001]
  const out: [number, number][] = []
  for (let k = 0; k < edges.length && edges[k] <= top; k++) out.push([edges[k], Math.min(top, (edges[k + 1] ?? Infinity) - 1)])
  return out
}

function FrequencySpectrum({
  series,
  n,
  folded = false,
  scale = "share",
  exact = 20,
  neutral = true,
  height = 260,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: FrequencySpectrumProps) {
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

  const top = folded ? Math.floor(n / 2) : n - 1
  const bins = React.useMemo(() => binsFor(top, exact), [top, exact])
  const ss = series.map((s, k) => ({ ...s, color: s.color ?? ORDER[k % ORDER.length] }))
  const data = React.useMemo(
    () =>
      ss.map((s) => {
        let total = 0
        for (let i = 1; i < Math.min(s.sfs.length, top + 1); i++) total += s.sfs[i]
        const sites = bins.map(([a, b]) => {
          let v = 0
          for (let i = a; i <= b && i < s.sfs.length; i++) v += s.sfs[i]
          return v
        })
        return { sites, total, d: tajimasD(s.sfs, n) }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, bins, n, top]
  )
  // the neutral expectation, as a share of sites per bin: 1/i, or 1/i + 1/(n-i) folded
  const expected = React.useMemo(() => {
    const w = (i: number) => (folded ? (1 / i + 1 / (n - i)) / (i === n - i ? 2 : 1) : 1 / i)
    let sum = 0
    for (let i = 1; i <= top; i++) sum += w(i)
    return bins.map(([a, b]) => {
      let v = 0
      for (let i = a; i <= b; i++) v += w(i)
      return v / sum
    })
  }, [bins, folded, n, top])

  const val = (k: number, j: number) => (scale === "share" ? data[k].sites[j] / (data[k].total || 1) : data[k].sites[j])
  const vmax = Math.max(1e-9, ...ss.flatMap((_, k) => bins.map((__, j) => val(k, j))), ...(neutral && scale === "share" ? expected : []))
  const nice = (() => {
    const raw = vmax / 5
    const p = 10 ** Math.floor(Math.log10(raw))
    const m = raw / p
    const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p
    return { step, max: Math.ceil(vmax / step) * step }
  })()

  const PAD = { l: 4, r: 48, t: 26, b: 44 }
  const iw = Math.max(10, width - PAD.l - PAD.r)
  const ih = height
  const bw = iw / bins.length
  const inner = Math.min(bw * 0.78, ss.length * 22)
  const barW = Math.max(2, inner / ss.length - (ss.length > 1 ? 2 : 0))
  const y = (v: number) => PAD.t + ih - (v / nice.max) * ih
  const cx = (j: number) => PAD.l + (j + 0.5) * bw
  const labelOf = ([a, b]: [number, number]) => (a === b ? String(a) : b >= top && b - a > 0 && a > 1 ? `${a}+` : `${a}–${b}`)
  const fmt = (v: number) => (scale === "share" ? `${v >= 0.1 ? Math.round(v * 100) : (v * 100).toFixed(1)}%` : v.toLocaleString("en-US"))
  const tick = (v: number) => (scale === "share" ? `${Math.round(v * 1000) / 10}%` : v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (j: number | null): SpectrumFocus =>
    j == null || !bins[j] ? null : { label: labelOf(bins[j]), from: bins[j][0], to: bins[j][1], values: ss.map((s, k) => ({ name: s.name, sites: data[k].sites[j], share: data[k].sites[j] / (data[k].total || 1) })) }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, data])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const j = Math.floor((ev.clientX - b.left - PAD.l) / bw)
    return j >= 0 && j < bins.length ? j : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(bins.length - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = bins.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `${folded ? "Folded" : "Unfolded"} site frequency spectrum of ${n} chromosomes: ${ss.map((s, k) => `${s.name}, ${data[k].total.toLocaleString("en-US")} sites, singletons ${fmt(val(k, 0))}, Tajima's D ${data[k].d.toFixed(2)}`).join("; ")}`
  // labels under the axis: all when they fit, else every other
  const every = bw >= 26 ? 1 : bw >= 13 ? 2 : 4

  return (
    <div data-slot="frequency-spectrum" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height: PAD.t + ih + PAD.b }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": bins.length - 1,
              "aria-valuenow": f ? cursor : 0,
              "aria-valuetext": f ? `${f.label} copies: ${f.values.map((v) => `${v.name} ${fmt(scale === "share" ? v.share : v.sites)}`).join(", ")}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const j = at(ev)
                setSelected(j)
                if (j != null) setCursor(j)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={PAD.t + ih + PAD.b} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {scale === "share" ? "Share of sites" : "Sites"}
            </text>
            {Array.from({ length: Math.round(nice.max / nice.step) + 1 }, (_, i) => i * nice.step).map((v) => (
              <text key={v} x={PAD.l + iw + 14} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {tick(v)}
              </text>
            ))}
            {active != null && <rect x={PAD.l + active * bw + 1} y={PAD.t - 6} width={bw - 2} height={ih + 12} rx={Math.min(12, bw / 2)} fill="var(--surface-container)" />}

            {bins.map((bin, j) => {
              const x0 = cx(j) - inner / 2
              return (
                <g key={j}>
                  {ss.map((s, k) => {
                    const v = val(k, j)
                    const h = Math.max(0, PAD.t + ih - y(v))
                    const x = x0 + k * (inner / ss.length) + (ss.length > 1 ? 1 : 0)
                    const dim = active != null && active !== j
                    return (
                      <rect
                        key={s.name}
                        x={x}
                        y={PAD.t + ih - Math.max(h, v > 0 ? Math.min(barW, 3) : 0)}
                        width={barW}
                        height={Math.max(h, v > 0 ? Math.min(barW, 3) : 0)}
                        rx={Math.min(barW / 2, 6)}
                        fill={dim ? `color-mix(in oklab, var(--${s.color}) 35%, var(--${s.color}-container))` : `var(--${s.color})`}
                      />
                    )
                  })}
                  {j % every === 0 && (
                    <text x={cx(j)} y={PAD.t + ih + 18} textAnchor="middle" className={cn("text-[0.75rem] font-[520] tabular-nums", active === j ? "fill-foreground" : "fill-muted-foreground")}>
                      {labelOf(bin)}
                    </text>
                  )}
                </g>
              )
            })}
            <text x={PAD.l + iw} y={PAD.t + ih + 36} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              {folded ? "Minor allele count" : "Derived allele count"}
            </text>

            {neutral && scale === "share" && (
              <g>
                <path d={expected.map((e, j) => `${j ? "L" : "M"}${cx(j)},${y(e)}`).join("")} fill="none" stroke="var(--foreground)" strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="1 4" strokeLinecap="round" />
                {expected.map((e, j) => (
                  <circle key={j} cx={cx(j)} cy={y(e)} r={3} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.5} />
                ))}
              </g>
            )}

            {active != null &&
              (() => {
                const lines = ss.map((s, k) => `${s.name} ${fmt(val(k, active))}`)
                const text = `${labelOf(bins[active])} ${bins[active][0] === bins[active][1] && bins[active][0] === 1 ? "copy" : "copies"}: ${lines.join(", ")}`
                const w = text.length * 6.7 + 18
                let lx = cx(active) + bw / 2 + 6
                if (lx + w > width - 4) lx = cx(active) - bw / 2 - 6 - w
                lx = Math.max(0, lx)
                const ly = PAD.t + 8
                return (
                  <g>
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem] text-foreground" aria-hidden>
          {ss.map((s, k) => (
            <span key={s.name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="size-2.5 rounded-full" style={{ background: `var(--${s.color})` }} />
              {s.name}
              <span className="text-muted-foreground tabular-nums">
                {data[k].total.toLocaleString("en-US")} sites, D {data[k].d >= 0 ? "" : "−"}
                {Math.abs(data[k].d).toFixed(2)}
              </span>
            </span>
          ))}
          {neutral && scale === "share" && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="size-2.5 rounded-full border-[1.5px] border-foreground bg-background" />
              Neutral, constant size
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { FrequencySpectrum, type FrequencySpectrumProps }
