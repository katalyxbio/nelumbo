"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { fitLogLogistic, logLogistic, type LogLogistic } from "@/registry/nelumbo/ui/dose-response-plot"

/**
 * Nelumbo Synergy Plot
 *
 * A two-drug dose matrix read the way combination screens are: what the
 * cells did, and how far that is from what the single drugs predict, in the
 * chart family's language:
 *
 * - Two grids of rounded tiles over the same doses: the response (% effect)
 *   in one hue, and the synergy score (observed minus expected, in points)
 *   on a diverging ramp, one hue for synergy and one for antagonism, with
 *   the score written in each tile that has room for it.
 * - The reference model is switched by chips: Bliss independence or the
 *   highest single agent (HSA). Expected effects come from a
 *   four-parameter log-logistic fitted to each drug alone (as
 *   SynergyFinder does), so one noisy well does not set a prediction.
 * - The mean score over the combination cells in a pill, and the most
 *   synergistic 3 by 3 area outlined on the grid with its own mean.
 * - Pointing at a tile reads off the doses, the observed and the expected
 *   effect; `selectable` walks the tiles with the arrows and
 *   `onActiveChange` gets the one in focus.
 *
 *   <SynergyPlot rows={[0, 10, 100]} columns={[0, 1, 10]} effect={[[0, 10, 40], [20, 35, 70], [55, 70, 90]]} />
 *
 * `synergyMatrix`, `synergyScore` and `doseFor` are the arithmetic on its own.
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type SynergyModel = "bliss" | "hsa"
const MODELS: { id: SynergyModel; label: string; note: string }[] = [
  { id: "bliss", label: "Bliss", note: "independent actions" },
  { id: "hsa", label: "HSA", note: "the better single drug" },
]

export type SynergyFocus = { row: number; column: number; rowDose: number; columnDose: number; observed: number; expected: number; score: number } | null

type SynergyPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Doses of the drug on the rows, zero first. */
  rows: number[]
  /** Doses of the drug on the columns, zero first. */
  columns: number[]
  /** Effect in percent, `effect[row][column]`: 0 for untreated, 100 for everything killed. */
  effect: number[][]
  rowName?: string
  columnName?: string
  unit?: string
  model?: SynergyModel
  /** Hues for synergy and antagonism. */
  colors?: [Color, Color]
  selectable?: boolean
  onActiveChange?: (focus: SynergyFocus) => void
}

/** The dose of a log-logistic drug that gives `effect`, or null when the curve never reaches it. */
export function doseFor(fit: LogLogistic, effect: number): number | null {
  const { b, c, d, e } = fit
  if (!(Math.abs(d - c) > 1e-9)) return null
  const q = (d - c) / (effect - c) - 1
  if (!(q > 0) || !Number.isFinite(q) || b === 0) return null
  const x = e * q ** (1 / b)
  return Number.isFinite(x) ? x : null
}

function fitSingle(doses: number[], effects: number[]) {
  return fitLogLogistic(doses.map((x, i) => [x, effects[i]] as [number, number]))
}

/** Expected effect, observed effect and score for every cell; zero-dose cells score 0. */
export function synergyMatrix(rows: number[], columns: number[], effect: number[][], model: SynergyModel = "bliss") {
  const fitA = fitSingle(rows, effect.map((r) => r[0]))
  const fitB = fitSingle(columns, effect[0])
  const single = (fit: LogLogistic, x: number) => logLogistic(x, fit)
  const expected = rows.map((a, i) =>
    columns.map((b, j) => {
      if (a === 0 && b === 0) return effect[i][j]
      if (a === 0) return effect[i][j]
      if (b === 0) return effect[i][j]
      const ea = single(fitA, a)
      const eb = single(fitB, b)
      if (model === "hsa") return Math.max(ea, eb)
      return ea + eb - (ea * eb) / 100
    }),
  )
  const score = effect.map((r, i) => r.map((v, j) => (rows[i] === 0 || columns[j] === 0 ? 0 : v - expected[i][j])))
  return { expected, score, fitRow: fitA, fitColumn: fitB }
}

