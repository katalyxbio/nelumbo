"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Antibody Map
 *
 * An antibody's variable domains read along their sequence: frameworks and
 * CDRs, what touches the target, and what might not survive manufacturing.
 *
 * - A row per chain, each residue a rounded cell as strong as its exposure,
 *   under a band per region: frameworks quiet, CDRs in the chain's color and
 *   named.
 * - `contacts` (the paratope) ring their cells and are counted per CDR.
 * - `liabilities` marks the usual sequence motifs — deamidation (NG, NS,
 *   NT), isomerisation (DG, DP), oxidation (M, W), an N-glycosylation site
 *   (N-X-S/T), an unpaired cysteine — in a strip beneath, each named in a
 *   pill, since a CDR liability is what gets a candidate dropped.
 * - Pointing at a residue names it with its region and what it touches;
 *   `selectable` walks the residues with the arrows and `onActiveChange`
 *   gets them.
 *
 *   <AntibodyMap chains={[{ id: "H", sequence, regions, contacts }]} />
 *
 * Helpers: `findLiabilities`, `cdrLengths`.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type AntibodyRegion = { name: string; start: number; end: number }
export type AntibodyChain = {
  id: string
  label?: string
  sequence: string
  /** Index ranges [start, end), in order: FR1, CDR1, FR2, … A name starting "CDR" is drawn as one. */
  regions?: AntibodyRegion[]
  /** Residue numbers (1-based along the sequence) that touch the target. */
  contacts?: number[]
  /** 0 to 1 per residue, how much of its surface is exposed. */
  exposure?: number[]
  /** First residue's number. Default 1. */
  start?: number
  color?: Color
}
export type Liability = { chain: string; index: number; number: number; kind: string; motif: string; inCDR: boolean }
export type AntibodyFocus = { chain: string; index: number; number: number; residue: string; region?: string; contact: boolean; exposure?: number; liabilities: Liability[] } | null

const RULES: { kind: string; re: RegExp; span: number }[] = [
  { kind: "Glycosylation", re: /N[^P][ST]/g, span: 3 },
  { kind: "Deamidation", re: /N[GSTH]/g, span: 2 },
  { kind: "Isomerisation", re: /D[GPST]/g, span: 2 },
  { kind: "Oxidation", re: /[MW]/g, span: 1 },
  { kind: "Cleavage", re: /DP/g, span: 2 },
]

const isCDR = (r: AntibodyRegion) => /^cdr/i.test(r.name)

/** The usual sequence liabilities of a chain, with whether each falls in a CDR. */
export function findLiabilities(chain: AntibodyChain): Liability[] {
  const out: Liability[] = []
  const seq = chain.sequence.toUpperCase()
  const start = chain.start ?? 1
  const inCDR = (i: number, span: number) => (chain.regions ?? []).some((r) => isCDR(r) && i < r.end && i + span > r.start)
  for (const rule of RULES) {
    rule.re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = rule.re.exec(seq))) {
      out.push({ chain: chain.id, index: m.index, number: m.index + start, kind: rule.kind, motif: m[0], inCDR: inCDR(m.index, rule.span) })
      rule.re.lastIndex = m.index + 1
    }
  }
  // an unpaired cysteine: an odd one out, counted across the chain
  const cys = [...seq].map((c, i) => (c === "C" ? i : -1)).filter((i) => i >= 0)
  if (cys.length % 2 === 1)
    out.push({ chain: chain.id, index: cys[cys.length - 1], number: cys[cys.length - 1] + start, kind: "Unpaired cysteine", motif: "C", inCDR: inCDR(cys[cys.length - 1], 1) })
  return out.sort((a, b) => a.index - b.index)
}

/** Each CDR's length, by name. */
export function cdrLengths(chain: AntibodyChain) {
  return (chain.regions ?? []).filter(isCDR).map((r) => ({ name: r.name, length: r.end - r.start }))
}

type AntibodyMapProps = Omit<React.ComponentProps<"div">, "children"> & {
  chains: AntibodyChain[]
  /** Mark sequence liabilities. Default true. */
  liabilities?: boolean
  /** Name liabilities in pills; CDR ones always are. Default "cdr". */
  labels?: "all" | "cdr" | "none"
  /** Chips counting the CDR contacts and the liabilities. Default true. */
  legend?: boolean
  /** A residue cell's height in px. Default 22. */
  cellHeight?: number
  selectable?: boolean
  onActiveChange?: (focus: AntibodyFocus) => void
}

const REGION_H = 18
const LIAB_H = 16
const ROW_GAP = 26
const LABEL_W = 30

