"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Pathway Plot
 *
 * The result of a pathway enrichment as a bubble per pathway: a row each,
 * sorted by p, the bubble placed at −log10 p and sized by how many of the
 * pathway's metabolites were measured, holding how many of those changed.
 *
 * - A pathway under `alpha` is a solid bubble in its hue; one over it a pale
 *   container, so what passes reads first. A dotted rule marks `alpha`.
 * - The pathway's name sits at the left of its row, cut short with an
 *   ellipsis when the plot is narrow (the full name is in the focus pill).
 * - Pointing at a row, or the arrows once `selectable` makes the plot a
 *   keyboard stop, focus a pathway: its row is tinted, an inverse pill says
 *   "5 of 5 changed, p 0.047" and `onActiveChange` gets the pathway.
 *
 *   <PathwayPlot pathways={[{ name: "TCA cycle", measured: 3, hits: 2, p: 0.04 }]} />
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type Pathway = { name: string; id?: string; size?: number; measured: number; hits: number; p: number; metabolites?: string[] }
export type PathwayFocus = Pathway | null

type PathwayPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  pathways: Pathway[]
  alpha?: number
  color?: Color
  rowHeight?: number
  labelWidth?: number
  selectable?: boolean
  onActiveChange?: (focus: PathwayFocus) => void
}

function PathwayPlot({
  pathways,
  alpha = 0.05,
  color = "amber",
  rowHeight = 36,
  labelWidth = 290,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: PathwayPlotProps) {
  const rows = React.useMemo(() => [...pathways].sort((a, b) => a.p - b.p), [pathways])
  const lp = (p: number) => -Math.log10(Math.max(p, 1e-300))
  const top = Math.max(lp(alpha) * 1.25, ...rows.map((r) => lp(r.p)))
  const step = top > 6 ? 2 : top > 3 ? 1 : 0.5
  const max = Math.ceil(top / step) * step
  const ticks: number[] = []
  for (let t = 0; t <= max + 1e-9; t += step) ticks.push(Math.round(t * 10) / 10)
  const most = Math.max(...rows.map((r) => r.measured))
  const radius = (m: number) => 6 + 10 * Math.sqrt(m / most)
  const hue = `var(--${color})`

  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(active == null ? null : rows[active])
  }, [active, rows])

  const onKeyDown = (ev: React.KeyboardEvent) => {
    let next = cursor
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") next = Math.min(rows.length - 1, cursor + 1)
    else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") next = Math.max(0, cursor - 1)
    else if (ev.key === "Home") next = 0
    else if (ev.key === "End") next = rows.length - 1
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const x = (v: number) => `${(v / max) * 100}%`
  const aria = ariaLabel ?? `Pathway enrichment of ${rows.length} pathways; ${rows.filter((r) => r.p < alpha).length} under p ${alpha}`

  return (
    <div
      data-slot="pathway-plot"
      className={cn(
        "w-full select-none outline-none",
        selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className,
      )}
      onPointerLeave={() => setHover(null)}
      {...(selectable
        ? {
            role: "listbox",
            tabIndex: 0,
            "aria-label": aria,
            "aria-activedescendant": active != null ? `pathway-${active}` : undefined,
            onKeyDown,
            onFocus: () => setFocused(true),
            onBlur: () => setFocused(false),
          }
        : { role: "img", "aria-label": aria })}
      {...props}
    >
      <div className="mb-2 flex items-baseline justify-between text-[0.75rem] font-[520] text-muted-foreground">
        <span>Pathway</span>
        <span>Size: metabolites measured. Number: those that changed</span>
      </div>
      <div className="relative">
        {rows.map((r, i) => {
          const on = r.p < alpha
          const rad = radius(r.measured)
          const isActive = active === i
          return (
            <div
              key={r.id ?? r.name}
              id={`pathway-${i}`}
              role={selectable ? "option" : undefined}
              aria-selected={selectable ? isActive : undefined}
              className={cn("flex items-center rounded-full transition-colors", isActive && "bg-surface-container")}
              style={{ height: rowHeight }}
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => {
                setSelected(i)
                setCursor(i)
              }}
            >
              <span
                className={cn("shrink-0 truncate pl-3 pr-3 text-[0.8125rem]", on ? "font-[560] text-foreground" : "text-muted-foreground")}
                style={{ width: `min(${labelWidth}px, 46%)` }}
              >
                {r.name}
              </span>
              <span className="relative h-full flex-1 mr-5">
                <span className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-surface-container-high" style={{ left: 0, width: x(lp(r.p)) }} />
                <span
                  className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[0.6875rem] font-[620] tabular-nums"
                  style={{
                    left: x(lp(r.p)),
                    width: rad * 2,
                    height: rad * 2,
                    background: on ? hue : `color-mix(in oklab, ${hue} 22%, var(--background))`,
                    color: on ? "var(--background)" : "var(--foreground)",
                  }}
                >
                  {rad >= 9 ? r.hits : ""}
                </span>
                {isActive && (
                  <span
                    className="pointer-events-none absolute top-1/2 z-10 -translate-y-1/2 whitespace-nowrap rounded-full bg-inverse-surface px-2.5 py-1 text-[0.75rem] font-[620] text-inverse-foreground tabular-nums"
                    style={lp(r.p) / max > 0.55 ? { right: `calc(${100 - (lp(r.p) / max) * 100}% + ${rad + 6}px)` } : { left: `calc(${x(lp(r.p))} + ${rad + 6}px)` }}
                  >
                    {r.hits} of {r.measured} changed, p {r.p < 0.001 ? r.p.toExponential(1) : r.p.toPrecision(2)}
                  </span>
                )}
              </span>
            </div>
          )
        })}
        <div className="pointer-events-none absolute inset-y-0 right-5" style={{ left: `min(${labelWidth}px, 46%)` }}>
          <span className="absolute inset-y-0 border-l-2 border-dotted border-outline" style={{ left: x(lp(alpha)) }} />
        </div>
      </div>
      <div className="relative mr-5 mt-2 h-8" style={{ marginLeft: `min(${labelWidth}px, 46%)` }}>
        <span className="absolute inset-x-0 top-0 h-[1.5px] rounded-full bg-outline" />
        {ticks.map((t) => (
          <span key={t} className="absolute top-1.5 -translate-x-1/2 text-[0.75rem] font-[520] tabular-nums text-muted-foreground" style={{ left: x(t) }}>
            {t}
          </span>
        ))}
        <span
          className="absolute -translate-x-1/2 top-1.5 whitespace-nowrap rounded-full bg-surface-container px-2 text-[0.6875rem] font-[560] text-muted-foreground"
          style={{ left: x(lp(alpha)), top: -26 }}
        >
          p {alpha}
        </span>
      </div>
      <div className="mr-5 text-right text-[0.75rem] font-[520] text-muted-foreground">−log10 p</div>
    </div>
  )
}

export { PathwayPlot, type PathwayPlotProps }
