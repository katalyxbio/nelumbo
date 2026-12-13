"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Diversity Plot
 *
 * A per-sample score (alpha diversity, Shannon, observed taxa, anything with
 * a value per sample) compared across groups:
 *
 * - A column per group in its own hue: a rounded pale pill spanning its
 *   samples, the median as a bar and a dot per sample; the value axis on the right.
 * - A Kruskal–Wallis test across the groups in a chip (`kruskalWallis`,
 *   with the chi-square approximation), and with `pairwise` a Mann–Whitney
 *   U p-value per pair of groups beneath, for the pairs that stand out.
 * - Pointing at a dot names the sample and its value; at a column, the
 *   group's median and range. `selectable` walks the samples with the
 *   arrows and `onActiveChange` gets them.
 *
 *   <DiversityPlot values={shannon} groups={types} ids={samples} label="Shannon" />
 *
 * Helpers: `kruskalWallis`, `mannWhitney`, `quantile`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type DiversityFocus = { id: string; group: string; value: number; groupMedian: number; groupN: number } | null

const HUES: Color[] = ["amber", "pink", "purple", "orange", "cyan", "blue", "green", "red"]

/** The q-quantile (0 to 1) of numbers, interpolated. */
export function quantile(values: number[], q: number) {
  const s = [...values].sort((a, b) => a - b)
  if (!s.length) return NaN
  const p = (s.length - 1) * q
  const lo = Math.floor(p)
  return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (p - lo)
}

function lgamma(x: number): number {
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  x -= 1
  let a = c[0]
  const t = x + 7.5
  for (let i = 1; i < 9; i++) a += c[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}
// the upper regularized incomplete gamma, Q(a, x): the chi-square survival function at 2x with 2a degrees
function gammaQ(a: number, x: number) {
  if (x <= 0) return 1
  if (x < a + 1) {
    let sum = 1 / a
    let term = sum
    for (let n = 1; n < 200; n++) {
      term *= x / (a + n)
      sum += term
      if (Math.abs(term) < Math.abs(sum) * 1e-14) break
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - lgamma(a))
  }
  let b = x + 1 - a
  let c = 1e300
  let d = 1 / b
  let h = d
  for (let i = 1; i < 200; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < 1e-300) d = 1e-300
    c = b + an / c
    if (Math.abs(c) < 1e-300) c = 1e-300
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-14) break
  }
  return Math.exp(-x + a * Math.log(x) - lgamma(a)) * h
}
const normalSf = (z: number) => 0.5 * gammaQ(0.5, (z * z) / 2) * (z >= 0 ? 1 : -1) + (z >= 0 ? 0 : 1)

function ranks(values: number[]) {
  const idx = values.map((_, i) => i).sort((a, b) => values[a] - values[b])
  const r = new Array<number>(values.length)
  let tie = 0
  for (let i = 0; i < idx.length; ) {
    let j = i
    while (j + 1 < idx.length && values[idx[j + 1]] === values[idx[i]]) j++
    const m = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) r[idx[k]] = m
    const t = j - i + 1
    tie += t ** 3 - t
    i = j + 1
  }
  return { r, tie }
}

/** Kruskal–Wallis H across groups of values, with the tie correction and a chi-square p-value. */
export function kruskalWallis(groups: number[][]) {
  const all = groups.flat()
  const n = all.length
  const { r, tie } = ranks(all)
  let o = 0
  let h = 0
  for (const g of groups) {
    const rs = r.slice(o, o + g.length)
    o += g.length
    if (g.length) h += rs.reduce((s, v) => s + v, 0) ** 2 / g.length
  }
  h = (12 / (n * (n + 1))) * h - 3 * (n + 1)
  h /= 1 - tie / (n ** 3 - n || 1)
  const df = groups.filter((g) => g.length).length - 1
  return { H: h, df, p: df > 0 ? gammaQ(df / 2, h / 2) : NaN }
}

/** Mann–Whitney U for two samples: the statistic and a two-sided normal-approximation p-value with tie and continuity corrections. */
export function mannWhitney(a: number[], b: number[]) {
  const all = [...a, ...b]
  const { r, tie } = ranks(all)
  const n1 = a.length
  const n2 = b.length
  const u1 = r.slice(0, n1).reduce((s, v) => s + v, 0) - (n1 * (n1 + 1)) / 2
  const mu = (n1 * n2) / 2
  const n = n1 + n2
  const sd = Math.sqrt(((n1 * n2) / 12) * (n + 1 - tie / (n * (n - 1))))
  const z = sd ? (Math.abs(u1 - mu) - 0.5) / sd : 0
  return { U: Math.min(u1, n1 * n2 - u1), p: Math.min(1, 2 * normalSf(Math.max(0, z))) }
}

