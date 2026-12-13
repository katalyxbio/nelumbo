"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo PAE Plot
 *
 * The predicted aligned error of a structure prediction (AlphaFold,
 * ColabFold, Boltz, OpenFold): for every pair of residues, how far off the
 * second is expected to be, in Å, when the model is aligned on the first.
 *
 * - The matrix on a canvas, on a ramp from the plot's color (confident, a
 *   low error) to the surface (a high one), to `max` Å.
 * - `chains` part it into blocks, a rounded block per pair of chains with a
 *   gap between, the chains named in pills above; the mean error between
 *   two chains (`paeInteraction`, what binder design screens on) in chips
 *   beneath. `domains` are outlined along the diagonal.
 * - Pointing at a cell names both residues and the error; `selectable`
 *   walks the cells with the arrows and `onActiveChange` gets them.
 *
 *   <PAEPlot pae={pae} chains={[{ id: "A", length: 120 }, { id: "B", length: 64 }]} />
 *
 * Helpers: `paeInteraction` (the mean of both off-diagonal blocks of two
 * chains), `paeBlock` (the mean error of any block).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type PAEChain = { id: string; length: number; /** First residue's number. Default 1. */ start?: number }
export type PAEDomain = { start: number; end: number; label?: string }
export type PAEFocus = { i: number; j: number; aligned: string; scored: string; error: number } | null

/** The mean of rows `a` (aligned on) by columns `b` (scored), each a [start, end) range of indices. */
export function paeBlock(pae: number[][], a: [number, number], b: [number, number]) {
  let s = 0
  let n = 0
  for (let i = a[0]; i < a[1]; i++)
    for (let j = b[0]; j < b[1]; j++)
      if (pae[i]?.[j] != null) {
        s += pae[i][j]
        n++
      }
  return n ? s / n : NaN
}

/** The mean error between two chains, both ways: the interaction PAE binder screens rank by (lower is better). */
export function paeInteraction(pae: number[][], chains: PAEChain[], a: string, b: string) {
  const range = (id: string): [number, number] => {
    let o = 0
    for (const c of chains) {
      if (c.id === id) return [o, o + c.length]
      o += c.length
    }
    return [0, 0]
  }
  const ra = range(a)
  const rb = range(b)
  return (paeBlock(pae, ra, rb) + paeBlock(pae, rb, ra)) / 2
}

function useResolved(ref: React.RefObject<HTMLElement | null>, specs: string[]) {
  // canvas does not read CSS variables: paint each color through a probe and read the pixel back, again when the theme changes
  const [colors, setColors] = React.useState<number[][]>([])
  const key = specs.join("|")
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const probe = document.createElement("span")
    probe.style.display = "none"
    el.appendChild(probe)
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    const run = () =>
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
        }),
      )
    run()
    const mo = new MutationObserver(run)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    return () => {
      mo.disconnect()
      probe.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return colors
}

type PAEPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** n × n, in Å: row i aligned on, column j scored. */
  pae: number[][]
  /** In order, lengths summing to n. Default one chain. */
  chains?: PAEChain[]
  /** Indices [start, end) outlined along the diagonal. */
  domains?: PAEDomain[]
  /** The top of the ramp, in Å. Default 30 (AlphaFold's own cap is 31.75). */
  max?: number
  color?: Color
  /** Chips with each pair of chains' interaction PAE. Default true when there are several chains. */
  interactions?: boolean
  /** The matrix's side at most, in px. Default 460. */
  size?: number
  selectable?: boolean
  onActiveChange?: (focus: PAEFocus) => void
}

const AX = { t: 34, r: 40 }
const GAP = 4

