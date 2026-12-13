"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Gene Body Coverage
 *
 * Read coverage along the body of genes, from the 5′ end to the 3′ end, a
 * standard check of RNA-seq libraries (RSeQC's geneBody_coverage), in the
 * chart family's language:
 *
 * - A smooth line per sample over 100 percentiles of the gene body, each
 *   scaled to its own maximum, in its group's colour.
 * - Under it, a row per sample: the same profile as a strip shading from
 *   pale to full colour, so a 3′ bias (degraded RNA, poly-A selection of a
 *   fragmented sample) stands out as rows darkening to the right.
 * - Each sample's 3′/5′ ratio at the end of its row.
 * - Pointing at a line or a row lights that sample; `selectable` walks the
 *   samples with the arrows and `onActiveChange` gets the one in focus.
 *
 *   <GeneBodyCoverage samples={[{ name: "S1", coverage: profile }]} />
 *
 * Helpers: `threePrimeBias` (mean coverage of the last fifth over the first).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const HUES: Color[] = ["blue", "red", "green", "amber", "purple", "cyan", "orange", "pink"]

export type CoverageSample = { name: string; coverage: number[]; group?: string }
export type GeneBodyFocus = (CoverageSample & { bias: number }) | null

/** Mean coverage over the 3′-most fifth of the gene body against the 5′-most fifth. */
export function threePrimeBias(coverage: number[]) {
  const n = coverage.length
  const k = Math.max(1, Math.round(n / 5))
  const head = coverage.slice(0, k).reduce((a, b) => a + b, 0) / k
  const tail = coverage.slice(n - k).reduce((a, b) => a + b, 0) / k
  return head ? tail / head : Infinity
}

function smooth(p: [number, number][]) {
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]
    const b = p[i]
    const c = p[i + 1]
    const e = p[Math.min(p.length - 1, i + 2)]
    d += `C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`
  }
  return d
}

type GeneBodyCoverageProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: CoverageSample[]
  colors?: Record<string, Color>
  /** The strips under the lines. Default true. */
  strips?: boolean
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: GeneBodyFocus) => void
}

