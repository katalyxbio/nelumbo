"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Pedigree
 *
 * A family drawn with the standard symbols (Bennett et al., NSGC), in the
 * chart family's language:
 *
 * - Squares for males, circles for females, diamonds when the sex is not
 *   known, all softly rounded. Affected people are filled in full colour,
 *   unaffected ones in a pale tone; with several traits the symbol is split
 *   into one slice per trait. A carrier has a dot in the middle, a deceased
 *   person a slash, the proband an arrow.
 * - Couples are joined by a line, a sibship hangs below them, and each
 *   generation is numbered in roman numerals down the left, each person by
 *   position ("II-3") unless they have a name.
 * - Laid out from the parents given, founders first; a spouse with no
 *   parents in the family stands beside their partner.
 * - Pointing at someone rings them and names them with what they have;
 *   `selectable` makes the family one keyboard stop where Left and Right
 *   walk a generation, Up goes to a parent and Down to a child, and
 *   `onActiveChange` gets the person.
 *
 *   <Pedigree people={family} traits={[{ name: "Breast cancer", color: "pink" }]} />
 *
 * Helpers: `parseFam` (PLINK .fam / .ped's first six columns to people).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"

export type PedigreePerson = {
  id: string
  sex?: "male" | "female" | "unknown"
  father?: string
  mother?: string
  /** A partner with whom there are no children in the family. */
  spouse?: string
  /** true for the first trait, or the names of the traits they have. */
  affected?: boolean | string[]
  carrier?: boolean
  deceased?: boolean
  proband?: boolean
  /** Shown under the symbol instead of the generation's number. */
  name?: string
  /** Small lines under the name: an age, a genotype. */
  notes?: string[]
}
export type PedigreeTrait = { name: string; color?: Color }
export type PedigreeFocus = (PedigreePerson & { generation: number; number: string }) | null

/** People from a PLINK .fam (or a .ped's first six columns): family, id, father, mother, sex (1 male, 2 female), phenotype (2 affected). */
export function parseFam(text: string, family?: string): PedigreePerson[] {
  const out: PedigreePerson[] = []
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith("#")) continue
    const [fid, iid, pat, mat, sex, pheno] = t.split(/\s+/)
    if (!iid || (family && fid !== family)) continue
    out.push({
      id: iid,
      father: pat && pat !== "0" ? pat : undefined,
      mother: mat && mat !== "0" ? mat : undefined,
      sex: sex === "1" ? "male" : sex === "2" ? "female" : "unknown",
      affected: pheno === "2",
    })
  }
  const ids = new Set(out.map((p) => p.id))
  // a parent named but not listed is left out, as PLINK does
  for (const p of out) {
    if (p.father && !ids.has(p.father)) p.father = undefined
    if (p.mother && !ids.has(p.mother)) p.mother = undefined
  }
  return out
}

type Couple = { a?: string; b?: string; kids: string[] }
type Block = { row: string[]; couples: Couple[]; kids: Block[]; width: number; depth: number }

