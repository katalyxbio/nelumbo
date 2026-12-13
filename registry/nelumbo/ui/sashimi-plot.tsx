"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import {
  GeneModel,
  formatGenomic,
  genomicScale,
  numberExons,
  type GeneModelColor,
  type GeneModelTranscript,
} from "@/registry/nelumbo/ui/gene-model"

/**
 * Nelumbo Sashimi Plot
 *
 * RNA-seq reads over a gene, the way sashimi plots show splicing, in the
 * chart family's language:
 *
 * - Each sample is a track: its read coverage as an area fading down in the
 *   sample's color under a 2px line, its depth scale at the right of its name.
 * - Each splice junction is an arc from the last base of one exon to the
 *   first of the next, as thick as its share of the reads, with its count on
 *   a tonal pill at the top. Junctions take turns above the coverage and
 *   below the baseline, and a junction stays on the same side in every
 *   sample, so the eye can run down a column.
 * - Samples in one `group` (a condition) share a color.
 * - `transcripts` draws the gene model under the tracks on the same scale,
 *   and `introns="compressed"` shrinks the introns in both so exons get the
 *   room.
 * - `minCount` hides junctions with fewer reads; `scale="own"` gives each
 *   track its own depth instead of one for all.
 * - `selectable` makes the plot one keyboard stop: Left and Right walk the
 *   junctions, Up and Down the samples, and the same junction is marked in
 *   every track. The focus says what share of the reads leaving the donor
 *   (and reaching the acceptor) take this junction, and which exons it joins
 *   and skips.
 *
 *   <SashimiPlot samples={samples} transcripts={[smn2]} introns="compressed" selectable onActiveChange={setFocus} />
 *
 * Coordinates are 1-based and inclusive. Coverage is bedGraph-like runs
 * (`coverageFromDepths` turns per-base depths into runs); a junction is its
 * intron, first and last base, as STAR's SJ.out.tab and regtools give it.
 */

export type SashimiCoverage = { start: number; end: number; value: number }

export type SashimiJunction = {
  /** First base of the intron. */
  start: number
  /** Last base of the intron. */
  end: number
  /** Reads spanning it. */
  count: number
}

export type SashimiSample = {
  id: string
  name: string
  /** A condition. Samples of one group share a color. */
  group?: string
  /** Overrides the group's color. */
  color?: GeneModelColor
  coverage: SashimiCoverage[]
  junctions: SashimiJunction[]
}

export type SashimiFocus = {
  sample: SashimiSample
  junction: SashimiJunction
  /** Of the reads spliced from this donor, the share that take this junction (0 to 1). */
  fromDonor: number
  /** Of the reads spliced into this acceptor, the share that take this junction (0 to 1). */
  toAcceptor: number
  /** The exons it joins and skips, numbered on the first transcript that has both ends. */
  exons?: { transcript: GeneModelTranscript; from: number; to: number; skipped: number[] }
}

const GROUP_COLORS: GeneModelColor[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]
const colorVar = (c: GeneModelColor) => `var(--${c})`

/** Per-base depths from `start` as coverage runs, equal neighbours merged. */
export function coverageFromDepths(start: number, depths: ArrayLike<number>): SashimiCoverage[] {
  const out: SashimiCoverage[] = []
  for (let i = 0; i < depths.length; i++) {
    const v = depths[i]
    const last = out[out.length - 1]
    if (last && last.value === v && last.end === start + i - 1) last.end++
    else if (v > 0) out.push({ start: start + i, end: start + i, value: v })
  }
  return out
}

/**
 * Replicates as one track: coverage and junction counts summed, or averaged
 * with `mode: "mean"` (counts rounded). Keeps the first sample's group.
 */
