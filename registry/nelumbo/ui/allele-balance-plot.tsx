"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Allele Balance Plot
 *
 * The share of reads that carry the alternate allele at each variant call,
 * the standard check that a variant caller's genotypes are real, in the chart
 * family's language:
 *
 * - Het calls should sit around one half and hom-alt calls near one: each as
 *   a soft area of its own hue, over the binomial curve the same depths would
 *   give by chance (dashed), so the width of a peak is compared with what
 *   sampling alone allows.
 * - The window a het call should fall inside (0.25 to 0.75 by default) is
 *   shaded; a pill says what share of het calls lie outside it.
 * - Calls that a truth set does not confirm are drawn as dots under the
 *   axis, one per call, so a skewed false call stands out from the crowd.
 * - Pointing at the plot reads off the bin; a chip lights its genotype.
 *   `selectable` walks the bins with the arrows and `onActiveChange` gets
 *   the one in focus.
 *
 *   <AlleleBalancePlot calls={[{ alt: 14, ref: 16, hom: false, confirmed: true }]} />
 *
 * Helpers: `alleleBalance` (alt fraction of one call), `binomialBalance` (the
 * expected histogram of a set of depths at a given true fraction).
 */

export type BalanceCall = {
  /** Reads supporting the alternate allele. */
  alt: number
  /** Reads supporting the reference allele. */
  ref: number
  hom?: boolean
  /** False when a truth set does not hold the call; leave out when unknown. */
  confirmed?: boolean
}
export type BalanceFocus = { bin: number; from: number; to: number; het: number; hom: number; expected: number } | null

/** Alt fraction of one call (0 when it has no reads). */
export const alleleBalance = (c: Pick<BalanceCall, "alt" | "ref">) => (c.alt + c.ref ? c.alt / (c.alt + c.ref) : 0)

/** ln n choose k, by log-gamma sums, for the depths real data have. */
const lnFact = (() => {
  const t = [0]
  return (n: number) => {
    for (let i = t.length; i <= n; i++) t[i] = t[i - 1] + Math.log(i)
    return t[n]
  }
})()

/**
 * Expected counts per bin if every call in `depths` drew its reads from an
 * allele present at `p` (0.5 for a het call): each call's binomial pmf is
 * spread over the bins its alt fractions fall in.
 */
export function binomialBalance(depths: number[], p: number, bins: number): number[] {
  const out = new Array(bins).fill(0)
  for (const n of depths) {
    if (n <= 0) continue
    for (let k = 0; k <= n; k++) {
      const pm = Math.exp(lnFact(n) - lnFact(k) - lnFact(n - k) + (k ? k * Math.log(p) : 0) + (n - k ? (n - k) * Math.log(1 - p) : 0))
      out[Math.min(bins - 1, Math.floor((k / n) * bins))] += pm
    }
  }
  return out
}

type AlleleBalancePlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  calls: BalanceCall[]
  /** Bins across 0 to 1. */
  bins?: number
  /** Het calls outside this window are flagged. */
  window?: [number, number]
  /** Draw the binomial expectation. */
  expected?: boolean
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: BalanceFocus) => void
}

const fmtN = (v: number) => Math.round(v).toLocaleString("en-US")