function layout(people: PedigreePerson[]) {
  const by = new Map(people.map((p) => [p.id, p]))
  const parentsIn = (id: string) => {
    const p = by.get(id)
    return !!p && ((!!p.father && by.has(p.father)) || (!!p.mother && by.has(p.mother)))
  }
  // couples, in the order their first child (or spouse link) appears
  const couples = new Map<string, Couple>()
  const coupleOf = (f?: string, m?: string) => {
    const a = f && by.has(f) ? f : undefined
    const b = m && by.has(m) ? m : undefined
    const key = `${a ?? ""}|${b ?? ""}`
    let c = couples.get(key)
    if (!c) couples.set(key, (c = { a, b, kids: [] }))
    return c
  }
  for (const p of people) {
    if (parentsIn(p.id)) coupleOf(p.father, p.mother).kids.push(p.id)
    if (p.spouse && by.has(p.spouse)) {
      const s = by.get(p.spouse)!
      const male = p.sex === "male" || s.sex === "female"
      if (![...couples.values()].some((c) => (c.a === p.id && c.b === s.id) || (c.a === s.id && c.b === p.id))) coupleOf(male ? p.id : s.id, male ? s.id : p.id)
    }
  }
  const couplesOf = (id: string) => [...couples.values()].filter((c) => c.a === id || c.b === id)
  const placed = new Set<string>()
  const owned = new Set<Couple>()

  const build = (id: string, depth: number): Block => {
    placed.add(id)
    const mine = couplesOf(id).filter((c) => !owned.has(c))
    const left: string[] = []
    const right: string[] = []
    const cs: Couple[] = []
    for (const c of mine) {
      const other = c.a === id ? c.b : c.a
      owned.add(c)
      cs.push(c)
      if (other && !placed.has(other) && !parentsIn(other)) {
        placed.add(other)
        // a male partner on the left, a female on the right; a second partner on the other side
        const male = by.get(other)?.sex === "male"
        if ((male && !left.length) || right.length) left.unshift(other)
        else right.push(other)
      }
    }
    const row = [...left, id, ...right]
    const kids: Block[] = []
    // children under the couple they belong to, couples in the row's order
    cs.sort((p, q) => row.indexOf((p.a === id ? p.b : p.a) ?? id) - row.indexOf((q.a === id ? q.b : q.a) ?? id))
    for (const c of cs) for (const k of c.kids) if (!placed.has(k)) kids.push(build(k, depth + 1))
    const kw = kids.reduce((s, k) => s + k.width, 0) + Math.max(0, kids.length - 1) * 0.15
    return { row, couples: cs, kids, width: Math.max(row.length, kw), depth }
  }

  const roots: Block[] = []
  for (const p of people) {
    if (placed.has(p.id) || parentsIn(p.id)) continue
    // a founder married to someone with parents is placed beside them
    if (couplesOf(p.id).some((c) => { const o = c.a === p.id ? c.b : c.a; return !!o && parentsIn(o) })) continue
    roots.push(build(p.id, 0))
  }
  for (const p of people) if (!placed.has(p.id)) roots.push(build(p.id, 0))

  const pos = new Map<string, { x: number; gen: number }>()
  const place = (b: Block, left: number) => {
    const kw = b.kids.reduce((s, k) => s + k.width, 0) + Math.max(0, b.kids.length - 1) * 0.15
    const c = left + b.width / 2
    b.row.forEach((id, i) => pos.set(id, { x: c + i - (b.row.length - 1) / 2, gen: b.depth }))
    let x = left + (b.width - kw) / 2
    for (const k of b.kids) {
      place(k, x)
      x += k.width + 0.15
    }
  }
  let x = 0
  for (const r of roots) {
    place(r, x)
    x += r.width + 0.6
  }
  const slots = Math.max(1, x - 0.6)
  const gens = Math.max(0, ...[...pos.values()].map((p) => p.gen)) + 1
  // numbers within each generation, left to right
  const number = new Map<string, string>()
  for (let g = 0; g < gens; g++)
    [...pos.entries()]
      .filter(([, p]) => p.gen === g)
      .sort((p, q) => p[1].x - q[1].x)
      .forEach(([id], i) => number.set(id, `${ROMAN[g] ?? g + 1}-${i + 1}`))
  return { pos, couples: [...couples.values()], slots, gens, number, by }
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]

type PedigreeProps = Omit<React.ComponentProps<"div">, "children"> & {
  people: PedigreePerson[]
  /** The traits `affected` names; a plain `affected: true` is the first. Default one trait in `color`. */
  traits?: PedigreeTrait[]
  color?: Color
  /** Room per person in px, at most. Default 76. */
  unit?: number
  legend?: boolean
  selectable?: boolean
  onActiveChange?: (focus: PedigreeFocus) => void
}

const GUTTER = 34
const ROW = 124