export function mergeSashimiSamples(
  samples: SashimiSample[],
  { id, name, mode = "sum", color }: { id: string; name: string; mode?: "sum" | "mean"; color?: GeneModelColor }
): SashimiSample {
  const k = mode === "mean" ? 1 / Math.max(1, samples.length) : 1
  // coverage: sweep over every run boundary
  const edges = new Map<number, number>()
  for (const s of samples)
    for (const r of s.coverage) {
      edges.set(r.start, (edges.get(r.start) ?? 0) + r.value)
      edges.set(r.end + 1, (edges.get(r.end + 1) ?? 0) - r.value)
    }
  const at = [...edges.keys()].sort((a, b) => a - b)
  const coverage: SashimiCoverage[] = []
  let level = 0
  at.forEach((p, i) => {
    level += edges.get(p)!
    const next = at[i + 1]
    if (next == null || level <= 1e-9) return
    const value = Math.round(level * k * 100) / 100
    const last = coverage[coverage.length - 1]
    if (last && last.value === value && last.end === p - 1) last.end = next - 1
    else coverage.push({ start: p, end: next - 1, value })
  })
  const counts = new Map<string, SashimiJunction>()
  for (const s of samples)
    for (const j of s.junctions) {
      const key = `${j.start}-${j.end}`
      const c = counts.get(key)
      if (c) c.count += j.count
      else counts.set(key, { ...j })
    }
  const junctions = [...counts.values()].map((j) => ({ ...j, count: Math.round(j.count * k) }))
  return { id, name, group: samples[0]?.group, color: color ?? samples[0]?.color, coverage, junctions }
}

/** The exons a junction joins on a transcript, and those it skips; null when either end is not an exon edge. */
export function junctionExons(t: GeneModelTranscript, j: { start: number; end: number }) {
  const exons = numberExons(t)
  const left = exons.find((e) => e.end === j.start - 1)
  const right = exons.find((e) => e.start === j.end + 1)
  if (!left || !right) return null
  const [from, to] = left.number < right.number ? [left.number, right.number] : [right.number, left.number]
  const skipped = exons.filter((e) => e.number > from && e.number < to).map((e) => e.number)
  return { from, to, skipped }
}

const keyOf = (j: { start: number; end: number }) => `${j.start}-${j.end}`

type SashimiPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: SashimiSample[]
  /** The gene model drawn under the tracks, on the same scale. */
  transcripts?: GeneModelTranscript[]
  /** The stretch shown. Default: the transcripts' span, else the samples'. */
  region?: { start: number; end: number }
  /** "scaled" (default) keeps genomic distances; "compressed" shrinks introns so exons get the room. */
  introns?: "scaled" | "compressed"
  /** With compressed introns, the most an intron takes, as a share of all exons' length. Default 0.14: arcs need more room than a gene model's introns do. */
  intronShare?: number
  /** Junctions with fewer reads are hidden. Default 1. */
  minCount?: number
  /** "shared" (default): one depth for every track, so samples compare; "own": each track fills its height. */
  scale?: "shared" | "own"
  /** The coverage's height in px. Default 64. */
  trackHeight?: number
  /** Coverage drawn as a curve, a few pixels of smoothing. Default true; false draws it base by base, as steps. */
  smooth?: boolean
  /** Counts on pills at the top of each arc. Default true. */
  counts?: boolean
  /** Genomic coordinates along the top. Only with scaled introns. */
  ruler?: boolean
  /** Exon numbers on the gene model. Default true. */
  exonNumbers?: boolean
  /** Pointer and keyboard focus on junctions. */
  selectable?: boolean
  onActiveChange?: (focus: SashimiFocus | null) => void
  defaultSelected?: { sample: string; junction: { start: number; end: number } }
}

const NAME_H = 22
const pillWidth = (count: number) => count.toLocaleString("en-US").length * 6.6 + 14
const PILL_H = 18

