"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Feature Map
 *
 * The features of an untargeted LC-MS run laid out as the instrument saw
 * them: retention time across, m/z up, one dot per feature, sized by its
 * intensity and coloured by how it changed between two groups.
 *
 * - A feature past both cut-offs (`foldCutoff` in log2, `pCutoff` in
 *   −log10) is drawn in `down` or `up`; everything else is a pale dot, so
 *   the few that moved stand out of the thousands that didn't. Drawn on a
 *   canvas, since a run has tens of thousands of features.
 * - Named features get a ring; the most intense name of each kind is
 *   written in a pill, placed so pills don't overlap.
 * - Pointing finds the nearest feature: it gets a focus ring and an inverse
 *   pill with m/z, retention time and fold change. `selectable` makes the
 *   map a keyboard stop where the arrows walk the named features in
 *   retention order; `onActiveChange` gets the feature.
 *
 *   <FeatureMap features={[{ rt: 6.55, mz: 534.17, log2fc: -7.6, logp: 14.8, intensity: 5.4, name: "γGlu-Cys(IAN)-Glu" }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type Feature = { rt: number; mz: number; log2fc: number; logp: number; intensity: number; name?: string }
export type FeatureFocus = Feature | null

type FeatureMapProps = Omit<React.ComponentProps<"div">, "children"> & {
  features: Feature[]
  foldCutoff?: number
  pCutoff?: number
  down?: Color
  up?: Color
  groups?: [string, string]
  labels?: number
  height?: number
  selectable?: boolean
  onActiveChange?: (focus: FeatureFocus) => void
}

const PAD = { l: 8, r: 52, t: 28, b: 40 }

function ticksOf(lo: number, hi: number, n: number) {
  const raw = (hi - lo) / n
  const e = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * e).find((s) => s >= raw) ?? 10 * e
  const out: number[] = []
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(Math.round(t * 1000) / 1000)
  return out
}

function FeatureMap({
  features,
  foldCutoff = 1,
  pCutoff = 2,
  down = "blue",
  up = "red",
  groups = ["Group A", "Group B"],
  labels = 8,
  height = 440,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: FeatureMapProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = React.useState(0)
  const [theme, setTheme] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    const mo = new MutationObserver(() => setTheme((t) => t + 1))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [])

  const ext = React.useMemo(() => {
    let r0 = Infinity,
      r1 = -Infinity,
      m0 = Infinity,
      m1 = -Infinity,
      i0 = Infinity,
      i1 = -Infinity
    for (const f of features) {
      r0 = Math.min(r0, f.rt)
      r1 = Math.max(r1, f.rt)
      m0 = Math.min(m0, f.mz)
      m1 = Math.max(m1, f.mz)
      i0 = Math.min(i0, f.intensity)
      i1 = Math.max(i1, f.intensity)
    }
    return { r0: Math.floor(r0), r1: Math.ceil(r1), m0: Math.floor(m0 / 50) * 50, m1: Math.ceil(m1 / 50) * 50, i0, i1 }
  }, [features])
  const iw = Math.max(1, width - PAD.l - PAD.r)
  const ih = height - PAD.t - PAD.b
  const sx = React.useCallback((t: number) => PAD.l + ((t - ext.r0) / (ext.r1 - ext.r0 || 1)) * iw, [ext, iw])
  const sy = React.useCallback((m: number) => PAD.t + ih - ((m - ext.m0) / (ext.m1 - ext.m0 || 1)) * ih, [ext, ih])
  const size = React.useCallback((i: number) => 1.4 + 3.6 * ((i - ext.i0) / (ext.i1 - ext.i0 || 1)) ** 1.5, [ext])
  const kind = React.useCallback((f: Feature) => (f.logp >= pCutoff && Math.abs(f.log2fc) >= foldCutoff ? (f.log2fc < 0 ? -1 : 1) : 0), [pCutoff, foldCutoff])

  const named = React.useMemo(
    () =>
      features
        .map((f, i) => [f, i] as [Feature, number])
        .filter(([f]) => f.name)
        .sort((a, b) => a[0].rt - b[0].rt),
    [features],
  )
  // the most intense feature of each name, for the written labels
  const shown = React.useMemo(() => {
    const best = new Map<string, Feature>()
    for (const [f] of named) if (!best.has(f.name!) || best.get(f.name!)!.intensity < f.intensity) best.set(f.name!, f)
    return [...best.values()].sort((a, b) => b.intensity - a.intensity).slice(0, labels)
  }, [named, labels])

  React.useEffect(() => {
    const c = canvas.current
    if (!c || !width) return
    const dpr = window.devicePixelRatio || 1
    c.width = width * dpr
    c.height = height * dpr
    const ctx = c.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const css = getComputedStyle(c)
    const v = (n: string) => css.getPropertyValue(`--${n}`).trim() || "#888"
    const pale = v("outline-variant")
    const dn = v(down)
    const upc = v(up)
    const order = [...features].sort((a, b) => Math.abs(kind(a)) - Math.abs(kind(b)) || a.intensity - b.intensity)
    for (const f of order) {
      const k = kind(f)
      ctx.globalAlpha = k ? 0.9 : 0.55
      ctx.fillStyle = k < 0 ? dn : k > 0 ? upc : pale
      ctx.beginPath()
      ctx.arc(sx(f.rt), sy(f.mz), size(f.intensity), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = v("foreground")
    ctx.lineWidth = 1.2
    for (const [f] of named) {
      ctx.beginPath()
      ctx.arc(sx(f.rt), sy(f.mz), size(f.intensity) + 2.5, 0, Math.PI * 2)
      ctx.stroke()
    }
  }, [features, named, width, height, sx, sy, size, kind, down, up, theme])

  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (named[cursor]?.[1] ?? null) : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : features[active])
  }, [active, features])

  const nearest = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best = -1
    let bd = 14 * 14
    features.forEach((f, i) => {
      const d = (sx(f.rt) - mx) ** 2 + (sy(f.mz) - my) ** 2
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best < 0 ? null : best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = Math.min(named.length - 1, cursor + 1)
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = named.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(named[next]?.[1] ?? null)
  }

  const counts = React.useMemo(() => {
    let d = 0,
      u = 0
    for (const f of features) {
      const k = kind(f)
      if (k < 0) d++
      else if (k > 0) u++
    }
    return { d, u }
  }, [features, kind])

  // label pills, placed greedily so none overlap
  const pills = React.useMemo(() => {
    const placed: { x: number; y: number; w: number; f: Feature }[] = []
    for (const f of shown) {
      const w = Math.min(180, f.name!.length * 6.2 + 16)
      const x0 = sx(f.rt)
      const y0 = sy(f.mz)
      const tries = [
        [12, -16],
        [-12 - w, -16],
        [12, 16],
        [-12 - w, 16],
        [12, -38],
        [-12 - w, 38],
      ]
      for (const [dx, dy] of tries) {
        const x = Math.max(PAD.l, Math.min(PAD.l + iw - w, x0 + dx))
        const y = y0 + dy
        if (y < PAD.t - 10 || y > PAD.t + ih) continue
        if (placed.every((p) => x + w + 4 < p.x || p.x + p.w + 4 < x || Math.abs(p.y - y) > 22)) {
          placed.push({ x, y, w, f })
          break
        }
      }
    }
    return placed
  }, [shown, sx, sy, iw, ih])

  const xt = ticksOf(ext.r0, ext.r1, 8)
  const yt = ticksOf(ext.m0, ext.m1, 6)
  const fa = active != null ? features[active] : null
  const aria = ariaLabel ?? `${features.length} LC-MS features: ${counts.d} lower and ${counts.u} higher in ${groups[1]} than ${groups[0]}`

  return (
    <div data-slot="feature-map" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height }}
        onPointerMove={(ev) => setHover(nearest(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": aria,
              "aria-valuemin": 0,
              "aria-valuemax": Math.max(0, named.length - 1),
              "aria-valuenow": cursor,
              "aria-valuetext": fa ? `${fa.name ?? "feature"}, m/z ${fa.mz.toFixed(4)} at ${fa.rt.toFixed(2)} min` : aria,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => setSelected(nearest(ev)),
            }
          : { role: "img", "aria-label": aria })}
      >
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0" style={{ width, height }} />
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            <text x={PAD.l + iw + 10} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
              m/z
            </text>
            <line x1={PAD.l} x2={PAD.l + iw} y1={PAD.t + ih + 8} y2={PAD.t + ih + 8} stroke="var(--outline)" strokeWidth={1.5} strokeLinecap="round" />
            {xt.map((t) => (
              <text key={t} x={sx(t)} y={height - 16} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            {yt.map((t) => (
              <text key={t} x={PAD.l + iw + 10} y={sy(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {t}
              </text>
            ))}
            <text x={PAD.l + iw} y={height - 1} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
              Retention time (min)
            </text>
            {pills.map((p) => (
              <g key={p.f.name} opacity={fa && fa !== p.f ? 0.35 : 1}>
                <line
                  x1={sx(p.f.rt)}
                  y1={sy(p.f.mz)}
                  x2={Math.max(p.x + 6, Math.min(p.x + p.w - 6, sx(p.f.rt)))}
                  y2={p.y}
                  stroke="var(--outline)"
                  strokeWidth={1.25}
                  strokeLinecap="round"
                />
                <rect x={p.x} y={p.y - 10} width={p.w} height={20} rx={10} fill="var(--surface-container-high)" />
                <text x={p.x + 8} y={p.y} dy="0.35em" className="fill-foreground text-[0.6875rem] font-[560]">
                  {p.f.name!.length > 27 ? p.f.name!.slice(0, 26) + "…" : p.f.name}
                </text>
              </g>
            ))}
            {fa &&
              (() => {
                const x = sx(fa.rt)
                const y = sy(fa.mz)
                const r = size(fa.intensity) + 4
                const text = `${fa.name ? fa.name + "  " : ""}m/z ${fa.mz.toFixed(4)}, ${fa.rt.toFixed(2)} min, ${fa.log2fc > 0 ? "+" : ""}${fa.log2fc.toFixed(1)} log2`
                const w = Math.min(width - 4, text.length * 6.5 + 20)
                const lx = Math.max(2, Math.min(width - w - 2, x - w / 2))
                const ly = y - r - 18 < 4 ? y + r + 18 : y - r - 18
                return (
                  <g>
                    <circle cx={x} cy={y} r={r} fill="none" stroke="var(--foreground)" strokeWidth={2} />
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
      <div className="flex flex-wrap gap-1.5" role="list" aria-label="Legend">
        {[
          [down, `Lower in ${groups[1]}`, counts.d],
          [up, `Higher in ${groups[1]}`, counts.u],
          ["outline-variant", "Unchanged", features.length - counts.d - counts.u],
        ].map(([c, label, n]) => (
          <span key={label as string} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
            <span className="size-2.5 rounded-full" style={{ background: `var(--${c})` }} />
            {label}
            <span className="tabular-nums text-muted-foreground">{(n as number).toLocaleString("en")}</span>
          </span>
        ))}
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
          <span className="size-3 rounded-full border-[1.5px] border-foreground" />
          named
        </span>
      </div>
    </div>
  )
}

export { FeatureMap, type FeatureMapProps }
