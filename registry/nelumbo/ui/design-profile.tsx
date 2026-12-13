"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Design Profile
 *
 * What a sequence design model (ProteinMPNN, LigandMPNN, ESM-IF) would put
 * at each position: the twenty amino acids down, the positions across, each
 * cell as strong as its probability.
 *
 * - Amino acids grouped by kind (hydrophobic, special, polar, charged) in
 *   rounded bands with a gap between, named down the right.
 * - The native residue as a dot in its cell, so where the model agrees with
 *   nature and where it would change it reads at once; above, the native
 *   sequence and the model's top choice, the differences in orange (a tick
 *   per change when the columns are too narrow for letters).
 * - `fixed` positions (kept as given) dimmed. Long chains scroll across;
 *   pointing at a column lists its likeliest residues, and `selectable`
 *   walks the positions with the arrows and `onActiveChange` gets them.
 *
 *   <DesignProfile probs={meanProbs} native="MKT…" numbers={numbers} />
 *
 * Helpers: `profileFrom` (frequencies from designed sequences, when the
 * model's own probabilities are not kept), `topChoice`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type ProfileFocus = { index: number; number: number; native?: string; top: { aa: string; p: number }[] } | null

/** ProteinMPNN's order. */
export const MPNN_ALPHABET = "ACDEFGHIKLMNPQRSTVWY"
const GROUPS: { name: string; letters: string }[] = [
  { name: "Hydrophobic", letters: "AVILMFWYC" },
  { name: "Special", letters: "GP" },
  { name: "Polar", letters: "STNQH" },
  { name: "Charged", letters: "DEKR" },
]

/** Per-position frequencies of each amino acid across aligned sequences, in `alphabet` order. */
export function profileFrom(sequences: string[], alphabet = MPNN_ALPHABET) {
  const n = Math.max(0, ...sequences.map((s) => s.length))
  return Array.from({ length: n }, (_, i) => {
    const row = new Array<number>(alphabet.length).fill(0)
    let t = 0
    for (const s of sequences) {
      const k = alphabet.indexOf((s[i] ?? "").toUpperCase())
      if (k >= 0) {
        row[k]++
        t++
      }
    }
    return row.map((v) => (t ? v / t : 0))
  })
}

/** The likeliest letter at each position. */
export function topChoice(probs: number[][], alphabet = MPNN_ALPHABET) {
  return probs.map((r) => alphabet[r.reduce((b, v, k) => (v > r[b] ? k : b), 0)]).join("")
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

type DesignProfileProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Positions × letters, each row summing to 1, in `alphabet` order. */
  probs: number[][]
  alphabet?: string
  /** The native (or starting) sequence, a dot in its cells. */
  native?: string
  /** Residue numbers. Default 1, 2, … */
  numbers?: number[]
  /** Indices of positions kept as given, dimmed. */
  fixed?: number[]
  color?: Color
  /** A column's width in px at least; the profile scrolls past the width. Default 6. */
  cellWidth?: number
  /** A row's height in px. Default 12. */
  cellHeight?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: ProfileFocus) => void
}

const LETTERS_H = 42
const RIGHT = 34
const GROUP_GAP = 5