function SashimiPlot({
  samples,
  transcripts,
  region,
  introns = "scaled",
  intronShare = 0.14,
  minCount = 1,
  scale = "shared",
  trackHeight = 64,
  counts = true,
  smooth = true,
  ruler = false,
  exonNumbers = true,
  selectable = false,
  onActiveChange,
  defaultSelected,
  className,
  "aria-label": ariaLabel,
  ...props
}: SashimiPlotProps) {
  const uid = React.useId().replace(/:/g, "")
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

  // ---- region and scale, shared with the gene model below
  const lo =
    region?.start ??
    (transcripts?.length
      ? Math.min(...transcripts.flatMap((t) => t.exons.map((e) => e.start)))
      : Math.min(...samples.flatMap((s) => s.coverage.map((r) => r.start))))
  const hi =
    region?.end ??
    (transcripts?.length
      ? Math.max(...transcripts.flatMap((t) => t.exons.map((e) => e.end)))
      : Math.max(...samples.flatMap((s) => s.coverage.map((r) => r.end))))
  const exonsForScale = React.useMemo(() => {
    if (transcripts?.length) return transcripts.flatMap((t) => t.exons)
    // without a model, whatever no junction spans counts as exon
    const spans = samples
      .flatMap((s) => s.junctions)
      .map((j) => [j.start, j.end] as [number, number])
      .sort((a, b) => a[0] - b[0])
    const out: { start: number; end: number }[] = []
    let at = lo
    for (const [s, e] of spans) {
      if (s > at) out.push({ start: at, end: s - 1 })
      at = Math.max(at, e + 1)
    }
    if (at <= hi) out.push({ start: at, end: hi })
    return out
  }, [transcripts, samples, lo, hi])
  const frac = React.useMemo(
    () => genomicScale(exonsForScale, { start: lo, end: hi }, introns, intronShare),
    [exonsForScale, lo, hi, introns, intronShare]
  )
  const pad = 8
  const inner = Math.max(width - pad * 2, 1)
  const x = React.useCallback((bp: number) => pad + frac(bp) * inner, [frac, inner])

  // ---- colors: by group, in order of appearance
  const colorOf = React.useMemo(() => {
    const groups = [...new Set(samples.map((s) => s.group ?? s.id))]
    return (s: SashimiSample) => s.color ?? GROUP_COLORS[groups.indexOf(s.group ?? s.id) % GROUP_COLORS.length]
  }, [samples])

  // ---- junctions: one side per junction, the same in every sample
  const shown = React.useMemo(
    () => samples.map((s) => s.junctions.filter((j) => j.count >= minCount && j.end >= lo && j.start <= hi)),
    [samples, minCount, lo, hi]
  )
  const order = React.useMemo(() => {
    const all = new Map<string, SashimiJunction>()
    for (const js of shown) for (const j of js) all.set(keyOf(j), j)
    return [...all.values()].sort((a, b) => a.start - b.start || a.end - b.end).map(keyOf)
  }, [shown])
  const below = (key: string) => order.indexOf(key) % 2 === 1
  const anyBelow = order.length > 1
  const maxCount = Math.max(1, ...shown.flat().map((j) => j.count))

  // ---- per-pixel coverage: the deepest base under each column
  const columns = React.useMemo(() => {
    if (!width) return []
    return samples.map((s) => {
      const col = new Float32Array(Math.ceil(inner))
      for (const r of s.coverage) {
        if (r.end < lo || r.start > hi) continue
        const a = x(Math.max(lo, r.start)) - pad
        const b = x(Math.min(hi, r.end) + 1) - pad
        const c0 = Math.max(0, Math.floor(a))
        const c1 = Math.min(col.length - 1, Math.max(c0, Math.ceil(b) - 1))
        for (let c = c0; c <= c1; c++) if (r.value > col[c]) col[c] = r.value
      }
      if (!smooth) return col
      // a gaussian over a few pixels, so the coverage reads as a curve rather than as levels
      const k = [0.05, 0.12, 0.2, 0.26, 0.2, 0.12, 0.05]
      const out = new Float32Array(col.length)
      for (let c = 0; c < col.length; c++) {
        let v = 0
        let n = 0
        for (let i = 0; i < k.length; i++) {
          const at = c + i - 3
          if (at < 0 || at >= col.length) continue
          v += col[at] * k[i]
          n += k[i]
        }
        out[c] = v / n
      }
      return out
    })
  }, [samples, width, inner, lo, hi, x, smooth])
  const depthOf = (s: SashimiSample) => Math.max(0, ...s.coverage.filter((r) => r.end >= lo && r.start <= hi).map((r) => r.value))
  const sharedMax = Math.max(1, ...samples.map(depthOf))
  const maxOf = (si: number) => (scale === "own" ? Math.max(1, depthOf(samples[si])) : sharedMax)

  // ---- vertical layout of a track
  const ABOVE = counts ? 46 : 34
  const BELOW = anyBelow ? (counts ? 40 : 28) : 6
  const GAP = 12
  const rulerH = ruler && introns === "scaled" ? 24 : 0
  const rowH = NAME_H + ABOVE + trackHeight + BELOW + GAP
  const rowTop = (si: number) => rulerH + si * rowH
  const baseOf = (si: number) => rowTop(si) + NAME_H + ABOVE + trackHeight
  const plotH = rulerH + samples.length * rowH - GAP

  // the coverage's top just inside an exon edge: the arc starts above it, so it never cuts through the curve
  const edgeDepth = (si: number, px: number, inward: -1 | 1) => {
    const col = columns[si]
    if (!col) return 0
    let v = 0
    for (let i = 0; i <= 8; i++) {
      const c = Math.floor(px - pad) + i * inward + (inward < 0 ? -1 : 0)
      if (c >= 0 && c < col.length && col[c] > v) v = col[c]
    }
    return v
  }

  // ---- arcs, as cubic curves whose middle reaches the apex
  type Arc = { j: SashimiJunction; key: string; x1: number; y1: number; x2: number; y2: number; c: number; apex: number; down: boolean; w: number; pill: boolean }
  const arcs = React.useMemo(() => {
    if (!width) return [] as Arc[][]
    const out = samples.map((_, si) => {
      const base = baseOf(si)
      const top = rowTop(si) + NAME_H
      const H = trackHeight
      const m = maxOf(si)
      return shown[si].map((j): Arc => {
        const key = keyOf(j)
        const down = below(key)
        const x1 = x(Math.max(lo, j.start))
        const x2 = x(Math.min(hi, j.end) + 1)
        const span = Math.abs(x2 - x1)
        const w = 1.25 + (inner < 560 ? 1.5 : 2.5) * Math.sqrt(j.count / maxCount)
        let y1: number, y2: number, apex: number
        if (down) {
          y1 = y2 = base + 1
          apex = base + Math.min(BELOW - (counts ? PILL_H / 2 + 2 : 6), 14 + span * 0.12)
        } else {
          y1 = base - (Math.min(m, edgeDepth(si, x1, -1)) / m) * H - 3
          y2 = base - (Math.min(m, edgeDepth(si, x2, 1)) / m) * H - 3
          apex = Math.max(top + (counts ? PILL_H / 2 + 1 : 4), Math.min(y1, y2) - Math.min(ABOVE, 16 + span * 0.14))
        }
        const c = (apex - (y1 + y2) / 8) / 0.75
        return { j, key, x1, y1, x2, y2, c, apex, down, w, pill: counts }
      })
    })
    // a pill only where it fits: not wider than its arc, and clear of the pills already placed, busiest first
    for (const row of out) {
      const placed: [number, number, number][] = []
      for (const a of [...row].sort((p, q) => q.j.count - p.j.count)) {
        if (!a.pill) continue
        const pw = pillWidth(a.j.count)
        const mid = (a.x1 + a.x2) / 2
        const clash = placed.some(([m, w, y]) => Math.abs(m - mid) < (w + pw) / 2 + 3 && Math.abs(y - a.apex) < PILL_H + 2)
        if (pw > Math.abs(a.x2 - a.x1) + 6 || clash) a.pill = false
        else placed.push([mid, pw, a.apex])
      }
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samples, shown, width, inner, columns, x, scale, trackHeight, counts, maxCount, lo, hi, rulerH])

  // ---- focus
  const initial = React.useMemo(() => {
    if (!defaultSelected) return null
    const s = samples.findIndex((x) => x.id === defaultSelected.sample)
    return s < 0 ? null : { s, key: keyOf(defaultSelected.junction) }
  }, [defaultSelected, samples])
  const firstKey = (si: number) => shown[si]?.slice().sort((a, b) => a.start - b.start || a.end - b.end)[0]
  const [hover, setHover] = React.useState<{ s: number; key: string } | null>(null)
  const [selected, setSelected] = React.useState<{ s: number; key: string } | null>(initial)
  const [cursor, setCursor] = React.useState<{ s: number; key: string } | null>(initial)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (cursor ?? (firstKey(0) ? { s: 0, key: keyOf(firstKey(0)!) } : null)) : selected)

  const focusOf = (a: { s: number; key: string } | null): SashimiFocus | null => {
    if (!a) return null
    const sample = samples[a.s]
    const j = shown[a.s]?.find((x) => keyOf(x) === a.key)
    if (!sample || !j) return null
    const all = sample.junctions
    const fromSum = all.filter((x) => x.start === j.start).reduce((n, x) => n + x.count, 0)
    const toSum = all.filter((x) => x.end === j.end).reduce((n, x) => n + x.count, 0)
    let exons: SashimiFocus["exons"]
    for (const t of transcripts ?? []) {
      const e = junctionExons(t, j)
      if (e) {
        exons = { transcript: t, ...e }
        break
      }
    }
    return { sample, junction: j, fromDonor: fromSum ? j.count / fromSum : 0, toAcceptor: toSum ? j.count / toSum : 0, exons }
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  const activeKey = active ? `${active.s}:${active.key}` : ""
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, minCount])

  const say = (a: { s: number; key: string } | null) => {
    const f = focusOf(a)
    if (!f) return ""
    const ex = f.exons ? `, exon ${f.exons.from} to ${f.exons.to}${f.exons.skipped.length ? `, skipping ${f.exons.skipped.join(" and ")}` : ""}` : ""
    return `${f.sample.name}: junction ${formatGenomic(f.junction.start)} to ${formatGenomic(f.junction.end)}${ex}, ${f.junction.count} reads, ${Math.round(f.fromDonor * 100)}% of the reads from its donor`
  }

  const onKeyDown = (ev: React.KeyboardEvent) => {
    const cur = cursor ?? (firstKey(0) ? { s: 0, key: keyOf(firstKey(0)!) } : null)
    if (!cur) return
    const keysIn = (si: number) => order.filter((k) => shown[si].some((j) => keyOf(j) === k))
    const here = keysIn(cur.s)
    const k = here.indexOf(cur.key)
    let next = cur
    if (ev.key === "ArrowRight") next = { s: cur.s, key: here[Math.min(here.length - 1, k + 1)] }
    else if (ev.key === "ArrowLeft") next = { s: cur.s, key: here[Math.max(0, k - 1)] }
    else if (ev.key === "Home") next = { s: cur.s, key: here[0] }
    else if (ev.key === "End") next = { s: cur.s, key: here[here.length - 1] }
    else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      const s = Math.max(0, Math.min(samples.length - 1, cur.s + (ev.key === "ArrowDown" ? 1 : -1)))
      const there = keysIn(s)
      if (!there.length) return
      // the same junction, else the one nearest in the shared order
      const key = there.includes(cur.key)
        ? cur.key
        : there.reduce((b, kk) => (Math.abs(order.indexOf(kk) - order.indexOf(cur.key)) < Math.abs(order.indexOf(b) - order.indexOf(cur.key)) ? kk : b))
      next = { s, key }
    } else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    if (!next.key) return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const bez = (a: Arc, t: number) => {
    const u = 1 - t
    return [
      u * u * u * a.x1 + 3 * u * u * t * a.x1 + 3 * u * t * t * a.x2 + t * t * t * a.x2,
      u * u * u * a.y1 + 3 * u * u * t * a.c + 3 * u * t * t * a.c + t * t * t * a.y2,
    ]
  }
  const hit = (ev: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect()
    const px = ev.clientX - r.left
    const py = ev.clientY - r.top
    const s = samples.findIndex((_, i) => py >= rowTop(i) && py < rowTop(i) + rowH)
    if (s < 0) return null
    let best: string | null = null
    let dist = 14
    for (const a of arcs[s] ?? []) {
      const mid = (a.x1 + a.x2) / 2
      if (a.pill && Math.abs(px - mid) < 18 && Math.abs(py - a.apex) < PILL_H / 2 + 2) {
        best = a.key
        dist = 0
        break
      }
      for (let i = 0; i <= 24; i++) {
        const [bx, by] = bez(a, i / 24)
        const d = Math.hypot(bx - px, by - py)
        if (d < dist) {
          dist = d
          best = a.key
        }
      }
    }
    return best ? { s, key: best } : null
  }

  // ---- ruler
  const ticks = React.useMemo(() => {
    if (!rulerH || !width) return []
    const raw = (hi - lo) / Math.max(2, Math.floor(inner / 110))
    const p = 10 ** Math.floor(Math.log10(raw))
    const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? p * 10
    const out: number[] = []
    for (let b = Math.ceil(lo / step) * step; b <= hi; b += step) out.push(b)
    return out
  }, [rulerH, width, lo, hi, inner])

  const label =
    ariaLabel ??
    `Sashimi plot of ${samples.length} sample${samples.length > 1 ? "s" : ""}, ${order.length} splice junctions: ${samples
      .map((s, si) => `${s.name}, ${shown[si].length} junctions`)
      .join("; ")}`

  const activeJ = active ? shown[active.s]?.find((j) => keyOf(j) === active.key) : undefined
  const guides = activeJ ? [x(Math.max(lo, activeJ.start)), x(Math.min(hi, activeJ.end) + 1)] : []

  return (
    <div data-slot="sashimi-plot" className={cn("grid w-full gap-1", className)} {...props}>
      <div
        ref={wrap}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        )}
        style={{ height: plotH }}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": Math.max(1, order.length),
              "aria-valuenow": Math.max(1, order.indexOf(cursor?.key ?? "") + 1),
              "aria-valuetext": say(selected ?? cursor) || label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerMove: (ev: React.PointerEvent) => setHover(hit(ev)),
              onPointerLeave: () => setHover(null),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = hit(ev)
                if (h) {
                  setSelected(h)
                  setCursor(h)
                }
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={plotH} aria-hidden className="block overflow-visible">
            <defs>
              {[...new Set(samples.map(colorOf))].map((c) => (
                <linearGradient key={c} id={`${uid}-${c}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={colorVar(c)} stopOpacity={0.42} />
                  <stop offset="100%" stopColor={colorVar(c)} stopOpacity={0.06} />
                </linearGradient>
              ))}
            </defs>

            {ticks.map((bp) => (
              <g key={bp}>
                <text x={x(bp)} y={11} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                  {formatGenomic(bp)}
                </text>
                <line x1={x(bp)} x2={x(bp)} y1={18} y2={plotH} stroke="var(--outline-variant)" strokeWidth={1.5} strokeDasharray="0 5" strokeLinecap="round" />
              </g>
            ))}

            {/* the junction in focus: its ends marked through every track */}
            {guides.map((gx, i) => (
              <line
                key={i}
                x1={gx}
                x2={gx}
                y1={rulerH}
                y2={plotH}
                stroke="var(--foreground)"
                strokeOpacity={0.4}
                strokeWidth={2}
                strokeDasharray="0 5"
                strokeLinecap="round"
              />
            ))}

            {samples.map((s, si) => {
              const c = colorOf(s)
              const fill = colorVar(c)
              const base = baseOf(si)
              const top = base - trackHeight
              const m = maxOf(si)
              const col = columns[si]
              // the area follows every column; the line only where there are reads to speak of,
              // so introns stay open instead of boxed in
              let outline = ""
              let line = ""
              if (col) {
                const floor = m * 0.05
                const yAt = (k: number) => base - (Math.min(m, col[Math.min(col.length - 1, k)]) / m) * trackHeight
                // points every 2px, joined by quadratic curves through their midpoints
                const step = smooth ? 2 : 1
                const pts: [number, number, boolean][] = []
                for (let k = 0; k <= col.length; k += step) pts.push([pad + Math.min(k, inner), yAt(k), col[Math.min(col.length - 1, k)] >= floor])
                const seg = (a: [number, number, boolean], b: [number, number, boolean]) =>
                  smooth ? `Q${a[0]},${a[1]} ${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2}` : `L${a[0]},${a[1]}L${b[0]},${a[1]}`
                outline = `M${pts[0][0]},${pts[0][1]}`
                let open = false
                for (let i = 0; i < pts.length - 1; i++) {
                  outline += seg(pts[i], pts[i + 1])
                  if (pts[i][2] && pts[i + 1][2]) {
                    if (!open) line += `M${pts[i][0]},${pts[i][1]}`
                    line += seg(pts[i], pts[i + 1])
                    open = true
                  } else open = false
                }
                const last = pts[pts.length - 1]
                outline += `L${last[0]},${last[1]}`
              }
              const area = outline ? `${outline}L${pad + inner},${base}L${pad},${base}Z` : ""
              const name = rowTop(si) + NAME_H - 8
              const anyActive = active != null
              return (
                <g key={s.id}>
                  <text x={pad} y={name} className="fill-foreground text-[0.75rem] font-medium">
                    {s.name}
                    {s.group && (
                      <tspan className="fill-muted-foreground font-normal" dx={8}>
                        {s.group}
                      </tspan>
                    )}
                  </text>
                  <text x={pad + inner} y={name} textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    0–{Math.round(m).toLocaleString("en-US")}
                  </text>
                  <line x1={pad} x2={pad + inner} y1={top} y2={top} stroke="var(--outline-variant)" strokeWidth={1.5} strokeDasharray="0 5" strokeLinecap="round" />
                  {area && <path d={area} fill={`url(#${uid}-${c})`} />}
                  {line && <path d={line} fill="none" stroke={fill} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}

                  {/* arcs: the one in focus last, so it is on top */}
                  {[...(arcs[si] ?? [])]
                    .sort((a, b) => Number(a.key === active?.key) - Number(b.key === active?.key))
                    .map((a) => {
                      const on = a.key === active?.key
                      const here = on && active?.s === si
                      const stroke = anyActive && !on ? `color-mix(in oklab, ${fill} 38%, var(--background))` : fill
                      const mid = (a.x1 + a.x2) / 2
                      const text = a.j.count.toLocaleString("en-US")
                      const pw = pillWidth(a.j.count)
                      return (
                        <g key={a.key}>
                          <path
                            d={`M${a.x1},${a.y1}C${a.x1},${a.c} ${a.x2},${a.c} ${a.x2},${a.y2}`}
                            fill="none"
                            stroke={here ? "var(--foreground)" : stroke}
                            strokeWidth={a.w + (here ? 0.5 : 0)}
                            strokeLinecap="round"
                          />
                          {here &&
                            [
                              [a.x1, a.y1],
                              [a.x2, a.y2],
                            ].map(([px, py], i) => <circle key={i} cx={px} cy={py} r={4.5} fill="var(--background)" stroke="var(--foreground)" strokeWidth={2.5} />)}
                          {(a.pill || here) && (
                            <g>
                              <rect
                                x={mid - pw / 2}
                                y={a.apex - PILL_H / 2}
                                width={pw}
                                height={PILL_H}
                                rx={PILL_H / 2}
                                fill={here ? "var(--foreground)" : `color-mix(in oklab, ${fill} ${anyActive && !on ? 12 : 26}%, var(--background))`}
                              />
                              <text
                                x={mid}
                                y={a.apex + 3.8}
                                textAnchor="middle"
                                fill={here ? "var(--background)" : anyActive && !on ? "var(--muted-foreground)" : "var(--foreground)"}
                                className="text-[0.6875rem] font-semibold tabular-nums"
                              >
                                {text}
                              </text>
                            </g>
                          )}
                        </g>
                      )
                    })}
                </g>
              )
            })}
          </svg>
        )}
      </div>
      {transcripts?.length ? (
        <GeneModel
          transcripts={transcripts}
          region={{ start: lo, end: hi }}
          introns={introns}
          intronShare={intronShare}
          exonNumbers={exonNumbers}
          size="sm"
          aria-label={`Gene model: ${transcripts.map((t) => t.name ?? t.id).join(", ")}`}
        />
      ) : null}
    </div>
  )
}

export { SashimiPlot, type SashimiPlotProps }
