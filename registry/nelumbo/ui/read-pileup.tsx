"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Read Pileup
 *
 * Aligned reads over a stretch of reference, as a genome browser stacks
 * them, in the chart family's language:
 *
 * - The reference along the top, its bases as letters when there is room.
 * - Coverage as a soft area under it; where a position's reads disagree
 *   with the reference, its bar is split by base in full colour and
 *   marked with a pill above.
 * - Reads as thin rounded bars packed into rows, pale and tinted by
 *   strand. Only what differs is drawn on them: a mismatch as its base's
 *   colour (and letter, with room), a deletion as a thin line across the
 *   gap, an insertion as a small purple bar between bases, soft-clipped
 *   ends fainter still.
 * - Pointing at a position lights its column and names the base counts;
 *   `selectable` makes the pileup one keyboard stop where Left and Right
 *   move a base and Up and Down jump between variant positions.
 *
 *   <ReadPileup chr="7" start={140753276} reference={ref} reads={parseSam(sam)} />
 *
 * Helpers: `parseSam` (SAM lines to reads), `pileupColumns` (depth and base
 * counts per position).
 */

export type PileupRead = {
  /** Reference position of the first aligned base (1-based, as SAM's POS). */
  start: number
  cigar: string
  seq: string
  strand?: "+" | "-"
  name?: string
  mapq?: number
}
export type PileupColumn = { pos: number; ref: string; depth: number; counts: Record<string, number>; deletions: number; insertions: number; alt: string | null; altShare: number }
export type PileupFocus = PileupColumn | null

/** Reads from SAM text: unmapped, secondary and supplementary alignments are left out. */
export function parseSam(text: string): PileupRead[] {
  const out: PileupRead[] = []
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("@")) continue
    const f = line.split("\t")
    if (f.length < 10) continue
    const flag = Number(f[1])
    if (flag & 0x4 || flag & 0x100 || flag & 0x800 || f[5] === "*") continue
    out.push({ name: f[0], start: Number(f[3]), mapq: Number(f[4]), cigar: f[5], seq: f[9].toUpperCase(), strand: flag & 0x10 ? "-" : "+" })
  }
  return out
}

type Op = { op: string; len: number }
const parseCigar = (c: string): Op[] => [...c.matchAll(/(\d+)([MIDNSHP=X])/g)].map((m) => ({ op: m[2], len: Number(m[1]) }))

/** Walk a read: aligned bases, deletions, insertions and soft clips in reference coordinates. */
function walk(r: PileupRead) {
  const bases: { pos: number; base: string }[] = []
  const dels: [number, number][] = []
  const ins: { pos: number; seq: string }[] = []
  const clips: [number, number][] = []
  let pos = r.start
  let i = 0
  const ops = parseCigar(r.cigar)
  ops.forEach((o, k) => {
    if (o.op === "M" || o.op === "=" || o.op === "X") {
      for (let j = 0; j < o.len; j++) bases.push({ pos: pos + j, base: r.seq[i + j] ?? "N" })
      pos += o.len
      i += o.len
    } else if (o.op === "D" || o.op === "N") {
      dels.push([pos, pos + o.len - 1])
      pos += o.len
    } else if (o.op === "I") {
      ins.push({ pos, seq: r.seq.slice(i, i + o.len) })
      i += o.len
    } else if (o.op === "S") {
      // a clip at the start sits before the first aligned base, at the end after the last
      if (k === 0) clips.push([pos - o.len, pos - 1])
      else clips.push([pos, pos + o.len - 1])
      i += o.len
    }
  })
  const end = pos - 1
  return { bases, dels, ins, clips, end }
}

/** Depth and base counts at each position of the reference shown, and the commonest non-reference base. */
export function pileupColumns(reference: string, start: number, reads: PileupRead[], minShare = 0.2): PileupColumn[] {
  const cols: PileupColumn[] = [...reference].map((ref, k) => ({ pos: start + k, ref: ref.toUpperCase(), depth: 0, counts: {}, deletions: 0, insertions: 0, alt: null, altShare: 0 }))
  const at = (p: number) => cols[p - start]
  for (const r of reads) {
    const w = walk(r)
    for (const b of w.bases) {
      const c = at(b.pos)
      if (!c) continue
      c.depth++
      c.counts[b.base] = (c.counts[b.base] ?? 0) + 1
    }
    for (const [a, e] of w.dels)
      for (let p = a; p <= e; p++) {
        const c = at(p)
        if (c) {
          c.depth++
          c.deletions++
        }
      }
    for (const x of w.ins) {
      const c = at(x.pos)
      if (c) c.insertions++
    }
  }
  for (const c of cols) {
    let best: string | null = null
    let n = 0
    for (const [b, v] of Object.entries(c.counts))
      if (b !== c.ref && v > n) {
        best = b
        n = v
      }
    if (c.deletions > n) {
      best = "del"
      n = c.deletions
    }
    if (c.insertions > n) {
      best = "ins"
      n = c.insertions
    }
    c.altShare = c.depth ? n / c.depth : 0
    c.alt = best && c.altShare >= minShare && n >= 2 ? best : null
  }
  return cols
}