function DesignProfile({
  probs,
  alphabet = MPNN_ALPHABET,
  native,
  numbers,
  fixed = [],
  color = "blue",
  cellWidth = 6,
  cellHeight = 12,
  legend = true,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: DesignProfileProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const scroller = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = React.useState(0)
  const [scroll, setScroll] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const n = probs.length
  const avail = Math.max(1, width - RIGHT)
  const cw = Math.max(cellWidth, avail / Math.max(1, n))
  const W = cw * n
  // rows: the groups in order, a gap between
  const rows = React.useMemo(() => {
    const out: { aa: string; k: number; y: number; g: number }[] = []
    let y = LETTERS_H
    GROUPS.forEach((g, gi) => {
      for (const aa of g.letters) {
        const k = alphabet.indexOf(aa)
        if (k >= 0) {
          out.push({ aa, k, y, g: gi })
          y += cellHeight
        }
      }
      y += GROUP_GAP
    })
    return out
  }, [alphabet, cellHeight])
  const H = rows.length ? rows[rows.length - 1].y + cellHeight + 4 : LETTERS_H
  const rowOf = React.useMemo(() => new Map(rows.map((r) => [r.aa, r])), [rows])
  const fixedSet = React.useMemo(() => new Set(fixed), [fixed])
  const top = React.useMemo(() => topChoice(probs, alphabet), [probs, alphabet])

  const hue = `var(--${color})`
  const specs = React.useMemo(
    () => [
      "var(--surface-container)",
      `color-mix(in oklab, var(--${color}-container) 80%, var(--surface-container))`,
      `color-mix(in oklab, ${hue} 55%, var(--${color}-container))`,
      hue,
    ],
    [hue, color],
  )
  const rgb = useResolved(wrap, specs)

  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || rgb.length !== specs.length) return
    const dpr = window.devicePixelRatio || 1
    cv.width = Math.round(W * dpr)
    cv.height = Math.round(H * dpr)
    const ctx = cv.getContext("2d")!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    const lut = Array.from({ length: 65 }, (_, k) => {
      const t = (k / 64) * (rgb.length - 1)
      const a = Math.min(rgb.length - 2, Math.floor(t))
      const u = t - a
      const c = rgb[a].map((v, q) => Math.round(v + (rgb[a + 1][q] - v) * u))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    })
    // each group a rounded band; probabilities on a square-root scale so a 5% choice still shows
    GROUPS.forEach((_, gi) => {
      const rs = rows.filter((r) => r.g === gi)
      if (!rs.length) return
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(0, rs[0].y, W, rs.length * cellHeight, Math.min(8, cellHeight * 0.8))
      ctx.clip()
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = fixedSet.has(i) ? 0.35 : 1
        for (const r of rs) {
          ctx.fillStyle = lut[Math.round(Math.sqrt(Math.max(0, Math.min(1, probs[i][r.k] ?? 0))) * 64)]
          ctx.fillRect(i * cw, r.y, cw + 0.5, cellHeight + 0.5)
        }
      }
      ctx.restore()
    })
    ctx.globalAlpha = 1
  }, [probs, rows, rgb, specs.length, width, W, H, cw, cellHeight, n, fixedSet])

  const num = (i: number) => numbers?.[i] ?? i + 1

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): ProfileFocus => {
    if (i == null || !probs[i]) return null
    const t = probs[i]
      .map((p, k) => ({ aa: alphabet[k], p }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 4)
    return { index: i, number: num(i), native: native?.[i], top: t }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, probs])
  // keep the keyboard's column in view
  React.useEffect(() => {
    const sc = scroller.current
    if (!sc || active == null || hover != null) return
    const x = active * cw
    if (x < sc.scrollLeft + 20) sc.scrollLeft = x - 20
    else if (x > sc.scrollLeft + sc.clientWidth - 40) sc.scrollLeft = x - sc.clientWidth + 40
  }, [active, hover, cw])

  const at = (ev: React.PointerEvent) => {
    const sc = scroller.current!
    const r = sc.getBoundingClientRect()
    const i = Math.floor((ev.clientX - r.left + sc.scrollLeft) / cw)
    return i >= 0 && i < n && ev.clientX - r.left < sc.clientWidth ? i : null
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

  const step = [5, 10, 20, 25, 50, 100].find((s) => s * cw >= 40) ?? 200
  const showLetters = cw >= 9
  const agree = native ? [...top].filter((c, i) => c === native[i]).length / Math.max(1, n) : NaN
  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<ProfileFocus>) => `${fo.native ?? ""}${fo.number}  ${fo.top.map((t) => `${t.aa} ${Math.round(t.p * 100)}%`).join("  ")}`
  const label = ariaLabel ?? `Design profile of ${n} positions${native ? `; the model's top choice is the native residue at ${Math.round(agree * 100)}%` : ""}`
  const fo = focusOf(active)
  const pillW = fo ? say(fo).length * 6.6 + 20 : 0
  const pillX = fo ? Math.max(0, Math.min((fo.index + 1) * cw - scroll + 10, width - RIGHT - pillW)) : 0

  return (
    <div data-slot="design-profile" className={cn("grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full min-w-0 select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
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
        <div className="flex">
          <div ref={scroller} onScroll={(ev) => setScroll(ev.currentTarget.scrollLeft)} className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden pb-1 [scrollbar-width:thin]">
            <div className="relative" style={{ width: W, height: H }}>
              <canvas ref={canvas} aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ width: W, height: H }} />
              <svg width={W} height={H} aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible">
                {Array.from({ length: n }, (_, i) =>
                  num(i) % step === 0 ? (
                    <text key={i} x={(i + 0.5) * cw} y={10} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                      {num(i)}
                    </text>
                  ) : null,
                )}
                {native &&
                  Array.from({ length: n }, (_, i) => {
                    const differs = top[i] !== native[i]
                    if (showLetters)
                      return (
                        <g key={i}>
                          <text x={(i + 0.5) * cw} y={25} textAnchor="middle" className="fill-muted-foreground font-mono text-[0.625rem]">
                            {native[i]}
                          </text>
                          <text
                            x={(i + 0.5) * cw}
                            y={36}
                            textAnchor="middle"
                            className="font-mono text-[0.625rem] font-[700]"
                            fill={differs ? "var(--orange)" : "var(--foreground)"}
                          >
                            {top[i]}
                          </text>
                        </g>
                      )
                    // narrow: a tick where the model would change the native residue
                    return differs ? (
                      <rect
                        key={i}
                        x={i * cw + cw * 0.2}
                        y={22}
                        width={Math.max(1.5, cw * 0.6)}
                        height={10}
                        rx={Math.max(0.75, cw * 0.3)}
                        fill="color-mix(in oklab, var(--orange) 75%, var(--background))"
                      />
                    ) : null
                  })}
                {native &&
                  native.split("").map((aa, i) => {
                    const r = rowOf.get(aa)
                    if (!r) return null
                    return <circle key={i} cx={(i + 0.5) * cw} cy={r.y + cellHeight / 2} r={Math.max(1.6, Math.min(cw, cellHeight) * 0.28)} fill="var(--foreground)" />
                  })}
                {active != null && (
                  <rect
                    x={active * cw - 1}
                    y={LETTERS_H - 3}
                    width={cw + 2}
                    height={H - LETTERS_H + 2}
                    rx={Math.min(4, cw / 2 + 1)}
                    fill="none"
                    stroke="var(--foreground)"
                    strokeWidth={2}
                  />
                )}
              </svg>
            </div>
          </div>
          <svg width={RIGHT} height={H} aria-hidden className="shrink-0">
            {native && !showLetters && (
              <text x={10} y={27} dy="0.35em" className="fill-muted-foreground text-[0.6875rem] font-[520]">
                Δ
              </text>
            )}
            {native && showLetters && (
              <>
                <text x={8} y={25} className="fill-muted-foreground text-[0.625rem] font-[520]">
                  Nat
                </text>
                <text x={8} y={36} className="fill-muted-foreground text-[0.625rem] font-[520]">
                  Top
                </text>
              </>
            )}
            {rows.map((r) => (
              <text key={r.aa} x={10} y={r.y + cellHeight / 2} dy="0.35em" className="fill-muted-foreground font-mono text-[0.625rem] font-[600]">
                {r.aa}
              </text>
            ))}
          </svg>
        </div>
        <div className="relative h-[22px]">
          {fo && (
            <div
              className="pointer-events-none absolute top-0 flex h-[22px] items-center whitespace-pre rounded-full bg-inverse-surface px-2.5 text-[0.75rem] font-[620] tabular-nums text-inverse-foreground"
              style={{ left: pillX }}
              aria-hidden
            >
              {say(fo)}
            </div>
          )}
        </div>
      </div>
      {legend && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.75rem] text-muted-foreground">
          <div className="grid w-44 gap-1" aria-hidden>
            <div className="h-2.5 rounded-full" style={{ background: `linear-gradient(in oklab to right, ${specs.join(", ")})` }} />
            <div className="flex justify-between tabular-nums">
              <span>0</span>
              <span>25%</span>
              <span>100%</span>
            </div>
          </div>
          <span className="text-foreground" aria-hidden>
            Probability
          </span>
          {native && (
            <div className="flex flex-wrap gap-1.5" role="list" aria-label="Native">
              <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
                <span className="size-2 rounded-full bg-foreground" />
                Native
              </span>
              <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-foreground">
                Top choice is native <span className="tabular-nums text-muted-foreground">{Math.round(agree * 100)}%</span>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export { DesignProfile, type DesignProfileProps }