function GeneBodyCoverage({
  samples,
  colors,
  strips = true,
  height = 220,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: GeneBodyCoverageProps) {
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

  const groups = React.useMemo(() => [...new Set(samples.map((s) => s.group ?? s.name))], [samples])
  const colOf = (s: CoverageSample) => `var(--${colors?.[s.group ?? s.name] ?? HUES[groups.indexOf(s.group ?? s.name) % HUES.length]})`
  const norm = React.useMemo(
    () =>
      samples.map((s) => {
        const m = Math.max(...s.coverage) || 1
        return s.coverage.map((v) => v / m)
      }),
    [samples],
  )
  const bias = samples.map((s) => threePrimeBias(s.coverage))

  // ---- layout
  const nameW = Math.max(...samples.map((s) => s.name.length)) * 6.8 + 14
  const PAD = { l: strips ? nameW : 4, r: 56, t: 24 }
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const lineH = height - PAD.t - 24
  const base = PAD.t + lineH
  const rowH = 14
  const stripTop = base + 30
  const total = strips ? stripTop + samples.length * (rowH + 3) + 4 : base + 26
  const X = (i: number, n: number) => PAD.l + (i / (n - 1)) * iw
  const Y = (v: number) => base - v * (lineH - 6)

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null && samples[active] ? { ...samples[active], bias: bias[active] } : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, samples])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    if (strips && my >= stripTop) {
      const i = Math.floor((my - stripTop) / (rowH + 3))
      return i < samples.length ? i : null
    }
    if (mx < PAD.l || mx > PAD.l + iw || my > base + 4) return null
    // the line nearest the pointer at that percentile
    let best: number | null = null
    let d = 10
    norm.forEach((p, i) => {
      const k = Math.round(((mx - PAD.l) / iw) * (p.length - 1))
      const e = Math.abs(Y(p[k]) - my)
      if (e < d) {
        d = e
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let j = cursor
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") j = Math.min(samples.length - 1, j + 1)
    else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(j)
    setSelected(j)
  }

  const label = ariaLabel ?? `Gene body coverage of ${samples.length} samples, 3′/5′ ratio: ${samples.map((s, i) => `${s.name} ${bias[i].toFixed(2)}`).join(", ")}`
  const order = [...samples.keys()].sort((a, b) => Number(a === active) - Number(b === active))

  return (
    <div data-slot="gene-body-coverage" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, samples.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": active != null && samples[active] ? `${samples[active].name}: 3′/5′ ratio ${bias[active].toFixed(2)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Coverage, scaled
            </text>
            {[1, 0.5, 0].map((v) => (
              <text key={v} x={PAD.l + iw + 10} y={Y(v)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] tabular-nums">
                {v}
              </text>
            ))}
            <rect x={PAD.l} y={base} width={iw} height={1.5} rx={0.75} fill="var(--outline-variant)" />
            {[0, 25, 50, 75, 100].map((p) => (
              <text
                key={p}
                x={PAD.l + (p / 100) * iw}
                y={base + 16}
                textAnchor={p === 0 ? "start" : p === 100 ? "end" : "middle"}
                className="fill-muted-foreground text-[0.6875rem] tabular-nums"
              >
                {p === 0 ? "5′" : p === 100 ? "3′" : `${p}%`}
              </text>
            ))}
            {order.map((i) => {
              const p = norm[i]
              const lit = active === i
              const dim = active != null && !lit
              const col = colOf(samples[i])
              const d = smooth(p.map((v, k) => [X(k, p.length), Y(v)] as [number, number]))
              return (
                <g key={i}>
                  {lit && <path d={d} fill="none" stroke="var(--background)" strokeWidth={6} strokeLinecap="round" />}
                  <path
                    d={d}
                    fill="none"
                    stroke={dim ? `color-mix(in oklab, ${col} 30%, var(--surface-container-high))` : col}
                    strokeWidth={lit ? 3 : 2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )
            })}

            {strips &&
              samples.map((s, i) => {
                const y = stripTop + i * (rowH + 3)
                const p = norm[i]
                const col = colOf(s)
                const lit = active === i
                const dim = active != null && !lit
                const cw = iw / p.length
                return (
                  <g key={s.name} opacity={dim ? 0.45 : 1}>
                    <text
                      x={PAD.l - 10}
                      y={y + rowH / 2}
                      dy="0.35em"
                      textAnchor="end"
                      className={cn("text-[0.6875rem] tabular-nums", lit ? "fill-foreground font-[640]" : "fill-muted-foreground")}
                    >
                      {s.name}
                    </text>
                    <clipPath id={`gbc-${i}`}>
                      <rect x={PAD.l} y={y} width={iw} height={rowH} rx={rowH / 2} />
                    </clipPath>
                    <g clipPath={`url(#gbc-${i})`}>
                      {p.map((v, k) => (
                        <rect
                          key={k}
                          x={PAD.l + k * cw}
                          y={y}
                          width={cw + 0.6}
                          height={rowH}
                          fill={`color-mix(in oklab, ${col} ${Math.round(8 + v * 92)}%, var(--surface-container))`}
                        />
                      ))}
                    </g>
                    <text
                      x={PAD.l + iw + 10}
                      y={y + rowH / 2}
                      dy="0.35em"
                      className={cn("text-[0.6875rem] tabular-nums", bias[i] > 1.5 ? "fill-foreground font-[640]" : "fill-muted-foreground")}
                    >
                      {bias[i].toFixed(2)}
                    </text>
                  </g>
                )
              })}
            {strips && (
              <text x={PAD.l + iw + 10} y={stripTop - 10} className="fill-muted-foreground text-[0.6875rem]">
                3′/5′
              </text>
            )}

            {active != null &&
              samples[active] &&
              (() => {
                const s = samples[active]
                const text = `${s.name}${s.group ? `, ${s.group}` : ""}: 3′/5′ ${bias[active].toFixed(2)}`
                const w = text.length * 6.5 + 18
                const x0 = PAD.l + iw - w
                return (
                  <g>
                    <rect x={x0} y={0} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={x0 + w / 2} y={11} dy="0.35em" textAnchor="middle" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {groups.length > 1 && groups.length < samples.length && (
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g, i) => (
            <span key={g} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="h-1 w-3 rounded-full" style={{ background: `var(--${colors?.[g] ?? HUES[i % HUES.length]})` }} />
              {g}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export { GeneBodyCoverage, type GeneBodyCoverageProps }