const BASE: Record<string, string> = { A: "var(--green)", C: "var(--blue)", G: "var(--amber)", T: "var(--red)", N: "var(--outline)" }

type ReadPileupProps = Omit<React.ComponentProps<"div">, "children"> & {
  chr: string
  /** Reference position of the first base of `reference`. */
  start: number
  reference: string
  reads: PileupRead[]
  /** A position marks as a variant when this share of its reads differ. Default 0.2. */
  minShare?: number
  /** Tint reads by strand. Default true. */
  strand?: boolean
  /** Height of the reads' area; rows past it are counted, not drawn. Default 300. */
  height?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: PileupFocus) => void
}

const COV = 54

function ReadPileup({ chr, start, reference, reads, minShare = 0.2, strand = true, height = 300, legend = true, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: ReadPileupProps) {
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

  const L = reference.length
  const end = start + L - 1
  const cols = React.useMemo(() => pileupColumns(reference, start, reads, minShare), [reference, start, reads, minShare])
  const variants = React.useMemo(() => cols.map((c, k) => (c.alt ? k : -1)).filter((k) => k >= 0), [cols])
  const maxDepth = Math.max(1, ...cols.map((c) => c.depth))

  // reads packed into rows, first fit by start
  const packed = React.useMemo(() => {
    const ws = reads
      .map((r) => ({ r, w: walk(r) }))
      .filter(({ r, w }) => w.end >= start && r.start <= end)
      .sort((a, b) => Math.min(a.r.start, a.w.clips[0]?.[0] ?? Infinity) - Math.min(b.r.start, b.w.clips[0]?.[0] ?? Infinity))
    const rowEnds: number[] = []
    return ws.map((x) => {
      const s = Math.min(x.r.start, ...x.w.clips.map((c) => c[0]))
      const e = Math.max(x.w.end, ...x.w.clips.map((c) => c[1]))
      let row = rowEnds.findIndex((re) => re < s - 1)
      if (row < 0) row = rowEnds.push(e) - 1
      else rowEnds[row] = e
      return { ...x, row, s, e }
    })
  }, [reads, start, end])

  const PAD = { l: 4, r: 4 }
  const iw = Math.max(10, width - PAD.l - PAD.r)
  const bw = iw / L
  const x = (pos: number) => PAD.l + (pos - start) * bw
  const letters = bw >= 8.5
  const refTop = 24
  const covTop = refTop + (letters ? 20 : 10) + 6
  const readsTop = covTop + COV + 14
  const rowH = letters && bw >= 11 ? 11 : 8
  const rows = Math.max(1, Math.floor(height / rowH))
  const shown = packed.filter((p) => p.row < rows)
  const hidden = packed.length - shown.length
  const usedRows = Math.min(rows, Math.max(0, ...packed.map((p) => p.row + 1)))
  const total = readsTop + usedRows * rowH + (hidden ? 22 : 6)

  // ---- focus
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(() => variants[0] ?? Math.floor(L / 2))
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active != null ? (cols[active] ?? null) : null)
  }, [active, cols])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const k = Math.floor((ev.clientX - b.left - PAD.l) / bw)
    return k >= 0 && k < L ? k : null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let k = cursor
    if (ev.key === "ArrowRight") k = Math.min(L - 1, k + 1)
    else if (ev.key === "ArrowLeft") k = Math.max(0, k - 1)
    else if (ev.key === "ArrowDown") k = variants.find((v) => v > k) ?? k
    else if (ev.key === "ArrowUp") k = [...variants].reverse().find((v) => v < k) ?? k
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(k)
    setSelected(k)
  }

  const fmtPos = (p: number) => p.toLocaleString("en-US")
  const nameAlt = (c: PileupColumn) => (c.alt === "del" ? "deletion" : c.alt === "ins" ? "insertion" : `${c.ref}>${c.alt}`)
  const describe = (c: PileupColumn) => {
    const parts = Object.entries(c.counts)
      .sort((a, b) => b[1] - a[1])
      .map(([b, n]) => `${b} ${n}`)
    if (c.deletions) parts.push(`del ${c.deletions}`)
    if (c.insertions) parts.push(`ins ${c.insertions}`)
    return `chr${chr.replace(/^chr/i, "")}:${fmtPos(c.pos)}${c.alt ? ` ${nameAlt(c)} ${Math.round(c.altShare * 100)}%` : ` ${c.ref}`}, depth ${c.depth}${parts.length ? `: ${parts.join(", ")}` : ""}`
  }
  const f = selected != null ? cols[selected] : focused ? cols[cursor] : null
  const label =
    ariaLabel ??
    `Read pileup of chr${chr.replace(/^chr/i, "")}:${fmtPos(start)}–${fmtPos(end)}, ${packed.length} reads, depth up to ${maxDepth}${variants.length ? `; variants: ${variants.map((k) => `${fmtPos(cols[k].pos)} ${nameAlt(cols[k])} ${Math.round(cols[k].altShare * 100)}%`).join(", ")}` : ""}`

  const fwd = "color-mix(in oklab, var(--blue) 14%, var(--surface-container-high))"
  const rev = "color-mix(in oklab, var(--pink) 14%, var(--surface-container-high))"
  const tick = Math.max(10, [10, 20, 25, 50, 100, 200, 500].find((t) => (L / t) * 70 < iw) ?? 500)

  return (
    <div data-slot="read-pileup" className={cn("grid w-full gap-4", className)} {...props}>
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
              "aria-valuemin": start,
              "aria-valuemax": end,
              "aria-valuenow": f?.pos ?? start,
              "aria-valuetext": f ? describe(f) : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const k = at(ev)
                setSelected(k)
                if (k != null) setCursor(k)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {active != null && <rect x={x(start + active) - 1} y={refTop - 4} width={bw + 2} height={total - refTop} rx={Math.min(6, bw / 2 + 1)} fill="var(--surface-container)" />}

            {/* positions and the reference */}
            {Array.from({ length: Math.floor(end / tick) - Math.floor((start - 1) / tick) }, (_, i) => (Math.floor((start - 1) / tick) + 1 + i) * tick).filter((p) => x(p) + bw / 2 > fmtPos(p).length * 3.3 && x(p) + bw / 2 < width - fmtPos(p).length * 3.3)
              .map((p) => (
              <text key={p} x={x(p) + bw / 2} y={12} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-[520] tabular-nums">
                {fmtPos(p)}
              </text>
            ))}
            {letters ? (
              cols.map((c, k) => (
                <text key={k} x={x(c.pos) + bw / 2} y={refTop + 8} dy="0.35em" textAnchor="middle" className={cn("font-mono text-[0.6875rem] font-[600]", active === k ? "fill-foreground" : "fill-muted-foreground")}>
                  {c.ref}
                </text>
              ))
            ) : (
              <rect x={PAD.l} y={refTop} width={iw} height={6} rx={3} fill="var(--surface-container-high)" />
            )}

            {/* coverage */}
            <path
              d={`M${x(start)},${covTop + COV}${cols.map((c) => `L${x(c.pos)},${covTop + COV - (c.depth / maxDepth) * COV}L${x(c.pos) + bw},${covTop + COV - (c.depth / maxDepth) * COV}`).join("")}L${x(end) + bw},${covTop + COV}Z`}
              fill="var(--surface-container-high)"
            />
            {variants.map((k) => {
              const c = cols[k]
              const h = (c.depth / maxDepth) * COV
              let y = covTop + COV
              const parts = Object.entries(c.counts).sort((a, b) => (a[0] === c.ref ? -1 : b[0] === c.ref ? 1 : b[1] - a[1]))
              if (c.deletions) parts.push(["del", c.deletions])
              return (
                <g key={k}>
                  {parts.map(([b, n]) => {
                    const hh = (n / (c.depth || 1)) * h
                    y -= hh
                    return <rect key={b} x={x(c.pos) + 0.5} y={y} width={Math.max(1, bw - 1)} height={hh} fill={b === "del" ? "var(--foreground)" : b === c.ref ? "var(--outline)" : BASE[b] ?? "var(--outline)"} />
                  })}
                  <rect x={x(c.pos) + bw / 2 - 3} y={covTop - 12} width={6} height={6} rx={3} fill={c.alt === "del" ? "var(--foreground)" : c.alt === "ins" ? "var(--purple)" : BASE[c.alt!]} />
                </g>
              )
            })}

            {/* reads */}
            {shown.map(({ r, w, row }, i) => {
              const y = readsTop + row * rowH
              const h = rowH - 2.5
              const tint = strand ? (r.strand === "-" ? rev : fwd) : "var(--surface-container-high)"
              const segs: [number, number][] = []
              // aligned runs between deletions
              let segStart = r.start
              for (const [a, e] of w.dels) {
                segs.push([segStart, a - 1])
                segStart = e + 1
              }
              segs.push([segStart, w.end])
              const dim = active != null && !(start + active >= Math.min(r.start, w.clips[0]?.[0] ?? r.start) && start + active <= w.end)
              return (
                <g key={i} opacity={dim ? 0.55 : 1}>
                  {w.clips.map(([a, e], k) => (
                    <rect key={`c${k}`} x={x(Math.max(start, a))} y={y} width={Math.max(0, (Math.min(end, e) - Math.max(start, a) + 1) * bw)} height={h} rx={h / 2} fill={tint} opacity={0.45} />
                  ))}
                  {segs.map(([a, e], k) =>
                    e < a ? null : <rect key={k} x={x(Math.max(start, a))} y={y} width={Math.max(0, (Math.min(end, e) - Math.max(start, a) + 1) * bw)} height={h} rx={h / 2} fill={tint} />
                  )}
                  {w.dels.map(([a, e], k) => (
                    <line key={`d${k}`} x1={x(Math.max(start, a))} x2={x(Math.min(end, e) + 1)} y1={y + h / 2} y2={y + h / 2} stroke="var(--foreground)" strokeWidth={1.25} strokeLinecap="round" />
                  ))}
                  {w.bases.map((b, k) => {
                    const c = cols[b.pos - start]
                    if (!c || b.base === c.ref) return null
                    return letters && rowH >= 11 ? (
                      <text key={k} x={x(b.pos) + bw / 2} y={y + h / 2} dy="0.36em" textAnchor="middle" className="font-mono text-[0.625rem] font-[700]" fill={BASE[b.base] ?? "var(--outline)"}>
                        {b.base}
                      </text>
                    ) : (
                      <rect key={k} x={x(b.pos) + 0.5} y={y} width={Math.max(1.5, bw - 1)} height={h} rx={Math.min(2, bw / 3)} fill={BASE[b.base] ?? "var(--outline)"} />
                    )
                  })}
                  {w.ins.map((s, k) =>
                    s.pos >= start && s.pos <= end + 1 ? <rect key={`i${k}`} x={x(s.pos) - 1.5} y={y - 1} width={3} height={h + 2} rx={1.5} fill="var(--purple)" /> : null
                  )}
                </g>
              )
            })}
            {hidden > 0 && (
              <text x={PAD.l} y={readsTop + usedRows * rowH + 14} className="fill-muted-foreground text-[0.75rem]">
                {hidden} more {hidden === 1 ? "read" : "reads"} below
              </text>
            )}

            {active != null &&
              cols[active] &&
              (() => {
                const c = cols[active]
                const text = describe(c)
                const w = text.length * 6.6 + 18
                let lx = x(c.pos) + bw + 8
                if (lx + w > width - 4) lx = x(c.pos) - 8 - w
                lx = Math.max(0, lx)
                const ly = covTop + COV / 2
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
          {(["A", "C", "G", "T"] as const).map((b) => (
            <span key={b} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="size-2.5 rounded-[3px]" style={{ background: BASE[b] }} />
              {b}
            </span>
          ))}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
            <span className="h-[1.5px] w-4 rounded-full bg-foreground" />
            Deletion
          </span>
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
            <span className="h-3 w-[3px] rounded-full" style={{ background: "var(--purple)" }} />
            Insertion
          </span>
          {strand && (
            <>
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
                <span className="h-2 w-4 rounded-full" style={{ background: fwd }} />
                Forward
              </span>
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
                <span className="h-2 w-4 rounded-full" style={{ background: rev }} />
                Reverse
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export { ReadPileup, type ReadPileupProps }
