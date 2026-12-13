"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Sample QC
 *
 * Quality metrics for every sample of a sequencing run in one table, read at
 * a glance, in the chart family's language:
 *
 * - A row per sample and a column per metric (reads, mapping rate,
 *   duplication, rRNA, genes detected, RIN): each value is a pill bar on a
 *   pale track, on its column's own scale, beside its number.
 * - Each metric can have a warn and a fail threshold, in the direction it
 *   should go (`direction: "min"` for a floor, `"max"` for a ceiling). The
 *   threshold is a tick on the track, and a value past it turns its bar
 *   amber or red and says so in words, never color alone.
 * - Each sample is marked by its worst metric, a summary over the table
 *   counts them, and the headers sort the table by a metric (or by status).
 * - Pointing at a row lights it; it is a real table, so a screen reader
 *   reads it as one.
 *
 *   <SampleQC samples={runs} metrics={[{ key: "reads", label: "Reads", unit: "M", warn: 20, fail: 10, direction: "min" }]} />
 *
 * Helpers: `qcStatus` (pass, warn or fail for one value against a metric).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
const PALETTE: Color[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "red"]

export type QCMetric = {
  key: string
  label: string
  unit?: string
  /** A floor (`min`: low is bad) or a ceiling (`max`: high is bad). */
  direction?: "min" | "max"
  warn?: number
  fail?: number
  /** The column's scale. Default: zero to the largest value or threshold. */
  max?: number
  format?: (v: number) => string
}

export type QCSample = {
  id: string
  /** A condition or batch, shown as a colored dot. */
  group?: string
  values: Record<string, number | null | undefined>
}

export type QCStatus = "pass" | "warn" | "fail" | "none"

/** Pass, warn or fail for one value against a metric's thresholds. */
export function qcStatus(value: number | null | undefined, m: QCMetric): QCStatus {
  if (value == null || !Number.isFinite(value)) return "none"
  const bad = (t?: number) => t != null && (m.direction === "max" ? value > t : value < t)
  if (bad(m.fail)) return "fail"
  if (bad(m.warn)) return "warn"
  return "pass"
}

const RANK: Record<QCStatus, number> = { fail: 3, warn: 2, pass: 1, none: 0 }
const WORDS: Record<QCStatus, string> = {
  fail: "Fails",
  warn: "Warning",
  pass: "Passes",
  none: "No data",
}

type SampleQCProps = Omit<React.ComponentProps<"div">, "children"> & {
  samples: QCSample[]
  metrics: QCMetric[]
  /** Colors by group; the rest take the palette in order. */
  colors?: Partial<Record<string, Color>>
  /** The bars' color for values that pass. Default blue. */
  color?: Color
  /** The counts over the table. Default true. */
  summary?: boolean
  /** Sorted by this metric (or "status") at first; default the samples' order. */
  defaultSort?: { key: string; descending?: boolean }
  onActiveChange?: (sample: (QCSample & { status: QCStatus }) | null) => void
}