function AlleleBalancePlot({
  calls,
  bins = 50,
  window: win = [0.25, 0.75],
  expected = true,
  height = 260,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: AlleleBalancePlotProps) {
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

  const stats = React.useMemo(() => {
    const het = new Array(bins).fill(0)
    const hom = new Array(bins).fill(0)
    const hetDepths: number[] = []
    const homDepths: number[] = []
    const unconfirmed: { f: number; hom: boolean }[] = []
    let hetOut = 0
    let hetN = 0
    for (const c of calls) {
      const f = alleleBalance(c)
      const b = Math.min(bins - 1, Math.floor(f * bins))
      if (c.hom) {
        hom[b]++
        homDepths.push(c.alt + c.ref)
      } else {
        het[b]++
        hetDepths.push(c.alt + c.ref)
        hetN++
        if (f < win[0] || f > win[1]) hetOut++
      }
      if (c.confirmed === false) unconfirmed.push({ f, hom: !!c.hom })
    }
    return {
      het,
      hom,
      hetExp: expected ? binomialBalance(hetDepths, 0.5, bins) : [],
      homExp: expected ? binomialBalance(homDepths, 0.995, bins) : [],
      unconfirmed,
      hetOut,
      hetN,
      homN: homDepths.length,
    }
  }, [calls, bins, win, expected])

  const PAD = { l: 4, r: 56, t: 26, b: 72 }
  const iw = Math.max(80, width - PAD.l - PAD.r)
  const ih = height
  const total = PAD.t + ih + PAD.b
  const peak = Math.max(1, ...stats.het, ...stats.hom, ...stats.hetExp, ...stats.homExp)
  const mag = 10 ** Math.floor(Math.log10(peak))
  const yStep = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => peak / s <= 5) ?? mag * 10
  const yTop = Math.ceil(peak / yStep) * yStep
  const x = (f: number) => PAD.l + f * iw
  const y = (v: number) => PAD.t + ih - (v / yTop) * ih

  const [hover, setHover] = React.useState<{ i: number | null; g: "het" | "hom" | null } | null>(null)
  const [cursor, setCursor] = React.useState(Math.floor(bins / 2))
  const [selected, setSelected] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover?.i ?? (focused && selectable ? cursor : selected)
  const activeG = hover?.g ?? null
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (active == null) return cb.current?.(null)
    cb.current?.({ bin: active, from: active / bins, to: (active + 1) / bins, het: stats.het[active], hom: stats.hom[active], expected: stats.hetExp[active] ?? 0 })
  }, [active, bins, stats])

  const at = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    if (mx < PAD.l || mx > PAD.l + iw || my < PAD.t - 8 || my > PAD.t + ih + 16) return null
    return { i: Math.max(0, Math.min(bins - 1, Math.floor(((mx - PAD.l) / iw) * bins))), g: null }
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowRight") j = Math.min(bins - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Home") j = 0
    else if (ev.key === "End") j = bins - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x((i + 0.5) / bins).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  const area = (vals: number[]) => `${path(vals)}L${x((bins - 0.5) / bins)} ${y(0)}L${x(0.5 / bins)} ${y(0)}Z`
  const hues = { het: "var(--blue)", hom: "var(--green)" }
  const outShare = stats.hetN ? stats.hetOut / stats.hetN : 0
  const label =
    ariaLabel ??
    `Allele balance of ${calls.length} variant calls: ${stats.hetN} het, ${Math.round(outShare * 1000) / 10}% of them outside ${win[0]} to ${win[1]}; ${stats.homN} hom-alt${stats.unconfirmed.length ? `; ${stats.unconfirmed.length} not in the truth set` : ""}`
  const yTicks: number[] = []
  for (let v = 0; v <= yTop + 1e-9; v += yStep) yTicks.push(v)
  const outTxt = `${(outShare * 100).toFixed(1)}% of het calls outside ${win[0]} to ${win[1]}`

  return (
    <div data-slot="allele-balance-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": bins - 1,
              "aria-valuenow": cursor,
              "aria-valuetext": active != null ? `${(active / bins).toFixed(2)} to ${((active + 1) / bins).toFixed(2)}: ${stats.het[active]} het, ${stats.hom[active]} hom-alt` : label,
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
              Calls
            </text>
            <rect x={x(win[0])} y={PAD.t} width={x(win[1]) - x(win[0])} height={ih} rx={12} fill="color-mix(in oklab, var(--blue) 6%, transparent)" />
            {yTicks.map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {fmtN(v)}
              </text>
            ))}
            {(["het", "hom"] as const).map((g) => {
              const vals = g === "het" ? stats.het : stats.hom
              const exp = g === "het" ? stats.hetExp : stats.homExp
              const dim = activeG != null && activeG !== g
              return (
                <g key={g} opacity={dim ? 0.15 : 1}>
                  <path d={area(vals)} fill={`color-mix(in oklab, ${hues[g]} 24%, transparent)`} />
                  <path d={path(vals)} fill="none" stroke={hues[g]} strokeWidth={2} strokeLinejoin="round" />
                  {expected && <path d={path(exp)} fill="none" stroke={hues[g]} strokeWidth={1.5} strokeDasharray="4 4" opacity={0.9} />}
                </g>
              )
            })}
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(0)} y2={y(0)} stroke="var(--outline)" />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line x1={x(f)} x2={x(f)} y1={y(0)} y2={y(0) + 5} stroke="var(--outline)" />
                <text x={x(f)} y={y(0) + 19} textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"} className="fill-muted-foreground text-[0.75rem] tabular-nums">
                  {f}
                </text>
              </g>
            ))}
            <text x={PAD.l + iw} y={y(0) + 66} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
              Share of reads carrying the alternate allele
            </text>
            {stats.unconfirmed.map((u, k) => (
              <circle key={k} cx={x(u.f)} cy={y(0) + 36} r={4} fill={u.hom ? hues.hom : hues.het} stroke="var(--red)" strokeWidth={1.75} />
            ))}
            {stats.unconfirmed.length > 0 && (
              <text x={PAD.l} y={y(0) + 40} className="fill-muted-foreground text-[0.6875rem]">
                {`${stats.unconfirmed.length} not in the truth set`}
              </text>
            )}
            {(() => {
              const w = outTxt.length * 6.4 + 22
              const c = outShare > 0.1 ? "red" : outShare > 0.03 ? "amber" : "green"
              return (
                <g>
                  <rect x={x(0.5) - w / 2} y={PAD.t + 4} width={w} height={22} rx={11} fill={`color-mix(in oklab, var(--${c}) 18%, var(--background))`} />
                  <text x={x(0.5)} y={PAD.t + 15} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {outTxt}
                  </text>
                </g>
              )
            })()}
            {active != null &&
              (() => {
                const cx = x((active + 0.5) / bins)
                const tw = 208
                const lines: [string, string, string][] = [
                  ["Het", fmtN(stats.het[active]), hues.het],
                  ["Hom-alt", fmtN(stats.hom[active]), hues.hom],
                ]
                if (expected) lines.push(["Het by chance", fmtN(stats.hetExp[active] ?? 0), hues.het])
                const th = 30 + lines.length * 20
                const tx = cx + 14 + tw > PAD.l + iw ? cx - 14 - tw : cx + 14
                const ty = PAD.t + 40
                return (
                  <g>
                    <line x1={cx} x2={cx} y1={PAD.t} y2={y(0)} stroke="var(--outline)" />
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 19} className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {`${(active / bins).toFixed(2)} to ${((active + 1) / bins).toFixed(2)}`}
                    </text>
                    {lines.map(([n, v, c], k) => (
                      <g key={n}>
                        <circle cx={tx + 17} cy={ty + 38 + k * 20} r={4} fill={c} />
                        <text x={tx + 28} y={ty + 38 + k * 20} dy="0.35em" className="text-[0.75rem]" fill="var(--inverse-foreground)">
                          {n}
                        </text>
                        <text x={tx + tw - 12} y={ty + 38 + k * 20} dy="0.35em" textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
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
      {legend && (
        <div className="flex flex-wrap gap-1.5">
          {(["het", "hom"] as const).map((g) => (
            <span
              key={g}
              onPointerEnter={() => setHover({ i: null, g })}
              onPointerLeave={() => setHover(null)}
              className={cn("inline-flex h-7 cursor-default items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] text-foreground transition-opacity", activeG != null && activeG !== g && "opacity-45")}
              style={{ background: `color-mix(in oklab, ${hues[g]} ${activeG === g ? 26 : 14}%, transparent)` }}
            >
              <span className="size-2.5 rounded-full" style={{ background: hues[g] }} />
              {g === "het" ? "Het" : "Hom-alt"}
              <span className="text-muted-foreground tabular-nums">{fmtN(g === "het" ? stats.hetN : stats.homN)}</span>
            </span>
          ))}
          {expected && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
              <span className="w-3.5 border-t-2 border-dashed border-muted-foreground" />
              Expected from sampling alone
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { AlleleBalancePlot, type AlleleBalancePlotProps }