const fmtP = (p: number) => (p < 0.001 ? "< 0.001" : p < 0.01 ? p.toFixed(3) : p.toFixed(2))

type DiversityPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  values: number[]
  /** The group of each value. */
  groups: string[]
  /** Sample names. */
  ids?: string[]
  /** The score's name, for the axis. */
  label?: string
  /** Group order and colors. Default: the order found, from a fixed set of hues. */
  order?: string[]
  colors?: Record<string, Color>
  /** Pairwise Mann–Whitney p-values under this are listed. Default 0.05; 0 hides them. */
  pairwise?: number
  /** The axis starts at zero. Default true. */
  zero?: boolean
  /** Height in px. Default 320. */
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: DiversityFocus) => void
}

const PAD = { l: 8, r: 44, t: 30, b: 76 }

function DiversityPlot({
  values,
  groups,
  ids,
  label = "Diversity",
  order,
  colors,
  pairwise = 0.05,
  zero = true,
  height = 320,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: DiversityPlotProps) {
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

  const names = React.useMemo(() => order ?? [...new Set(groups)], [order, groups])
  const members = React.useMemo(() => names.map((g) => values.map((v, i) => [v, i] as [number, number]).filter(([, i]) => groups[i] === g)), [names, values, groups])
  const colorOf = (k: number) => `var(--${colors?.[names[k]] ?? HUES[k % HUES.length]})`
  const stats = React.useMemo(
    () =>
      members.map((m) => {
        const v = m.map(([x]) => x)
        return { n: v.length, med: quantile(v, 0.5), lo: Math.min(...v), hi: Math.max(...v) }
      }),
    [members],
  )

  const [y0, y1] = React.useMemo<[number, number]>(() => {
    const lo = Math.min(...values)
    const hi = Math.max(...values)
    const raw = hi - (zero ? 0 : lo)
    const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => raw / s <= 6) ?? 10000
    return [zero ? 0 : Math.floor(lo / step) * step, Math.ceil(hi / step) * step]
  }, [values, zero])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = Math.max(1, height - PAD.t - PAD.b)
  const colW = iw / names.length
  const sy = (v: number) => PAD.t + ih - ((v - y0) / (y1 - y0)) * ih
  const cx = (k: number) => PAD.l + (k + 0.5) * colW
  const pillW = Math.min(64, colW * 0.62)
  // dots spread inside the column by rank, so equal values do not overlap
  const dx = (k: number, j: number, m: number) => (m <= 1 ? 0 : ((j / (m - 1)) * 2 - 1) * Math.min(pillW / 2 - 8, 4 + m * 3.4))

  const test = React.useMemo(() => kruskalWallis(members.map((m) => m.map(([x]) => x))), [members])
  const pairs = React.useMemo(() => {
    if (!pairwise) return []
    const out: { a: number; b: number; p: number }[] = []
    for (let a = 0; a < names.length; a++)
      for (let b = a + 1; b < names.length; b++) {
        const x = members[a].map(([v]) => v)
        const y = members[b].map(([v]) => v)
        if (x.length < 2 || y.length < 2) continue
        const { p } = mannWhitney(x, y)
        if (p < pairwise) out.push({ a, b, p })
      }
    return out.sort((p, q) => p.p - q.p)
  }, [members, names, pairwise])

  // ---- focus
  const flat = React.useMemo(() => members.flatMap((m, k) => m.map(([, i]) => [k, i] as [number, number])), [members])
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): DiversityFocus => {
    if (i == null || values[i] == null) return null
    const k = names.indexOf(groups[i])
    return { id: ids?.[i] ?? `Sample ${i + 1}`, group: groups[i], value: values[i], groupMedian: stats[k]?.med, groupN: stats[k]?.n }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, values])

  const pos = (i: number) => {
    const k = names.indexOf(groups[i])
    const m = members[k]
    const order = [...m].sort((p, q) => p[0] - q[0]).map(([, id]) => id)
    return [cx(k) + dx(k, order.indexOf(i), m.length), sy(values[i])] as [number, number]
  }
  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: number | null = null
    let bd = 14 * 14
    values.forEach((_, i) => {
      const [x, y] = pos(i)
      const d = (x - mx) ** 2 + (y - my) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const k = Math.max(
      0,
      flat.findIndex(([, i]) => i === cursor),
    )
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = flat[Math.min(flat.length - 1, k + 1)][1]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = flat[Math.max(0, k - 1)][1]
    else if (ev.key === "Home") next = flat[0][1]
    else if (ev.key === "End") next = flat[flat.length - 1][1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const yStep = (y1 - y0) / 5
  const yTicks = Array.from({ length: 6 }, (_, i) => y0 + yStep * i)
  const dec = yStep >= 1 ? 0 : yStep >= 0.1 ? 1 : 2
  const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(Math.max(dec, Math.abs(v) < 10 ? 1 : 0)))
  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<DiversityFocus>) => `${fo.id}  ${fmt(fo.value)}`
  const aria = ariaLabel ?? `${label} across ${names.length} groups, Kruskal–Wallis p ${fmtP(test.p)}`

  return (
    <div data-slot="diversity-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": flat.length,
              "aria-valuenow": Math.max(1, flat.findIndex(([, i]) => i === cursor) + 1),
              "aria-valuetext": f ? say(f) : aria,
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
            {yTicks.map((t) => (
              <text key={t} x={PAD.l + iw + 12} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {fmt(t)}
              </text>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              {label}
            </text>
            {names.map((g, k) => {
              const s = stats[k]
              if (!s.n) return null
              const on = active == null || groups[active] === g
              return (
                <g key={g} opacity={on ? 1 : 0.4}>
                  {/* the middle half as a rounded pill, the median across it */}
                  <rect
                    x={cx(k) - pillW / 2}
                    y={sy(s.hi) - 9}
                    width={pillW}
                    height={Math.max(18, sy(s.lo) - sy(s.hi) + 18)}
                    rx={Math.min(14, pillW / 2)}
                    fill={`color-mix(in oklab, ${colorOf(k)} 18%, var(--background))`}
                  />
                  <rect x={cx(k) - pillW / 2 + 5} y={sy(s.med) - 1.75} width={pillW - 10} height={3.5} rx={1.75} fill={colorOf(k)} />
                  {g.split(/ (?=\()/).map((line, li) => (
                    <text key={li} x={cx(k)} y={height - PAD.b + 22 + li * 14} textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620]">
                      {line}
                    </text>
                  ))}
                  <text
                    x={cx(k)}
                    y={height - PAD.b + 37 + (g.split(/ (?=\()/).length - 1) * 14}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[0.6875rem] tabular-nums"
                  >
                    n = {s.n}
                  </text>
                </g>
              )
            })}
            {values.map((_, i) => {
              const k = names.indexOf(groups[i])
              if (k < 0) return null
              const [x, y] = pos(i)
              const on = active == null || groups[active] === groups[i]
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={active === i ? 5.5 : 4}
                  fill={colorOf(k)}
                  opacity={on ? 1 : 0.4}
                  stroke={active === i ? "var(--background)" : "none"}
                  strokeWidth={2}
                />
              )
            })}
            {active != null &&
              values[active] != null &&
              (() => {
                const [x, y] = pos(active)
                const fo = focusOf(active)!
                const text = `${say(fo)}  ·  median ${fmt(fo.groupMedian)}`
                const w = text.length * 6.5 + 18
                let lx = x + 14
                if (lx + w > width - 4) lx = x - 14 - w
                return (
                  <g>
                    <circle cx={x} cy={y} r={9} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    <rect x={lx} y={Math.max(14, y - 24) - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text
                      x={lx + w / 2}
                      y={Math.max(14, y - 24)}
                      dy="0.35em"
                      textAnchor="middle"
                      className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums"
                      xmlSpace="preserve"
                    >
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Tests">
          <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground">
            Kruskal–Wallis <span className="tabular-nums">p {fmtP(test.p)}</span>
          </span>
          {pairs.slice(0, 5).map((p) => (
            <span key={`${p.a}-${p.b}`} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: colorOf(p.a) }} />
              <span className="size-2.5 rounded-full" style={{ background: colorOf(p.b) }} />
              {names[p.a]} – {names[p.b]}
              <span className="tabular-nums text-muted-foreground">p {fmtP(p.p)}</span>
            </span>
          ))}
          {pairs.length > 5 && (
            <span role="listitem" className="inline-flex h-7 items-center rounded-full px-2.5 text-[0.75rem] text-muted-foreground">
              +{pairs.length - 5} more
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { DiversityPlot, type DiversityPlotProps }
