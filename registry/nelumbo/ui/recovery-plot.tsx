"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Recovery Plot
 *
 * How often designed sequences keep the native residue, position by
 * position: the usual check of a sequence design model on a known backbone,
 * and a quick read of where a design run changed a protein.
 *
 * - A rounded bar per position, as tall as the share of designs that kept
 *   the native residue, colored by how buried the position is (core,
 *   boundary, surface), with a smooth running mean over it.
 * - `fixed` positions (kept as given) marked with a dot at the base and left
 *   out of the means.
 * - Chips with the recovery overall and for each burial class: the core is
 *   where recovery should be highest. Pointing at a position names it with
 *   the residues the designs put there; `selectable` walks the positions
 *   with the arrows and `onActiveChange` gets them.
 *
 *   <RecoveryPlot native="MKT…" designs={sequences} burial={classes} />
 *
 * Helpers: `recoveryByPosition`, `burialFromCA` (core, boundary or surface
 * from the count of alpha carbons within 10 Å).
 */

export type Burial = "core" | "boundary" | "surface"
export type RecoveryFocus = { index: number; number: number; native: string; recovery: number; burial?: Burial; counts: { aa: string; n: number }[] } | null

/** The share of designs keeping the native residue at each position, and what they put there. */
export function recoveryByPosition(native: string, designs: string[]) {
  return native.split("").map((aa, i) => {
    const counts = new Map<string, number>()
    for (const s of designs) {
      const c = (s[i] ?? "-").toUpperCase()
      counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    const list = [...counts].map(([a, n]) => ({ aa: a, n })).sort((a, b) => b.n - a.n)
    return { recovery: designs.length ? (counts.get(aa.toUpperCase()) ?? 0) / designs.length : NaN, counts: list }
  })
}

/** Burial from alpha-carbon neighbours within 10 Å: `core` at `coreAt` or more, `surface` at `surfaceAt` or fewer. */
export function burialFromCA(coords: [number, number, number][], coreAt = 21, surfaceAt = 13): Burial[] {
  return coords.map((p, i) => {
    let c = 0
    coords.forEach((q, j) => {
      if (j !== i && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 10) c++
    })
    return c >= coreAt ? "core" : c <= surfaceAt ? "surface" : "boundary"
  })
}

const CLASSES: { burial: Burial; name: string; color: string }[] = [
  { burial: "core", name: "Core", color: "var(--blue)" },
  { burial: "boundary", name: "Boundary", color: "var(--cyan)" },
  { burial: "surface", name: "Surface", color: "var(--amber)" },
]

function smooth(points: [number, number][]) {
  if (points.length < 2) return ""
  let d = `M${points[0][0]},${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    d += `C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`
  }
  return d
}

type RecoveryPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  native: string
  /** Designed sequences, aligned to the native. */
  designs: string[]
  /** Each position's burial; without it bars take `color`. */
  burial?: Burial[]
  numbers?: number[]
  /** Indices of positions kept as given. */
  fixed?: number[]
  /** The running mean's half-width in positions; 0 hides it. Default 5. */
  window?: number
  color?: "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
  legend?: boolean
  /** Height in px. Default 220. */
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: RecoveryFocus) => void
}

const PAD = { l: 4, r: 44, t: 28, b: 30 }

function RecoveryPlot({
  native,
  designs,
  burial,
  numbers,
  fixed = [],
  window: win = 5,
  color = "blue",
  legend = true,
  height = 220,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: RecoveryPlotProps) {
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

  const rec = React.useMemo(() => recoveryByPosition(native, designs), [native, designs])
  const n = rec.length
  const fixedSet = React.useMemo(() => new Set(fixed), [fixed])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const step = iw / Math.max(1, n)
  const ih = height - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (i + 0.5) * step
  const y = (v: number) => PAD.t + ih - Math.max(0, Math.min(1, v)) * ih
  const bw = Math.max(1.5, Math.min(14, step - Math.max(1, step * 0.25)))
  const colorOf = (i: number) => (burial?.[i] ? CLASSES.find((c) => c.burial === burial[i])!.color : `var(--${color})`)
  const num = (i: number) => numbers?.[i] ?? i + 1

  const mean = React.useMemo(() => {
    if (!win) return []
    return rec.map((_, i) => {
      let s = 0
      let w = 0
      for (let k = Math.max(0, i - win * 2); k <= Math.min(n - 1, i + win * 2); k++) {
        if (fixedSet.has(k) || Number.isNaN(rec[k].recovery)) continue
        const g = Math.exp(-(((k - i) / win) ** 2) / 2)
        s += rec[k].recovery * g
        w += g
      }
      return w ? s / w : 0
    })
  }, [rec, win, n, fixedSet])

  const summary = React.useMemo(() => {
    const all = { s: 0, n: 0 }
    const by = new Map<Burial, { s: number; n: number }>(CLASSES.map((c) => [c.burial, { s: 0, n: 0 }]))
    rec.forEach((r, i) => {
      if (fixedSet.has(i)) return
      all.s += r.recovery
      all.n++
      const b = burial?.[i]
      if (b) {
        by.get(b)!.s += r.recovery
        by.get(b)!.n++
      }
    })
    return { all: all.n ? all.s / all.n : NaN, by }
  }, [rec, burial, fixedSet])

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): RecoveryFocus =>
    i == null || !rec[i] ? null : { index: i, number: num(i), native: native[i], recovery: rec[i].recovery, burial: burial?.[i], counts: rec[i].counts }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, rec])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const i = Math.floor((ev.clientX - b.left - PAD.l) / step)
    return i >= 0 && i < n ? i : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let i = cursor
    if (ev.key === "ArrowRight") i = Math.min(n - 1, i + 1)
    else if (ev.key === "ArrowLeft") i = Math.max(0, i - 1)
    else if (ev.key === "PageDown") i = Math.min(n - 1, i + 10)
    else if (ev.key === "PageUp") i = Math.max(0, i - 10)
    else if (ev.key === "Home") i = 0
    else if (ev.key === "End") i = n - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(i)
    setSelected(i)
  }

  const tickStep = [5, 10, 20, 25, 50, 100, 200].find((s) => s * step >= 44) ?? 500
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<RecoveryFocus>) =>
    `${fo.native}${fo.number}  ${pct(fo.recovery)} kept  ${fo.counts
      .slice(0, 3)
      .map((c) => `${c.aa} ${c.n}`)
      .join("  ")}`
  const label =
    ariaLabel ??
    `Native residue kept in ${pct(summary.all)} of positions across ${designs.length} designs${burial ? `: ${CLASSES.map((c) => `${c.name.toLowerCase()} ${pct(summary.by.get(c.burial)!.s / Math.max(1, summary.by.get(c.burial)!.n))}`).join(", ")}` : ""}`

  return (
    <div data-slot="recovery-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": n,
              "aria-valuenow": (f?.index ?? 0) + 1,
              "aria-valuetext": f ? say(f) : label,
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
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {[0.5, 1].map((t) => (
              <line key={t} x1={PAD.l} x2={PAD.l + iw} y1={y(t)} y2={y(t)} stroke="var(--outline-variant)" strokeWidth={2} strokeDasharray="0 6" strokeLinecap="round" />
            ))}
            {[0, 0.5, 1].map((t) => (
              <text key={t} x={PAD.l + iw + 12} y={y(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {pct(t)}
              </text>
            ))}
            <text x={PAD.l} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              Native kept
            </text>
            {Array.from({ length: n }, (_, i) =>
              num(i) % tickStep === 0 ? (
                <text key={i} x={x(i)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                  {num(i)}
                </text>
              ) : null,
            )}

            <g opacity={active != null ? 0.5 : 1}>
              {rec.map((r, i) => {
                if (fixedSet.has(i)) return <circle key={i} cx={x(i)} cy={y(0) - 2} r={Math.max(1.5, Math.min(3, bw / 2))} fill="var(--foreground)" />
                const h = Math.max(bw, y(0) - y(r.recovery))
                return r.recovery > 0 ? (
                  <rect key={i} x={x(i) - bw / 2} y={y(0) - h} width={bw} height={h} rx={bw / 2} fill={colorOf(i)} />
                ) : (
                  <rect key={i} x={x(i) - bw / 2} y={y(0) - bw} width={bw} height={bw} rx={bw / 2} fill="var(--outline-variant)" />
                )
              })}
            </g>
            {mean.length > 1 && (
              <path
                d={smooth(mean.map((v, i) => [x(i), y(v)] as [number, number]))}
                fill="none"
                stroke="var(--foreground)"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {active != null &&
              rec[active] &&
              (() => {
                const cx = x(active)
                const r = rec[active]
                const h = Math.max(bw, y(0) - y(r.recovery))
                const text = say(focusOf(active)!)
                const w = text.length * 6.5 + 18
                let lx = cx + 12
                if (lx + w > width - 4) lx = cx - 12 - w
                const ly = Math.max(12, y(0) - h - 18)
                return (
                  <g>
                    <rect x={cx - bw / 2 - 3} y={y(0) - h - 3} width={bw + 6} height={h + 6} rx={(bw + 6) / 2} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                    {!fixedSet.has(active) && (
                      <rect x={cx - bw / 2} y={y(0) - h} width={bw} height={h} rx={bw / 2} fill={r.recovery > 0 ? colorOf(active) : "var(--outline-variant)"} />
                    )}
                    <rect x={lx} y={ly - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={ly} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Recovery">
          <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container-high px-2.5 text-[0.75rem] font-[600] text-foreground">
            Recovery <span className="tabular-nums">{pct(summary.all)}</span>
          </span>
          {burial &&
            CLASSES.map((c) => {
              const s = summary.by.get(c.burial)!
              return (
                <span key={c.burial} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
                  <span className="size-2.5 rounded-full" style={{ background: c.color }} />
                  {c.name}
                  <span className="tabular-nums text-muted-foreground">{s.n ? pct(s.s / s.n) : "–"}</span>
                </span>
              )
            })}
          {fixed.length > 0 && (
            <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2 rounded-full bg-foreground" />
              Kept as given <span className="tabular-nums text-muted-foreground">{fixed.length}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { RecoveryPlot, type RecoveryPlotProps }