function AntibodyMap({
  chains,
  liabilities = true,
  labels = "cdr",
  legend = true,
  cellHeight = 22,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: AntibodyMapProps) {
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

  const longest = Math.max(1, ...chains.map((c) => c.sequence.length))
  const iw = Math.max(1, width - LABEL_W)
  const cw = iw / longest
  const liab = React.useMemo(() => (liabilities ? chains.map((c) => findLiabilities(c)) : chains.map(() => [])), [chains, liabilities])
  const rowH = REGION_H + cellHeight + (liabilities ? LIAB_H : 0)
  const rowY = (k: number) => k * (rowH + ROW_GAP) + 10
  const height = chains.length * (rowH + ROW_GAP) + 10
  const colorOf = (k: number) => `var(--${chains[k].color ?? (k === 0 ? "blue" : "purple")})`
  const num = (k: number, i: number) => i + (chains[k].start ?? 1)
  const regionAt = (k: number, i: number) => chains[k].regions?.find((r) => i >= r.start && i < r.end)
  const contactSet = React.useMemo(() => chains.map((c) => new Set(c.contacts ?? [])), [chains])

  // ---- focus
  const cells = React.useMemo(() => chains.flatMap((c, k) => c.sequence.split("").map((_, i) => [k, i] as [number, number])), [chains])
  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([0, 0])
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (c: [number, number] | null): AntibodyFocus => {
    if (!c || !chains[c[0]]?.sequence[c[1]]) return null
    const [k, i] = c
    return {
      chain: chains[k].id,
      index: i,
      number: num(k, i),
      residue: chains[k].sequence[i],
      region: regionAt(k, i)?.name,
      contact: contactSet[k].has(num(k, i)),
      exposure: chains[k].exposure?.[i],
      liabilities: liab[k].filter((l) => l.index === i),
    }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], chains])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const b = wrap.current!.getBoundingClientRect()
    const x = ev.clientX - b.left - LABEL_W
    const y = ev.clientY - b.top
    const k = chains.findIndex((_, q) => y >= rowY(q) - 8 && y <= rowY(q) + rowH + 4)
    if (k < 0) return null
    const i = Math.floor(x / cw)
    return i >= 0 && i < chains[k].sequence.length ? [k, i] : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [k, i] = cursor
    if (ev.key === "ArrowRight") i = Math.min(chains[k].sequence.length - 1, i + 1)
    else if (ev.key === "ArrowLeft") i = Math.max(0, i - 1)
    else if (ev.key === "ArrowDown") k = Math.min(chains.length - 1, k + 1)
    else if (ev.key === "ArrowUp") k = Math.max(0, k - 1)
    else if (ev.key === "PageDown") i = Math.min(chains[k].sequence.length - 1, i + 10)
    else if (ev.key === "PageUp") i = Math.max(0, i - 10)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    i = Math.min(i, chains[k].sequence.length - 1)
    setCursor([k, i])
    setSelected([k, i])
  }

  const fill = (k: number, i: number) => {
    const e = chains[k].exposure?.[i]
    const r = regionAt(k, i)
    const hue = r && isCDR(r) ? colorOf(k) : "var(--outline)"
    const t = e == null ? 0.5 : 0.22 + Math.min(1, e) * 0.68
    return `color-mix(in oklab, ${hue} ${Math.round(t * 100)}%, var(--surface-container-high))`
  }

  const placed = React.useMemo(() => {
    if (labels === "none") return []
    const out: { k: number; l: Liability; x: number; w: number }[] = []
    chains.forEach((c, k) => {
      const taken: [number, number][] = []
      for (const l of liab[k]) {
        if (labels === "cdr" && !l.inCDR) continue
        const text = `${l.motif}${l.number}`
        const w = text.length * 6.4 + 14
        let x = LABEL_W + (l.index + 0.5) * cw - w / 2
        x = Math.max(LABEL_W, Math.min(x, width - w - 2))
        if (taken.some(([a, b]) => x < b + 3 && x + w > a - 3)) continue
        taken.push([x, x + w])
        out.push({ k, l, x, w })
      }
    })
    return out
  }, [chains, liab, labels, cw, width])

  const cdrContacts = chains.map((c, k) =>
    (c.regions ?? []).filter(isCDR).map((r) => ({ name: r.name, n: [...contactSet[k]].filter((p) => p - (c.start ?? 1) >= r.start && p - (c.start ?? 1) < r.end).length })),
  )
  const cdrLiab = liab.flat().filter((l) => l.inCDR)
  const f = focusOf(selected ?? (focused ? cursor : null))
  const say = (fo: NonNullable<AntibodyFocus>) =>
    `${fo.chain} ${fo.residue}${fo.number}${fo.region ? `  ${fo.region}` : ""}${fo.contact ? "  touches the target" : ""}${fo.liabilities.length ? `  ${fo.liabilities.map((l) => l.kind.toLowerCase()).join(", ")}` : ""}`
  const label =
    ariaLabel ??
    `Antibody map of ${chains.map((c) => `${c.label ?? c.id} ${c.sequence.length} residues`).join(", ")}; ${chains.reduce((s, c) => s + (c.contacts?.length ?? 0), 0)} residues touch the target, ${cdrLiab.length} liabilities in the CDRs`

  return (
    <div data-slot="antibody-map" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemax": cells.length,
              "aria-valuenow": Math.max(1, cells.findIndex(([k, i]) => k === cursor[0] && i === cursor[1]) + 1),
              "aria-valuetext": f ? say(f) : label,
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
          <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
            {chains.map((c, k) => {
              const y = rowY(k)
              const cy = y + REGION_H
              return (
                <g key={c.id}>
                  <text x={0} y={cy + cellHeight / 2} dy="0.35em" className="fill-foreground text-[0.8125rem] font-[620]">
                    {c.label ?? c.id}
                  </text>
                  {/* regions: CDRs in the chain's color and named, frameworks a quiet rule */}
                  {(c.regions ?? []).map((r) => {
                    const x0 = LABEL_W + r.start * cw
                    const w = (r.end - r.start) * cw
                    if (!isCDR(r)) return <rect key={r.name} x={x0 + 1} y={y + REGION_H - 7} width={Math.max(1, w - 2)} height={3} rx={1.5} fill="var(--outline-variant)" />
                    return (
                      <g key={r.name}>
                        <rect
                          x={x0}
                          y={y}
                          width={Math.max(2, w)}
                          height={REGION_H - 4}
                          rx={(REGION_H - 4) / 2}
                          fill={`color-mix(in oklab, ${colorOf(k)} 22%, var(--background))`}
                        />
                        {w > r.name.length * 6.4 + 10 && (
                          <text x={x0 + w / 2} y={y + (REGION_H - 4) / 2} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.625rem] font-[700]">
                            {r.name}
                          </text>
                        )}
                      </g>
                    )
                  })}
                  {/* residues */}
                  {c.sequence.split("").map((aa, i) => {
                    const x0 = LABEL_W + i * cw
                    const touches = contactSet[k].has(num(k, i))
                    return (
                      <g key={i}>
                        <rect x={x0 + 0.5} y={cy} width={Math.max(1.2, cw - 1)} height={cellHeight} rx={Math.min(4, cw / 2)} fill={fill(k, i)} />
                        {touches && (
                          <rect
                            x={x0 + 0.5}
                            y={cy}
                            width={Math.max(1.2, cw - 1)}
                            height={cellHeight}
                            rx={Math.min(4, cw / 2)}
                            fill="none"
                            stroke="var(--foreground)"
                            strokeWidth={1.75}
                          />
                        )}
                        {cw >= 9 && (
                          <text x={x0 + cw / 2} y={cy + cellHeight / 2} dy="0.35em" textAnchor="middle" className="fill-foreground font-mono text-[0.625rem] font-[600]">
                            {aa}
                          </text>
                        )}
                      </g>
                    )
                  })}
                  {/* liabilities */}
                  {liabilities &&
                    liab[k].map((l, q) => (
                      <rect
                        key={q}
                        x={LABEL_W + l.index * cw + 0.5}
                        y={cy + cellHeight + 4}
                        width={Math.max(1.5, cw - 1)}
                        height={7}
                        rx={3.5}
                        fill={l.inCDR ? "var(--orange)" : "var(--outline)"}
                      />
                    ))}
                </g>
              )
            })}
            {placed.map(({ k, l, x, w }) => (
              <g key={`${k}${l.index}${l.kind}`}>
                <rect x={x} y={rowY(k) + REGION_H + cellHeight + 13} width={w} height={18} rx={9} fill="color-mix(in oklab, var(--orange) 18%, var(--background))" />
                <text x={x + w / 2} y={rowY(k) + REGION_H + cellHeight + 22} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.625rem] font-[620] tabular-nums">
                  {l.motif}
                  {l.number}
                </text>
              </g>
            ))}
            {active &&
              (() => {
                const [k, i] = active
                const fo = focusOf(active)!
                const text = say(fo)
                const w = text.length * 6.5 + 18
                const cx = LABEL_W + (i + 0.5) * cw
                let lx = cx - w / 2
                lx = Math.max(0, Math.min(lx, width - w))
                const y = rowY(k) + REGION_H
                return (
                  <g>
                    <rect
                      x={LABEL_W + i * cw - 1.5}
                      y={y - 2}
                      width={Math.max(3, cw + 2)}
                      height={cellHeight + 4}
                      rx={Math.min(5, cw / 2 + 1)}
                      fill="none"
                      stroke="var(--foreground)"
                      strokeWidth={2}
                    />
                    <rect x={lx} y={y - 26} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y - 15} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                      {text}
                    </text>
                  </g>
                )
              })()}
          </svg>
        )}
      </div>
      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Regions">
          {chains.map((c, k) =>
            cdrContacts[k].map((r) => (
              <span
                key={`${c.id}${r.name}`}
                role="listitem"
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground"
              >
                <span className="size-2.5 rounded-full" style={{ background: colorOf(k) }} />
                {c.id}
                {r.name}
                <span className="tabular-nums text-muted-foreground">{r.n ? `${r.n} ${r.n === 1 ? "contact" : "contacts"}` : "no contacts"}</span>
              </span>
            )),
          )}
          {liabilities && (
            <span role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full bg-[var(--orange)]" />
              Liabilities in CDRs <span className="tabular-nums text-muted-foreground">{cdrLiab.length}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { AntibodyMap, type AntibodyMapProps }