/** Mean score over the cells where both drugs are present, and the best 3 by 3 area of the grid. */
export function synergyScore(rows: number[], columns: number[], score: number[][]) {
  let sum = 0
  let n = 0
  rows.forEach((a, i) => columns.forEach((b, j) => a > 0 && b > 0 && ((sum += score[i][j]), n++)))
  let best: { row: number; column: number; mean: number } | null = null
  for (let i = 0; i + 3 <= rows.length; i++)
    for (let j = 0; j + 3 <= columns.length; j++) {
      let s = 0
      for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) s += score[i + p][j + q]
      if (!best || s / 9 > best.mean) best = { row: i, column: j, mean: s / 9 }
    }
  return { mean: n ? sum / n : 0, area: best }
}

const fmtDose = (v: number) => (v === 0 ? "0" : v >= 100 ? Math.round(v).toString() : v >= 10 ? v.toFixed(0) : v >= 1 ? +v.toFixed(1) + "" : +v.toPrecision(2) + "")
const sgn = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`

function SynergyPlot({
  rows,
  columns,
  effect,
  rowName = "Drug A",
  columnName = "Drug B",
  unit = "nM",
  model: modelProp,
  colors = ["blue", "orange"],
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: SynergyPlotProps) {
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

  const [modelState, setModel] = React.useState<SynergyModel>("bliss")
  const model = modelProp ?? modelState
  const syn = `var(--${colors[0]})`
  const ant = `var(--${colors[1]})`
  const base = "var(--brand)"
  const m = React.useMemo(() => synergyMatrix(rows, columns, effect, model), [rows, columns, effect, model])
  const summary = React.useMemo(() => synergyScore(rows, columns, m.score), [rows, columns, m])
  const nr = rows.length
  const nc = columns.length
  const maxAbs = Math.max(10, ...m.score.flat().map(Math.abs))

  const side = width >= 720
  const LAB = 64
  const gap = 28
  const panelW = side ? (width - gap) / 2 : width
  const cw = Math.max(26, Math.min(76, (panelW - LAB) / nc))
  const chh = Math.min(cw, 58)
  const gridW = cw * nc
  const gridH = chh * nr
  const TOP = 34
  const panelH = TOP + gridH + 46
  const total = side ? panelH : panelH * 2 + 16
  const cellX = (p: number, j: number) => (side ? p * (panelW + gap) : 0) + LAB + j * cw
  const cellY = (p: number, i: number) => (side ? 0 : p * (panelH + 16)) + TOP + (nr - 1 - i) * chh

  const [hover, setHover] = React.useState<[number, number] | null>(null)
  const [cursor, setCursor] = React.useState<[number, number]>([Math.min(2, nr - 1), Math.min(2, nc - 1)])
  const [selected, setSelected] = React.useState<[number, number] | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    if (!active) return cb.current?.(null)
    const [i, j] = active
    cb.current?.({ row: i, column: j, rowDose: rows[i], columnDose: columns[j], observed: effect[i][j], expected: m.expected[i][j], score: m.score[i][j] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.[0], active?.[1], m])

  const at = (ev: React.PointerEvent): [number, number] | null => {
    const r = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - r.left
    const my = ev.clientY - r.top
    for (let p = 0; p < 2; p++)
      for (let i = 0; i < nr; i++)
        for (let j = 0; j < nc; j++) {
          const x = cellX(p, j)
          const y = cellY(p, i)
          if (mx >= x && mx < x + cw && my >= y && my < y + chh) return [i, j]
        }
    return null
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    let [i, j] = cursor
    if (ev.key === "ArrowRight") j = Math.min(nc - 1, j + 1)
    else if (ev.key === "ArrowLeft") j = Math.max(0, j - 1)
    else if (ev.key === "ArrowUp") i = Math.min(nr - 1, i + 1)
    else if (ev.key === "ArrowDown") i = Math.max(0, i - 1)
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor([i, j])
    setSelected([i, j])
  }

  const label = ariaLabel ?? `${rowName} by ${columnName} dose matrix: ${MODELS.find((x) => x.id === model)!.label} synergy score ${sgn(summary.mean)}`
  const tint = (v: number) => (v >= 0 ? syn : ant)
  const pct = (v: number) => Math.round(Math.min(1, Math.abs(v) / maxAbs) * 78)
  const ac = active && active[0] >= 0 ? active : null

  const tile = (p: number, i: number, j: number) => {
    const v = p === 0 ? effect[i][j] : m.score[i][j]
    const fill = p === 0 ? `color-mix(in oklab, ${base} ${Math.round(Math.max(0, Math.min(100, v)) * 0.8)}%, var(--surface-container))` : `color-mix(in oklab, ${tint(v)} ${pct(v)}%, var(--surface-container))`
    const dark = p === 0 ? v > 55 : pct(v) > 45
    const x = cellX(p, j)
    const y = cellY(p, i)
    const isActive = ac && ac[0] === i && ac[1] === j
    return (
      <g key={`${p}-${i}-${j}`}>
        <rect x={x + 2} y={y + 2} width={cw - 4} height={chh - 4} rx={Math.min(12, (chh - 4) / 3)} fill={fill} stroke={isActive ? "var(--foreground)" : "none"} strokeWidth={2} />
        {cw >= 40 && (
          <text x={x + cw / 2} y={y + chh / 2} dy="0.35em" textAnchor="middle" className="text-[0.6875rem] font-[600] tabular-nums" fill={dark ? "var(--background)" : "var(--foreground)"} opacity={p === 1 && (rows[i] === 0 || columns[j] === 0) ? 0.4 : 1}>
            {p === 0 ? Math.round(v) : rows[i] === 0 || columns[j] === 0 ? "" : sgn(v, Math.abs(v) < 10 ? 1 : 0)}
          </text>
        )}
      </g>
    )
  }

  return (
    <div data-slot="synergy-plot" className={cn("grid w-full gap-3", className)} {...props}>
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
              "aria-valuemax": nr * nc - 1,
              "aria-valuenow": cursor[0] * nc + cursor[1],
              "aria-valuetext": ac ? `${rowName} ${fmtDose(rows[ac[0]])} ${unit}, ${columnName} ${fmtDose(columns[ac[1]])} ${unit}: effect ${effect[ac[0]][ac[1]].toFixed(0)}%, score ${sgn(m.score[ac[0]][ac[1]])}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const h = at(ev)
                setSelected(h)
                if (h) setCursor(h)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
            {[0, 1].map((p) => (
              <g key={p}>
                <text x={cellX(p, 0)} y={(side ? 0 : p * (panelH + 16)) + 14} className="fill-muted-foreground text-[0.75rem] font-[500]">
                  {p === 0 ? "Effect (% of untreated)" : `${MODELS.find((x) => x.id === model)!.label} synergy score (points)`}
                </text>
                {rows.map((a, i) => (
                  <text key={`r${i}`} x={cellX(p, 0) - 8} y={cellY(p, i) + chh / 2} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    {fmtDose(a)}
                  </text>
                ))}
                {columns.map((b, j) => (
                  <text key={`c${j}`} x={cellX(p, j) + cw / 2} y={cellY(p, 0) + chh + 15} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] tabular-nums">
                    {fmtDose(b)}
                  </text>
                ))}
                <text x={cellX(p, 0) + gridW} y={cellY(p, 0) + chh + 34} textAnchor="end" className="fill-muted-foreground text-[0.75rem]">
                  {`${columnName} (${unit})`}
                </text>
                <text x={cellX(p, 0) - 8} y={(side ? 0 : p * (panelH + 16)) + TOP - 8} textAnchor="end" className="fill-muted-foreground text-[0.6875rem]">
                  {rowName}
                </text>
                {rows.map((_, i) => columns.map((_, j) => tile(p, i, j)))}
              </g>
            ))}
            {summary.area && (
              <g>
                <rect
                  x={cellX(1, summary.area.column) + 1}
                  y={cellY(1, summary.area.row + 2) + 1}
                  width={cw * 3 - 2}
                  height={chh * 3 - 2}
                  rx={14}
                  fill="none"
                  stroke="var(--foreground)"
                  strokeWidth={2}
                  strokeDasharray="6 5"
                />
              </g>
            )}
            {(() => {
              const txt = `Mean score ${sgn(summary.mean)}`
              const w = txt.length * 6.6 + 24
              const px = cellX(1, 0) + gridW - w
              const py = (side ? 0 : panelH + 16) + 2
              const c = tint(summary.mean)
              return (
                <g>
                  <rect x={px} y={py} width={w} height={22} rx={11} fill={`color-mix(in oklab, ${c} 18%, var(--background))`} />
                  <text x={px + w / 2} y={py + 11} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[600] tabular-nums">
                    {txt}
                  </text>
                </g>
              )
            })()}
            {ac &&
              (() => {
                const [i, j] = ac
                const tw = 220
                const th = 92
                const p = 1
                let tx = cellX(p, j) + cw + 6
                if (tx + tw > width) tx = cellX(p, j) - tw - 6
                const ty = Math.max(0, Math.min(total - th, cellY(p, i) + chh / 2 - th / 2))
                const rowsT: [string, string][] = [
                  ["Observed", `${effect[i][j].toFixed(0)}%`],
                  ["Expected", `${m.expected[i][j].toFixed(0)}%`],
                  ["Score", sgn(m.score[i][j])],
                ]
                return (
                  <g>
                    <rect x={tx} y={ty} width={tw} height={th} rx={12} fill="var(--inverse-surface)" />
                    <text x={tx + 12} y={ty + 20} className="text-[0.6875rem] font-[600]" fill="var(--inverse-foreground)">
                      {`${fmtDose(rows[i])} + ${fmtDose(columns[j])} ${unit}`}
                    </text>
                    {rowsT.map(([k, v], r) => (
                      <g key={k}>
                        <text x={tx + 12} y={ty + 42 + r * 20} className="text-[0.75rem]" fill="var(--inverse-foreground)" opacity={0.75}>
                          {k}
                        </text>
                        <text x={tx + tw - 12} y={ty + 42 + r * 20} textAnchor="end" className="text-[0.75rem] font-[600] tabular-nums" fill="var(--inverse-foreground)">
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
      <div className="flex flex-wrap items-center gap-1.5">
        {!modelProp && (
          <div role="radiogroup" aria-label="Reference model" className="inline-flex gap-1.5">
            {MODELS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={model === x.id}
                onClick={() => setModel(x.id)}
                className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[0.75rem] text-foreground transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring"
                style={{ background: `color-mix(in oklab, ${syn} ${model === x.id ? 26 : 10}%, transparent)` }}
              >
                {x.label}
                <span className="text-muted-foreground">{x.note}</span>
              </button>
            ))}
          </div>
        )}
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem]" style={{ background: `color-mix(in oklab, ${syn} 14%, transparent)` }}>
          <span className="size-2.5 rounded-full" style={{ background: syn }} />
          Synergy
        </span>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem]" style={{ background: `color-mix(in oklab, ${ant} 14%, transparent)` }}>
          <span className="size-2.5 rounded-full" style={{ background: ant }} />
          Antagonism
        </span>
        {summary.area && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-muted-foreground">
            <span className="inline-block size-3 rounded-[4px] border-[1.5px] border-dashed border-foreground" />
            {`Best 3 by 3 area ${sgn(summary.area.mean)}`}
          </span>
        )}
      </div>
    </div>
  )
}

export { SynergyPlot, type SynergyPlotProps }