function SampleQC({ samples, metrics, colors, color = "blue", summary = true, defaultSort, onActiveChange, className, ...props }: SampleQCProps) {
  const groups = [...new Set(samples.map((s) => s.group).filter((g): g is string => g != null))]
  const colorOf = React.useMemo(() => {
    const used = new Set(Object.values(colors ?? {}))
    const free = PALETTE.filter((c) => !used.has(c))
    let k = 0
    const m = new Map(groups.map((g) => [g, `var(--${colors?.[g] ?? free[k++ % free.length]})`]))
    return (g: string) => m.get(g)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.join("|"), colors])

  const status = React.useMemo(
    () =>
      samples.map((s) => {
        const each = metrics.map((m) => qcStatus(s.values[m.key], m))
        const worst = each.reduce<QCStatus>((a, b) => (RANK[b] > RANK[a] ? b : a), "none")
        return { each, worst }
      }),
    [samples, metrics],
  )
  const scale = React.useMemo(
    () =>
      metrics.map((m) => {
        if (m.max != null) return m.max
        let hi = Math.max(m.warn ?? 0, m.fail ?? 0)
        for (const s of samples) hi = Math.max(hi, s.values[m.key] ?? 0)
        return hi * 1.05 || 1
      }),
    [metrics, samples],
  )
  // one number of decimals per column (none for counts, one where any value has a fraction), so the numbers line up
  const decimals = React.useMemo(
    () =>
      metrics.map((m) =>
        samples.some((s) => {
          const v = s.values[m.key]
          return v != null && Math.abs(v) < 1000 && Math.round(v) !== v
        })
          ? 1
          : 0,
      ),
    [metrics, samples],
  )
  const counts = { fail: 0, warn: 0, pass: 0, none: 0 }
  for (const s of status) counts[s.worst]++

  const [sort, setSort] = React.useState<{
    key: string
    descending: boolean
  } | null>(defaultSort ? { key: defaultSort.key, descending: defaultSort.descending ?? false } : null)
  const order = React.useMemo(() => {
    const idx = samples.map((_, i) => i)
    if (!sort) return idx
    const val = (i: number) => (sort.key === "status" ? RANK[status[i].worst] : (samples[i].values[sort.key] ?? -Infinity))
    return idx.sort((a, b) => (sort.descending ? val(b) - val(a) : val(a) - val(b)))
  }, [samples, sort, status])
  const toggle = (key: string) => setSort((s) => (s?.key === key ? (s.descending ? null : { key, descending: true }) : { key, descending: key === "status" }))

  const [hover, setHover] = React.useState<number | null>(null)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(hover == null ? null : { ...samples[hover], status: status[hover].worst })
  }, [hover, samples, status])

  const hue = (st: QCStatus) => (st === "fail" ? "var(--red)" : st === "warn" ? "var(--amber)" : `var(--${color})`)
  const ariaSort = (key: string): React.AriaAttributes["aria-sort"] => (sort?.key === key ? (sort.descending ? "descending" : "ascending") : "none")
  const SortIcon = ({ k }: { k: string }) => (
    <svg
      viewBox="0 0 10 10"
      className={cn(
        "size-2.5 shrink-0 transition-transform",
        sort?.key === k ? "opacity-100" : "opacity-0 group-hover:opacity-50",
        sort?.key === k && !sort.descending && "rotate-180",
      )}
      aria-hidden
    >
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )

  return (
    <div data-slot="sample-qc" className={cn("grid w-full gap-4", className)} {...props}>
      {summary && (
        <div className="flex flex-wrap items-center gap-1.5 text-[0.75rem]">
          <span className="inline-flex h-7 items-center rounded-full bg-surface-container px-2.5 tabular-nums text-foreground">{samples.length} samples</span>
          {(["fail", "warn", "pass"] as const).map((k) =>
            counts[k] ? (
              <span
                key={k}
                className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 tabular-nums text-foreground"
                style={{
                  background: `color-mix(in oklab, ${hue(k)} 16%, var(--background))`,
                }}
              >
                <span className="size-2.5 rounded-full" style={{ background: hue(k) }} />
                {counts[k]} {k === "fail" ? "fail" : k === "warn" ? (counts[k] === 1 ? "warning" : "warnings") : "pass"}
              </span>
            ) : null,
          )}
          {groups.map((g) => (
            <span key={g} className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ background: colorOf(g) }} />
              {g}
            </span>
          ))}
        </div>
      )}
      <div className="w-full overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-[0.75rem]">
          <thead>
            <tr>
              <th scope="col" aria-sort={ariaSort("status")} className="pr-4 pb-2 pl-3 text-left font-medium text-muted-foreground">
                <button
                  type="button"
                  onClick={() => toggle("status")}
                  className="group inline-flex items-center gap-1 rounded-md outline-none focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Sample
                  <SortIcon k="status" />
                </button>
              </th>
              {metrics.map((m) => (
                <th key={m.key} scope="col" aria-sort={ariaSort(m.key)} className="min-w-[5.25rem] px-1.5 pb-2 align-bottom text-left font-medium text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => toggle(m.key)}
                    className="group inline-flex items-center gap-1 rounded-md text-left outline-none focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {m.label}
                    {m.unit && <span className="font-normal opacity-80">{m.unit}</span>}
                    <SortIcon k={m.key} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.map((i) => {
              const s = samples[i]
              const st = status[i]
              const here = hover === i
              return (
                <tr key={s.id} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="group/row">
                  <th scope="row" className={cn("rounded-l-full py-1.5 pr-4 pl-3 text-left font-medium whitespace-nowrap transition-colors", here && "bg-surface-container-high")}>
                    <span className="inline-flex items-center gap-2">
                      {s.group != null && <span className="size-2.5 rounded-full" style={{ background: colorOf(s.group) }} aria-hidden />}
                      <span className="text-foreground">{s.id}</span>
                      {s.group != null && <span className="sr-only">, {s.group}</span>}
                      {st.worst !== "pass" && st.worst !== "none" && (
                        <span
                          className="inline-flex h-5 items-center rounded-full px-2 text-[0.6875rem] font-semibold"
                          style={{
                            background: `color-mix(in oklab, ${hue(st.worst)} 18%, var(--background))`,
                            color: "var(--foreground)",
                          }}
                        >
                          {WORDS[st.worst]}
                        </span>
                      )}
                    </span>
                  </th>
                  {metrics.map((m, k) => {
                    const v = s.values[m.key]
                    const cs = st.each[k]
                    const max = scale[k]
                    const t = cs === "fail" ? m.fail : cs === "warn" ? m.warn : (m.warn ?? m.fail)
                    const fmt =
                      m.format ??
                      ((x: number) =>
                        Math.abs(x) >= 10000
                          ? `${(x / 1000).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}k`
                          : x.toLocaleString("en-US", { minimumFractionDigits: decimals[k], maximumFractionDigits: decimals[k] }))
                    return (
                      <td key={m.key} className={cn("px-1.5 py-1.5 transition-colors", here && "bg-surface-container-high", k === metrics.length - 1 && "rounded-r-full")}>
                        <div className="flex items-center gap-2">
                          <div className="relative h-2.5 min-w-6 flex-1 rounded-full bg-surface-container" aria-hidden>
                            {v != null && (
                              <div
                                className="absolute inset-y-0 left-0 rounded-full"
                                style={{
                                  width: `${Math.max(4, Math.min(100, (v / max) * 100))}%`,
                                  background: hue(cs),
                                }}
                              />
                            )}
                            {t != null && (
                              <div
                                className="absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded-full bg-foreground/45"
                                style={{
                                  left: `${Math.min(100, (t / max) * 100)}%`,
                                }}
                              />
                            )}
                          </div>
                          <span
                            className={cn(
                              "w-9 shrink-0 text-right tabular-nums",
                              cs === "fail" ? "font-semibold text-foreground" : cs === "warn" ? "font-medium text-foreground" : "text-muted-foreground",
                            )}
                          >
                            {v == null ? "–" : fmt(v)}
                            {(cs === "fail" || cs === "warn") && (
                              <span className="sr-only">
                                , {cs === "fail" ? "fails" : "warning"}: {m.direction === "max" ? "above" : "below"} {fmt(t!)}
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export { SampleQC, type SampleQCProps }