function PAEPlot({
  pae,
  chains,
  domains = [],
  max = 30,
  color = "green",
  interactions,
  size = 460,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: PAEPlotProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const n = pae.length
  const ch = React.useMemo<(PAEChain & { o: number })[]>(() => {
    const list = chains?.length ? chains : [{ id: "A", length: n }]
    let o = 0
    return list.map((c) => {
      const r = { ...c, o }
      o += c.length
      return r
    })
  }, [chains, n])
  const gaps = ch.length - 1
  const S = Math.max(140, Math.min(size, width) - AX.r - 8)
  const cell = (S - gaps * GAP) / Math.max(1, n)
  const ox = Math.max(0, (width - S - AX.r) / 2)
  const oy = AX.t
  const height = oy + S + 8
  // a residue's position along an axis, the gaps between chains added
  const chainAt = React.useCallback(
    (i: number) => {
      let k = 0
      while (k < ch.length - 1 && i >= ch[k + 1].o) k++
      return k
    },
    [ch],
  )
  const pos = React.useCallback((i: number) => i * cell + chainAt(Math.min(n - 1, Math.max(0, Math.floor(i)))) * GAP, [cell, chainAt, n])
  const index = (p: number) => {
    // undo pos: find the chain whose span holds p
    for (let k = ch.length - 1; k >= 0; k--) {
      const s = ch[k].o * cell + k * GAP
      if (p >= s) {
        const i = ch[k].o + Math.floor((p - s) / cell)
        return i < ch[k].o + ch[k].length ? i : null
      }
    }
    return null
  }

  const hue = `var(--${color})`
  const specs = React.useMemo(
    () => [
      hue,
      `color-mix(in oklab, ${hue} 45%, var(--${color}-container))`,
      `color-mix(in oklab, var(--${color}-container) 55%, var(--surface-container))`,
      "var(--surface-container)",
    ],
    [hue, color],
  )
  const rgb = useResolved(wrap, specs)

  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || rgb.length !== specs.length) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(S * dpr)
    cv.height = Math.round(S * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, S, S)
    // a 64-step ramp through the stops
    const lut = Array.from({ length: 65 }, (_, k) => {
      const t = (k / 64) * (rgb.length - 1)
      const a = Math.min(rgb.length - 2, Math.floor(t))
      const u = t - a
      const c = rgb[a].map((v, q) => Math.round(v + (rgb[a + 1][q] - v) * u))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    })
    for (let a = 0; a < ch.length; a++)
      for (let b = 0; b < ch.length; b++) {
        const x0 = ch[b].o * cell + b * GAP
        const y0 = ch[a].o * cell + a * GAP
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(x0, y0, ch[b].length * cell, ch[a].length * cell, Math.min(10, (Math.min(ch[a].length, ch[b].length) * cell) / 3))
        ctx.clip()
        for (let i = ch[a].o; i < ch[a].o + ch[a].length; i++)
          for (let j = ch[b].o; j < ch[b].o + ch[b].length; j++) {
            const v = pae[i]?.[j] ?? max
            ctx.fillStyle = lut[Math.round(Math.max(0, Math.min(1, v / max)) * 64)]
            ctx.fillRect(x0 + (j - ch[b].o) * cell, y0 + (i - ch[a].o) * cell, cell + 0.6, cell + 0.6)
          }
        ctx.restore()
      }
  }, [pae, rgb, specs.length, width, S, cell, ch, max])

  // ---- focus
  const nameOf = React.useCallback(
    (i: number) => {
      const c = ch[chainAt(i)]
      return `${ch.length > 1 ? c.id : ""}${i - c.o + (c.start ?? 1)}`
    },
    [ch, chainAt],
  )
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([Math.floor(n / 4), Math.floor((3 * n) / 4)])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (c: [number, number] | null): PAEFocus => (!c || !pae[c[0]] ? null : { i: c[0], j: c[1], aligned: nameOf(c[0]), scored: nameOf(c[1]), error: pae[c[0]][c[1]] })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], pae])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const r = wrap.current!.getBoundingClientRect()
    const j = index(ev.clientX - r.left - ox)
    const i = index(ev.clientY - r.top - oy)
    return i == null || j == null ? null : [i, j]
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(n - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "ArrowDown") i = Math.min(n - 1, i + 1)
    else if (ev.key === "ArrowUp") i = Math.max(0, i - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([i, j])
    setSelected([i, j])
  }

  // ---- ticks: residue numbers within each chain, along the top and down the right
  const ticks = React.useMemo(() => {
    const out: { i: number; t: number }[] = []
    for (const c of ch) {
      const px = c.length * cell
      const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find((s) => (c.length / s) * 44 < px) ?? 2000
      const first = c.start ?? 1
      for (let t = Math.ceil(first / step) * step; t < first + c.length; t += step) if (t - first >= step * 0.4 || ch.length === 1) out.push({ i: c.o + t - first, t })
    }
    return out
  }, [ch, cell])

  const pairs = React.useMemo(() => {
    const out: { a: string; b: string; v: number }[] = []
    for (let a = 0; a < ch.length; a++) for (let b = a + 1; b < ch.length; b++) out.push({ a: ch[a].id, b: ch[b].id, v: paeInteraction(pae, ch, ch[a].id, ch[b].id) })
    return out
  }, [pae, ch])
  const showPairs = interactions ?? ch.length > 1

  const f = focusOf(selected ?? (focused ? cursor : null))
  const label =
    ariaLabel ??
    `Predicted aligned error of ${n} residues${ch.length > 1 ? ` in ${ch.length} chains` : ""}${pairs.length ? `; interaction PAE ${pairs.map((p) => `${p.a}–${p.b} ${p.v.toFixed(1)} Å`).join(", ")}` : ""}`
  const fmt = (v: number) => `${v.toFixed(1)} Å`

  return (
    <div data-slot="pae-plot" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemin": 0,
              "aria-valuemax": n * n - 1,
              "aria-valuenow": f ? f.i * n + f.j : 0,
              "aria-valuetext": f ? `aligned on ${f.aligned}, ${f.scored} off by ${fmt(f.error)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const c = at(ev)
                setSelected(c)
                if (c) setCursor(c)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <>
            <canvas ref={canvas} aria-hidden className="pointer-events-none absolute" style={{ left: ox, top: oy, width: S, height: S }} />
            <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
              {/* chains named above their columns, when there are several */}
              {ch.length > 1 &&
                ch.map((c, k) => {
                  const x = ox + c.o * cell + k * GAP + (c.length * cell) / 2
                  const w = Math.max(28, c.id.length * 7 + 18)
                  return (
                    <g key={c.id}>
                      <rect x={x - w / 2} y={2} width={w} height={20} rx={10} fill="var(--surface-container-high)" />
                      <text x={x} y={12} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620]">
                        {c.id}
                      </text>
                    </g>
                  )
                })}
              {ticks.map(({ i, t }) => (
                <g key={i}>
                  {ch.length === 1 && (
                    <text x={ox + pos(i) + cell / 2} y={22} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                      {t}
                    </text>
                  )}
                  <text x={ox + S + 10} y={oy + pos(i) + cell / 2} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                    {t}
                  </text>
                </g>
              ))}
              {domains.map((d, k) => {
                const s = Math.max(0, d.start)
                const e = Math.min(n, d.end)
                if (e <= s) return null
                const x = ox + pos(s)
                const w = pos(e - 1) + cell - pos(s)
                return (
                  <g key={k}>
                    <rect x={x} y={oy + pos(s)} width={w} height={w} rx={Math.min(10, w / 4)} fill="none" stroke="var(--foreground)" strokeOpacity={0.85} strokeWidth={2} />
                    {d.label && w > 60 && (
                      <g>
                        <rect x={x + 6} y={oy + pos(s) + w - 26} width={d.label.length * 6.6 + 16} height={20} rx={10} fill="var(--background)" fillOpacity={0.9} />
                        <text
                          x={x + 6 + (d.label.length * 6.6 + 16) / 2}
                          y={oy + pos(s) + w - 16}
                          dy="0.35em"
                          textAnchor="middle"
                          className="fill-foreground text-[0.6875rem] font-[620]"
                        >
                          {d.label}
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}
              {active &&
                (() => {
                  const [i, j] = active
                  const cx = ox + pos(j) + cell / 2
                  const cy = oy + pos(i) + cell / 2
                  const text = `${nameOf(i)} → ${nameOf(j)}  ${fmt(pae[i][j])}`
                  const w = text.length * 6.6 + 18
                  let lx = cx + 12
                  if (lx + w > width - 4) lx = cx - 12 - w
                  const half = Math.max(4, cell / 2 + 2)
                  return (
                    <g>
                      {/* the row aligned on and the column scored, faintly, then the cell */}
                      <rect x={ox} y={cy - Math.max(0.75, cell / 2)} width={S} height={Math.max(1.5, cell)} fill="var(--foreground)" fillOpacity={0.12} />
                      <rect x={cx - Math.max(0.75, cell / 2)} y={oy} width={Math.max(1.5, cell)} height={S} fill="var(--foreground)" fillOpacity={0.12} />
                      <rect x={cx - half} y={cy - half} width={half * 2} height={half * 2} rx={3} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                      <rect x={lx} y={cy - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                      <text x={lx + w / 2} y={cy} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                        {text}
                      </text>
                    </g>
                  )
                })()}
            </svg>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.75rem] text-muted-foreground">
        <div className="grid w-44 gap-1" aria-hidden>
          <div className="h-2.5 rounded-full" style={{ background: `linear-gradient(in oklab to right, ${specs.join(", ")})` }} />
          <div className="flex justify-between tabular-nums">
            <span>0</span>
            <span>{max} Å</span>
          </div>
        </div>
        <span className="text-foreground" aria-hidden>
          Expected position error
        </span>
        {showPairs && pairs.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="list" aria-label="Interaction PAE">
            {pairs.map((p) => (
              <span key={`${p.a}${p.b}`} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
                {p.a}–{p.b}
                <span className="tabular-nums text-muted-foreground">{fmt(p.v)}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export { PAEPlot, type PAEPlotProps }