function Pedigree({ people, traits, color = "red", unit = 76, legend = true, selectable = false, onActiveChange, className, "aria-label": ariaLabel, ...props }: PedigreeProps) {
  const wrap = React.useRef<HTMLDivElement>(null)
  const uid = React.useId().replace(/:/g, "")
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const L = React.useMemo(() => layout(people), [people])
  const tr: Required<PedigreeTrait>[] = (traits?.length ? traits : [{ name: "Affected", color }]).map((t) => ({ name: t.name, color: t.color ?? color }))
  const u = Math.max(40, Math.min(unit, (width - GUTTER - 8) / L.slots))
  const inner = GUTTER + L.slots * u + 8
  const S = Math.min(30, u * 0.46)
  const px = (id: string) => GUTTER + 4 + (L.pos.get(id)!.x + 0.5) * u
  const py = (id: string) => 22 + L.pos.get(id)!.gen * ROW + S / 2
  const height = 22 + L.gens * ROW - 18

  const traitsOf = (p: PedigreePerson) => (p.affected === true ? [tr[0]] : Array.isArray(p.affected) ? tr.filter((t) => (p.affected as string[]).includes(t.name)) : [])
  const nameOf = (p: PedigreePerson) => p.name ?? L.number.get(p.id) ?? p.id

  // ---- focus
  const order = React.useMemo(() => [...L.pos.entries()].sort((p, q) => p[1].gen - q[1].gen || p[1].x - q[1].x).map(([id]) => id), [L])
  const [hover, setHover] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<string | null>(null)
  const [cursor, setCursor] = React.useState<string | null>(null)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? (cursor ?? people.find((p) => p.proband)?.id ?? order[0]) : selected)
  const focusOf = (id: string | null): PedigreeFocus => {
    const p = id ? L.by.get(id) : undefined
    return p ? { ...p, generation: L.pos.get(p.id)!.gen + 1, number: L.number.get(p.id)! } : null
  }
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, people])

  const at = (ev: React.PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left + wrap.current!.scrollLeft
    const my = ev.clientY - b.top
    let best: string | null = null
    let bd = (S * 0.9) ** 2
    for (const id of order) {
      const d = (px(id) - mx) ** 2 + (py(id) - my) ** 2
      if (d < bd) {
        bd = d
        best = id
      }
    }
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const cur = active ?? order[0]
    if (!cur) return
    const me = L.by.get(cur)!
    const g = L.pos.get(cur)!.gen
    const row = order.filter((id) => L.pos.get(id)!.gen === g)
    let next: string | undefined
    if (ev.key === "ArrowRight") next = row[Math.min(row.length - 1, row.indexOf(cur) + 1)]
    else if (ev.key === "ArrowLeft") next = row[Math.max(0, row.indexOf(cur) - 1)]
    else if (ev.key === "ArrowUp") next = [me.father, me.mother].find((id) => id && L.pos.has(id))
    else if (ev.key === "ArrowDown") next = order.find((id) => { const p = L.by.get(id)!; return p.father === cur || p.mother === cur })
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    if (next) {
      setCursor(next)
      setSelected(next)
    }
  }

  const describe = (p: PedigreePerson) => {
    const t = traitsOf(p).map((x) => x.name)
    const bits = [t.length ? (tr.length > 1 || traits?.length ? t.join(", ") : "affected") : "unaffected", p.carrier && "carrier", p.deceased && "deceased", p.proband && "proband"].filter(Boolean)
    return bits.join(", ")
  }
  const f = focusOf(selected ?? (focused ? cursor : null))
  const affectedCount = people.filter((p) => traitsOf(p).length).length
  const label =
    ariaLabel ??
    `Pedigree of ${people.length} people over ${L.gens} generations, ${affectedCount} affected${people.find((p) => p.proband) ? `; proband ${nameOf(people.find((p) => p.proband)!)}` : ""}`

  // the symbol's shape, centred on 0,0
  const shape = (p: PedigreePerson, s: number, props: React.SVGProps<SVGElement> = {}) =>
    p.sex === "female" ? (
      <circle r={s / 2} {...(props as React.SVGProps<SVGCircleElement>)} />
    ) : p.sex === "male" ? (
      <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.2} {...(props as React.SVGProps<SVGRectElement>)} />
    ) : (
      <rect x={-s * 0.36} y={-s * 0.36} width={s * 0.72} height={s * 0.72} rx={s * 0.14} transform="rotate(45)" {...(props as React.SVGProps<SVGRectElement>)} />
    )
  const pale = "color-mix(in oklab, var(--outline-variant) 75%, var(--background))"
  const line = "var(--outline)"

  return (
    <div data-slot="pedigree" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrap}
        className={cn("relative w-full overflow-x-auto select-none outline-none", selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring")}
        style={{ height }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 0,
              "aria-valuemax": order.length - 1,
              "aria-valuenow": f ? order.indexOf(f.id) : 0,
              "aria-valuetext": f ? `${nameOf(f)}, generation ${f.generation}, ${describe(f)}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const id = at(ev)
                setSelected(id)
                if (id) setCursor(id)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <svg width={Math.max(width, inner)} height={height} aria-hidden className="absolute inset-0 overflow-visible">
            {Array.from({ length: L.gens }, (_, g) => (
              <text key={g} x={2} y={22 + g * ROW + S / 2} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[560] tabular-nums">
                {ROMAN[g] ?? g + 1}
              </text>
            ))}

            {/* couples and sibships */}
            <g stroke={line} strokeWidth={1.5} strokeLinecap="round" fill="none">
              {L.couples.map((c, i) => {
                const ps = [c.a, c.b].filter((id): id is string => !!id && L.pos.has(id))
                if (!ps.length) return null
                const xs = ps.map(px).sort((p, q) => p - q)
                const y = py(ps[0])
                const mx = ps.length === 2 ? (xs[0] + xs[1]) / 2 : xs[0]
                const twoRows = ps.length === 2 && py(ps[0]) !== py(ps[1])
                const kids = c.kids.filter((k) => L.pos.has(k))
                const sib = y + ROW - S / 2 - 20
                return (
                  <g key={i}>
                    {ps.length === 2 && !twoRows && <path d={`M${xs[0] + S / 2 + 3},${y}H${xs[1] - S / 2 - 3}`} />}
                    {kids.length > 0 && (
                      <>
                        <path d={`M${mx},${ps.length === 2 ? y : y + S / 2 + 3}V${sib}`} />
                        <path d={`M${Math.min(mx, ...kids.map(px))},${sib}H${Math.max(mx, ...kids.map(px))}`} />
                        {kids.map((k) => (
                          <path key={k} d={`M${px(k)},${sib}V${py(k) - S / 2 - 3}`} />
                        ))}
                      </>
                    )}
                  </g>
                )
              })}
            </g>

            {/* people */}
            {order.map((id) => {
              const p = L.by.get(id)!
              const x = px(id)
              const y = py(id)
              const t = traitsOf(p)
              const here = active === id
              return (
                <g key={id} transform={`translate(${x},${y})`}>
                  <clipPath id={`${uid}-${id}`}>{shape(p, S)}</clipPath>
                  {here && shape(p, S + 9, { fill: "none", stroke: "var(--foreground)", strokeWidth: 2 })}
                  {t.length === 0 ? (
                    shape(p, S, { fill: pale })
                  ) : (
                    <g clipPath={`url(#${uid}-${id})`}>
                      {t.map((tt, k) => (
                        <rect key={tt.name} x={-S / 2 - 1 + (k * (S + 2)) / t.length} y={-S / 2 - 1} width={(S + 2) / t.length + 0.5} height={S + 2} fill={`var(--${tt.color})`} />
                      ))}
                    </g>
                  )}
                  {p.carrier && <circle r={S * 0.15} fill={t.length ? "var(--background)" : `var(--${tr[0].color})`} />}
                  {p.deceased && <path d={`M${-S * 0.62},${S * 0.62}L${S * 0.62},${-S * 0.62}`} stroke="var(--foreground)" strokeWidth={1.75} strokeLinecap="round" />}
                  {p.proband && (
                    <g stroke="var(--foreground)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none">
                      <path d={`M${-S * 1.05},${S * 0.95}L${-S * 0.62},${S * 0.52}`} />
                      <path d={`M${-S * 0.62 - 6},${S * 0.52}H${-S * 0.62}V${S * 0.52 + 6}`} />
                    </g>
                  )}
                  <text y={S / 2 + 15} textAnchor="middle" className={cn("text-[0.6875rem] font-[560] tabular-nums", here ? "fill-foreground" : "fill-muted-foreground")}>
                    {nameOf(p)}
                  </text>
                  {p.notes?.slice(0, 2).map((n, k) => (
                    <text key={k} y={S / 2 + 29 + k * 12} textAnchor="middle" className="fill-muted-foreground/80 text-[0.625rem] tabular-nums">
                      {n}
                    </text>
                  ))}
                </g>
              )
            })}

            {active &&
              L.pos.has(active) &&
              (() => {
                const p = L.by.get(active)!
                const text = `${nameOf(p)}${p.name ? ` (${L.number.get(active)})` : ""}, ${describe(p)}`
                const w = text.length * 6.7 + 18
                const x = px(active)
                const y = py(active)
                let lx = x + S / 2 + 12
                if (lx + w > Math.max(width, inner) - 4) lx = x - S / 2 - 12 - w
                return (
                  <g>
                    <rect x={lx} y={y - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                    <text x={lx + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620]">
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
          {tr.map((t) => (
            <span key={t.name} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="size-2.5 rounded-full" style={{ background: `var(--${t.color})` }} />
              {t.name}
            </span>
          ))}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
            <span className="size-2.5 rounded-full" style={{ background: pale }} />
            Unaffected
          </span>
          {people.some((p) => p.carrier) && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <span className="grid size-3 place-items-center rounded-full" style={{ background: pale }}>
                <span className="size-1.5 rounded-full" style={{ background: `var(--${tr[0].color})` }} />
              </span>
              Carrier
            </span>
          )}
          {people.some((p) => p.deceased) && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <svg width="12" height="12" viewBox="0 0 12 12">
                <path d="M2,10L10,2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
              Deceased
            </span>
          )}
          {people.some((p) => p.proband) && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-3">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2,10L9,3M4.5,3H9V7.5" />
              </svg>
              Proband
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { Pedigree, type PedigreeProps }
