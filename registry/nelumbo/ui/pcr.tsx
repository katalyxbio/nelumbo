"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/nelumbo/ui/button"
import { ChipGroup, FilterChip } from "@/registry/nelumbo/ui/chip"
import { Icon } from "@/registry/nelumbo/ui/icon"
import { IconButton } from "@/registry/nelumbo/ui/icon-button"
import { Input } from "@/registry/nelumbo/ui/input"

/**
 * Nelumbo PCR
 *
 * A thermal cycler program drawn the way cyclers show it, in the chart
 * family's language: each step a thick round plateau at its temperature,
 * colored by what it does, joined by ramps, over an area fading down in its
 * color; its temperature on a tonal pill above, its time and name below; a
 * cycled stage on a tile with its count on a pill. One step is always in
 * focus: the big readout over the drawing says its temperature and time, a
 * line and a ring mark it, its pill turns inverse, and the arrow keys move it. With `onProgramChange` it is the editor: the step in focus is
 * edited in the fields under the drawing (temperature, time, name, the
 * stage's cycles, and chips for a hold, a plate read, a touchdown or a
 * gradient), its ring drags up and down, Up and Down nudge it, Delete
 * removes it.
 *
 *   const [program, setProgram] = React.useState(PCR_PROGRAMS.q5)
 *   <PcrProfile program={program} />                                  // to read
 *   <PcrProfile program={program} onProgramChange={setProgram} />     // to edit
 *   <PcrProfile program={program} variant="run" />                   // the whole run against time
 *   <PcrLegend program={program} />                                  // a key to the colors
 *
 * Variants:
 * - "program" (default): a bar per step, every cycled stage drawn once.
 * - "run": the run unrolled against the clock, every cycle and every ramp at
 *   the block's ramp rate, touchdowns stepping down, the hold trailing off.
 *   The readout says how long it takes, and, hovered or moved through with
 *   the arrow keys, the temperature at a moment.
 *
 * A step's kind (denature, anneal, extend, hold) sets its color and its name,
 * and is read from its temperature and place unless given: 90 °C and over
 * denatures, 15 °C and under holds, inside a cycle 68 °C and over extends and
 * the rest anneals, after the cycles it is the final extension.
 *
 * Fields take what people type: "95", "62.5 °C"; "30", "0:30", "1:30",
 * "2 min", "1m30s", "∞" or "hold". Up and Down nudge a temperature by 0.5 °C
 * (Shift, 5; Alt, 0.1) and a time by 5 s (Shift, 1 min).
 *
 * Helpers: `pcrTrace` (the run as segments in time), `pcrDuration`,
 * `pcrSummary`, `stepKind` and `stepName`, `parseTime` and `formatTime`, the
 * editing functions (`updatePcrStep`, `addPcrStep`, `removePcrStep`,
 * `addPcrStage`, `updatePcrStage`) and `PCR_PROGRAMS`, programs from the
 * polymerases' own protocols to start from.
 */

// ---------------------------------------------------------------- the model

export type PcrStepKind = "denature" | "anneal" | "extend" | "hold" | "other"

export type PcrStep = {
  /** A name of your own ("Lysis"); without one, the kind's. */
  name?: string
  /** Read from the temperature and place when left out. */
  kind?: PcrStepKind
  /** °C. With `gradient`, the block's middle. */
  temperature: number
  /** How long the step lasts. Ignored when `hold`. */
  seconds: number
  /** Stay here until the run is stopped (the 4 °C at the end). */
  hold?: boolean
  /** °C added each cycle: -1 for a touchdown that falls a degree a cycle. */
  touchdown?: number
  /** A gradient across the block, low to high °C, to find an annealing temperature. */
  gradient?: [number, number]
  /** The plate is read at the end of this step (qPCR). */
  read?: boolean
}

export type PcrStage = {
  /** A name of your own; without one, the stage is named by what it does. */
  name?: string
  /** 1 for a step run once. */
  cycles: number
  steps: PcrStep[]
}

export type PcrProgram = {
  name?: string
  /** The heated lid, °C. */
  lid?: number
  /** The block's ramp rate, °C a second (default 3). */
  ramp?: number
  /** Reaction volume, µL. */
  volume?: number
  stages: PcrStage[]
}

export const DEFAULT_RAMP = 3
/** Where the block starts, °C. */
const AMBIENT = 25
const T_MIN = 0
const T_MAX = 100
const MAX_SECONDS = 24 * 3600
const MAX_CYCLES = 99

const hold4: PcrStage = { cycles: 1, steps: [{ temperature: 4, seconds: 0, hold: true }] }

/** Programs to start from, from each polymerase's own protocol (NEB, Thermo Fisher). */
export const PCR_PROGRAMS = {
  taq: {
    name: "Taq",
    lid: 105,
    stages: [
      { cycles: 1, steps: [{ temperature: 95, seconds: 30 }] },
      { cycles: 30, steps: [{ temperature: 95, seconds: 30 }, { temperature: 55, seconds: 30 }, { temperature: 68, seconds: 60 }] },
      { cycles: 1, steps: [{ temperature: 68, seconds: 300 }] },
      hold4,
    ],
  },
  q5: {
    name: "Q5 High-Fidelity",
    lid: 105,
    stages: [
      { cycles: 1, steps: [{ temperature: 98, seconds: 30 }] },
      { cycles: 30, steps: [{ temperature: 98, seconds: 10 }, { temperature: 65, seconds: 20 }, { temperature: 72, seconds: 30 }] },
      { cycles: 1, steps: [{ temperature: 72, seconds: 120 }] },
      hold4,
    ],
  },
  twoStep: {
    name: "Two-step",
    lid: 105,
    stages: [
      { cycles: 1, steps: [{ temperature: 98, seconds: 30 }] },
      { cycles: 30, steps: [{ temperature: 98, seconds: 10 }, { temperature: 72, seconds: 30 }] },
      { cycles: 1, steps: [{ temperature: 72, seconds: 120 }] },
      hold4,
    ],
  },
  touchdown: {
    name: "Touchdown",
    lid: 105,
    stages: [
      { cycles: 1, steps: [{ temperature: 95, seconds: 180 }] },
      { cycles: 10, steps: [{ temperature: 95, seconds: 30 }, { temperature: 65, seconds: 30, touchdown: -1 }, { temperature: 72, seconds: 45 }] },
      { cycles: 25, steps: [{ temperature: 95, seconds: 30 }, { temperature: 55, seconds: 30 }, { temperature: 72, seconds: 45 }] },
      { cycles: 1, steps: [{ temperature: 72, seconds: 300 }] },
      hold4,
    ],
  },
  gradient: {
    name: "Annealing gradient",
    lid: 105,
    stages: [
      { cycles: 1, steps: [{ temperature: 98, seconds: 30 }] },
      { cycles: 30, steps: [{ temperature: 98, seconds: 10 }, { temperature: 62, seconds: 20, gradient: [55, 69] }, { temperature: 72, seconds: 30 }] },
      { cycles: 1, steps: [{ temperature: 72, seconds: 120 }] },
      hold4,
    ],
  },
  colony: {
    name: "Colony PCR",
    lid: 105,
    stages: [
      { cycles: 1, steps: [{ name: "Lysis", temperature: 95, seconds: 300 }] },
      { cycles: 30, steps: [{ temperature: 95, seconds: 30 }, { temperature: 55, seconds: 30 }, { temperature: 72, seconds: 60 }] },
      { cycles: 1, steps: [{ temperature: 72, seconds: 300 }] },
      hold4,
    ],
  },
  qpcr: {
    name: "qPCR, SYBR",
    lid: 105,
    ramp: 4.4,
    stages: [
      { cycles: 1, steps: [{ name: "Activation", temperature: 95, seconds: 120 }] },
      { cycles: 40, steps: [{ temperature: 95, seconds: 15 }, { temperature: 60, seconds: 60, read: true }] },
    ],
  },
} satisfies Record<string, PcrProgram>

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const round1 = (v: number) => Math.round(v * 10) / 10

/** The step's temperature in a given cycle (0-based), touchdown applied. */
export function stepTemperature(step: PcrStep, cycle = 0) {
  return clamp(round1(step.temperature + (step.touchdown ?? 0) * cycle), T_MIN, T_MAX)
}

/** What a step does, as given or read from its temperature and place. */
export function stepKind(program: PcrProgram, stage: number, step: number): PcrStepKind {
  const st = program.stages[stage]
  const s = st?.steps[step]
  if (!s) return "other"
  if (s.kind) return s.kind
  if (s.hold || s.temperature <= 15) return "hold"
  if (s.temperature >= 90) return "denature"
  if (st.cycles > 1) return s.temperature >= 68 || (combined(st) && step === st.steps.length - 1) ? "extend" : "anneal"
  return s.temperature >= 60 && s.temperature < 80 ? "extend" : "other"
}

// a cycle of a denaturation and one step more: the second anneals and extends at once
const combined = (st: PcrStage) => st.steps.length === 2 && st.steps[0].temperature >= 90 && st.steps[1].temperature < 90

/** A step's name: its own, or what it does where it is. */
export function stepName(program: PcrProgram, stage: number, step: number) {
  const st = program.stages[stage]
  const s = st?.steps[step]
  if (!s) return ""
  if (s.name) return s.name
  const kind = stepKind(program, stage, step)
  const cycled = st.cycles > 1
  const before = program.stages.slice(0, stage).some((x) => x.cycles > 1)
  switch (kind) {
    case "denature":
      return cycled ? "Denature" : before ? "Denature" : "Initial denaturation"
    case "anneal":
      return s.gradient ? "Anneal, gradient" : s.touchdown ? "Touchdown" : "Anneal"
    case "extend":
      if (cycled) return combined(st) && step === 1 ? "Anneal and extend" : "Extend"
      return before ? "Final extension" : "Extend"
    case "hold":
      return "Hold"
    default:
      return "Step"
  }
}

// ---------------------------------------------------------------- time

/** 30 → "0:30", 300 → "5:00", 3900 → "1:05:00". */
export function formatTime(seconds: number) {
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, "0")
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`
}

/** 4500 → "1 h 15 min", 150 → "2 min 30 s". */
export function formatDuration(seconds: number) {
  const s = Math.round(seconds)
  if (s < 60) return `${s} s`
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  if (h) return m ? `${h} h ${m} min` : `${h} h`
  const sec = s % 60
  return s < 600 && sec ? `${Math.floor(s / 60)} min ${sec} s` : `${Math.round(s / 60)} min`
}

/** What someone typed for a time: seconds, or a hold. null when it can't be read. */
export function parseTime(text: string): { seconds: number; hold?: boolean } | null {
  const t = text.trim().toLowerCase()
  if (!t) return null
  if (/^(∞|inf|infinite|hold|forever|∞:00)$/.test(t)) return { seconds: 0, hold: true }
  let seconds: number | null = null
  const colon = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(t)
  if (colon) {
    const [a, b, c] = [Number(colon[1]), Number(colon[2]), colon[3] === undefined ? undefined : Number(colon[3])]
    seconds = c === undefined ? a * 60 + b : a * 3600 + b * 60 + c
  } else if (/^\d+(\.\d+)?\s*(s|sec|secs|seconds?)?$/.test(t)) {
    seconds = parseFloat(t)
  } else {
    const parts = [...t.matchAll(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?|s|sec|secs|seconds?)\b/g)]
    if (parts.length && parts.map((p) => p[0]).join("").replace(/\s/g, "") === t.replace(/\s/g, "")) {
      seconds = parts.reduce((sum, [, n, u]) => sum + Number(n) * (u.startsWith("h") ? 3600 : u.startsWith("m") ? 60 : 1), 0)
    }
  }
  if (seconds === null || !Number.isFinite(seconds) || seconds < 1) return null
  return { seconds: Math.min(MAX_SECONDS, Math.round(seconds)) }
}

/** What someone typed for a temperature, °C. null when it can't be read. */
export function parseTemperature(text: string) {
  const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*(°?\s*c)?\s*$/i.exec(text)
  if (!m) return null
  const v = Number(m[1].replace(",", "."))
  return Number.isFinite(v) && v >= T_MIN && v <= T_MAX ? round1(v) : null
}

const fmtT = (t: number) => (Number.isInteger(t) ? `${t}` : t.toFixed(1))
const fmtTemp = (s: PcrStep) => (s.gradient ? `${fmtT(s.gradient[0])}–${fmtT(s.gradient[1])} °C` : `${fmtT(s.temperature)} °C`)

// ---------------------------------------------------------------- the run

export type PcrSegment = {
  /** Seconds from the start. */
  t0: number
  t1: number
  /** °C at either end: equal on a plateau. */
  from: number
  to: number
  stage: number
  step: number
  /** 0-based. */
  cycle: number
  /** A ramp into the step, rather than the step itself. */
  ramp: boolean
  /** The final hold: it lasts until the run is stopped, so t1 is t0. */
  hold?: boolean
}

/** The run as segments in time: a ramp into each step, then the step, cycle after cycle. */
export function pcrTrace(program: PcrProgram, { ramp, start = AMBIENT }: { ramp?: number; start?: number } = {}) {
  const rate = Math.max(0.1, ramp ?? program.ramp ?? DEFAULT_RAMP)
  const out: PcrSegment[] = []
  let t = 0
  let T = start
  for (let si = 0; si < program.stages.length; si++) {
    const st = program.stages[si]
    for (let c = 0; c < Math.max(1, st.cycles); c++)
      for (let k = 0; k < st.steps.length; k++) {
        const s = st.steps[k]
        const to = stepTemperature(s, c)
        const dt = Math.abs(to - T) / rate
        if (dt > 0) out.push({ t0: t, t1: t + dt, from: T, to, stage: si, step: k, cycle: c, ramp: true })
        t += dt
        T = to
        if (s.hold) {
          out.push({ t0: t, t1: t, from: to, to, stage: si, step: k, cycle: c, ramp: false, hold: true })
          return out
        }
        out.push({ t0: t, t1: t + s.seconds, from: to, to, stage: si, step: k, cycle: c, ramp: false })
        t += s.seconds
      }
  }
  return out
}

/** How long the run takes to its hold, ramps included, in seconds. */
export function pcrDuration(program: PcrProgram, options?: { ramp?: number; start?: number }) {
  const tr = pcrTrace(program, options)
  return tr.length ? tr[tr.length - 1].t1 : 0
}

/** "30 cycles, about 1 h 5 min, then 4 °C until stopped". */
export function pcrSummary(program: PcrProgram) {
  const cycles = program.stages.reduce((n, s) => n + (s.cycles > 1 ? s.cycles : 0), 0)
  const last = program.stages.at(-1)?.steps.at(-1)
  const parts = [
    cycles ? `${cycles} cycles` : null,
    `about ${formatDuration(pcrDuration(program))}`,
    last?.hold ? `then ${fmtT(last.temperature)} °C until stopped` : null,
  ].filter(Boolean)
  return parts.join(", ")
}

// ---------------------------------------------------------------- editing

const withStage = (p: PcrProgram, si: number, f: (s: PcrStage) => PcrStage | null): PcrProgram => ({
  ...p,
  stages: p.stages.flatMap((s, i) => (i === si ? (f(s) ?? []) : [s])),
})

/** Changes one step. */
export function updatePcrStep(p: PcrProgram, stage: number, step: number, patch: Partial<PcrStep>) {
  return withStage(p, stage, (s) => ({ ...s, steps: s.steps.map((x, k) => (k === step ? { ...x, ...patch } : x)) }))
}

/** Changes a stage: its cycles or its name. */
export function updatePcrStage(p: PcrProgram, stage: number, patch: Partial<Omit<PcrStage, "steps">>) {
  return withStage(p, stage, (s) => ({ ...s, ...patch }))
}

/** Adds a step to a stage, after `after` (default: at its end). Without one, a copy of the step before it. */
export function addPcrStep(p: PcrProgram, stage: number, after?: number, step?: PcrStep) {
  return withStage(p, stage, (s) => {
    const at = after === undefined ? s.steps.length : after + 1
    const prev = s.steps[at - 1]
    const made: PcrStep = step ?? (prev ? { temperature: prev.hold ? 72 : prev.temperature, seconds: prev.hold ? 30 : prev.seconds } : { temperature: 72, seconds: 30 })
    return { ...s, steps: [...s.steps.slice(0, at), made, ...s.steps.slice(at)] }
  })
}

/** Removes a step; a stage left with none goes too. */
export function removePcrStep(p: PcrProgram, stage: number, step: number) {
  return withStage(p, stage, (s) => (s.steps.length > 1 ? { ...s, steps: s.steps.filter((_, k) => k !== step) } : null))
}

/** Adds a stage at `at` (default: before a final hold, else at the end). */
export function addPcrStage(p: PcrProgram, at?: number, stage?: PcrStage) {
  const lastHold = p.stages.at(-1)?.steps.some((s) => s.hold)
  const i = at ?? (lastHold ? p.stages.length - 1 : p.stages.length)
  const made: PcrStage = stage ?? { cycles: 1, steps: [{ temperature: 72, seconds: 60 }] }
  return { ...p, stages: [...p.stages.slice(0, i), made, ...p.stages.slice(i)] }
}

// ---------------------------------------------------------------- drawing

const COLORS: Record<PcrStepKind, { c: string; text: string; dot: string; name: string }> = {
  denature: { c: "var(--red)", text: "text-red", dot: "bg-red", name: "Denaturation" },
  anneal: { c: "var(--blue)", text: "text-blue", dot: "bg-blue", name: "Annealing" },
  extend: { c: "var(--green)", text: "text-green", dot: "bg-green", name: "Extension" },
  hold: { c: "var(--cyan)", text: "text-cyan", dot: "bg-cyan", name: "Hold" },
  other: { c: "var(--purple)", text: "text-purple", dot: "bg-purple", name: "Other" },
}
// a tonal pill in a step's color
const track = (c: string, on: boolean) => `color-mix(in oklab, ${c} ${on ? 22 : 11}%, transparent)`
const SURFACE = ""

/** A polyline with its corners rounded: each bend a curve starting `r` before the corner (less on a short side). */
function roundedPath(pts: [number, number][], r: number) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("")
  const f = (n: number) => Math.round(n * 100) / 100
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]]
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1])
    const l2 = Math.hypot(c[0] - b[0], c[1] - b[1])
    const k = Math.min(r, l1 / 2, l2 / 2)
    if (k < 0.5) {
      d += `L${f(b[0])} ${f(b[1])}`
      continue
    }
    d += `L${f(b[0] + ((a[0] - b[0]) / l1) * k)} ${f(b[1] + ((a[1] - b[1]) / l1) * k)}`
    d += `Q${f(b[0])} ${f(b[1])} ${f(b[0] + ((c[0] - b[0]) / l2) * k)} ${f(b[1] + ((c[1] - b[1]) / l2) * k)}`
  }
  const z = pts[pts.length - 1]
  return d + `L${f(z[0])} ${f(z[1])}`
}

function useWidth() {
  const ref = React.useRef<HTMLDivElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** The big number for the point in focus, as the charts have it. */
function Readout({ value, unit, label, detail }: { value: React.ReactNode; unit?: React.ReactNode; label?: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <style href="nelumbo-chart" precedence="default">
        {`@keyframes nelumbo-readout-in{0%{opacity:0;translate:0 8px}100%{opacity:1;translate:0 0}}`}
      </style>
      <div aria-live="polite" aria-atomic className="flex min-h-12 flex-wrap items-baseline gap-x-1.5">
        <span key={String(value)} className="type-display-md font-[460] tracking-[-0.03em] text-foreground tabular-nums motion-safe:animate-[nelumbo-readout-in_360ms_var(--ease-spring)]">
          {value}
        </span>
        {unit != null && <span className="type-title-lg font-[620] text-foreground">{unit}</span>}
        {label != null && <span className="sr-only">, {label}</span>}
      </div>
      {label != null && (
        <div aria-hidden className="type-body-lg text-muted-foreground">
          {label}
        </div>
      )}
      {detail != null && <div className="type-body-md text-muted-foreground">{detail}</div>}
    </div>
  )
}

/** An Input that holds what is typed until Enter or blur, and puts it back on Escape. */
function DraftInput({
  shown,
  commit,
  nudge,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "error"> & {
  shown: string
  /** Applies the text; false when it can't be read. */
  commit: (text: string) => boolean
  /** Up and Down: the value after a nudge, already applied. */
  nudge?: (dir: 1 | -1, big: boolean, fine: boolean) => string | null
}) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const [bad, setBad] = React.useState(false)
  const cancel = React.useRef(false)
  return (
    <Input
      {...props}
      size="sm"
      value={draft ?? shown}
      error={bad}
      spellCheck={false}
      autoComplete="off"
      onFocus={(e) => {
        setDraft(shown)
        const el = e.currentTarget
        requestAnimationFrame(() => el.select())
      }}
      onChange={(e) => {
        setDraft(e.target.value)
        setBad(false)
      }}
      onBlur={() => {
        if (!cancel.current && draft !== null && draft !== shown && !commit(draft)) setBad(false)
        cancel.current = false
        setDraft(null)
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          if (draft !== null && draft !== shown && !commit(draft)) return setBad(true)
          setDraft(null)
          e.currentTarget.blur()
        } else if (e.key === "Escape") {
          e.stopPropagation()
          cancel.current = true
          setBad(false)
          e.currentTarget.blur()
        } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && nudge) {
          e.preventDefault()
          const next = nudge(e.key === "ArrowUp" ? 1 : -1, e.shiftKey, e.altKey)
          if (next !== null) {
            setDraft(next)
            setBad(false)
          }
        }
      }}
    />
  )
}

// geometry of the program view, px
const COL_MIN = 92
const COL_MAX = 180
const AXIS = 40
const HEAD = 44
const XLABELS = 46
const STAGE_GAP = 12
/** How far a colored plateau stops short of its ends, so the ramps meet it softly, px. */
const JOINT = 14
/** The radius of the bends where a ramp meets a plateau, px. */
const BEND = 12

type PcrProfileProps = Omit<React.ComponentProps<"div">, "children"> & {
  program: PcrProgram
  /** Makes it an editor: every change comes back as a new program. */
  onProgramChange?: (program: PcrProgram) => void
  variant?: "program" | "run"
  /** px, the drawing alone. Default 260 for a program, 220 for a run. */
  height?: number
  /** The big readout over the drawing. Default true. */
  readout?: boolean
  /** The line under the drawing: cycles, how long, the hold, the lid. Default true. */
  summary?: boolean
  /** Ramp rate for the run and the times, °C a second; default the program's, else 3. */
  ramp?: number
}

function PcrProfile({ variant = "program", ...props }: PcrProfileProps) {
  return variant === "run" ? <RunView {...props} /> : <ProgramView {...props} />
}

function describe(program: PcrProgram) {
  return program.stages
    .map((st, si) => {
      const steps = st.steps.map((s, k) => `${stepName(program, si, k)} ${fmtTemp(s)}${s.hold ? " held" : ` for ${formatTime(s.seconds)}`}`).join(", ")
      return st.cycles > 1 ? `${st.cycles} cycles of ${steps}` : steps
    })
    .join("; ")
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function ProgramView({ program, onProgramChange, height = 300, readout = true, summary = true, ramp, className, "aria-label": ariaLabel, ...props }: Omit<PcrProfileProps, "variant">) {
  const [ref, width] = useWidth()
  const editable = !!onProgramChange
  const change = React.useRef(onProgramChange)
  change.current = onProgramChange
  const latest = React.useRef(program)
  latest.current = program
  const set = (p: PcrProgram) => change.current?.(p)

  const uid = "pcr" + React.useId().replace(/:/g, "")
  const flat = program.stages.flatMap((st, si) => st.steps.map((s, k) => ({ s, si, k })))
  const n = flat.length
  const [focusRaw, setFocus] = React.useState(0)
  const focus = clamp(focusRaw, 0, Math.max(0, n - 1))
  const cur = flat[focus]

  // columns, a gap between stages, the scale on the right
  const gaps = Math.max(0, program.stages.length - 1) * STAGE_GAP
  const cw = clamp(n ? (width - gaps - 8) / n : COL_MAX, COL_MIN, COL_MAX)
  // each column: the ramp into the step, then its plateau
  const rampW = Math.min(36, cw * 0.28)
  const xs: number[] = []
  {
    let x = 4
    let prev = -1
    for (const f of flat) {
      if (prev !== -1 && f.si !== prev) x += STAGE_GAP
      xs.push(x)
      x += cw
      prev = f.si
    }
  }
  const plotRight = (xs.length ? xs[xs.length - 1] + cw : 4) + 4
  const contentW = Math.max(width, plotRight)
  const H = height
  const plotTop = HEAD + 40
  const plotBottom = H - XLABELS - 6
  const yOf = (t: number) => plotBottom - ((clamp(t, T_MIN, T_MAX) - T_MIN) / (T_MAX - T_MIN)) * (plotBottom - plotTop)
  const tOf = (y: number) => T_MIN + ((plotBottom - y) / (plotBottom - plotTop)) * (T_MAX - T_MIN)
  const px0 = (i: number) => xs[i] + rampW
  const px1 = (i: number) => xs[i] + cw - 6
  // the line: room temperature, then every plateau's ends, the bends rounded
  const outlinePts: [number, number][] = [[xs[0] ?? 0, yOf(AMBIENT)], ...flat.flatMap((f, i): [number, number][] => [[px0(i), yOf(f.s.temperature)], [px1(i), yOf(f.s.temperature)]])]
  const outline = roundedPath(outlinePts, BEND)
  const outlineStart = outlinePts[0][0]
  const outlineEnd = outlinePts[outlinePts.length - 1][0]
  const stageSpan = (si: number) => {
    const idx = flat.map((f, i) => (f.si === si ? i : -1)).filter((i) => i >= 0)
    return idx.length ? { x: xs[idx[0]], w: xs[idx[idx.length - 1]] + cw - xs[idx[0]] } : null
  }

  // a step's temperature, moved by a drag or a key; a gradient moves with it
  const moveTo = (i: number, t: number) => {
    const { si, k } = flat[i]
    const s = latest.current.stages[si].steps[k]
    const v = clamp(round1(t), T_MIN, T_MAX)
    if (v === s.temperature) return v
    const g = s.gradient ? ([round1(s.gradient[0] + v - s.temperature), round1(s.gradient[1] + v - s.temperature)] as [number, number]) : undefined
    set(updatePcrStep(latest.current, si, k, g ? { temperature: v, gradient: g } : { temperature: v }))
    return v
  }
  const svg = React.useRef<SVGSVGElement>(null)
  const [drag, setDrag] = React.useState(false)
  const pick = (e: React.PointerEvent) => {
    const r = svg.current?.getBoundingClientRect()
    if (!r) return null
    const x = e.clientX - r.left
    const i = xs.findIndex((x0) => x >= x0 - STAGE_GAP / 2 && x < x0 + cw + STAGE_GAP / 2)
    return { i, y: e.clientY - r.top }
  }
  const dragTo = (e: React.PointerEvent) => {
    const r = svg.current?.getBoundingClientRect()
    if (!r) return
    const snap = e.altKey ? 0.1 : 0.5
    moveTo(focus, Math.round(tOf(e.clientY - r.top) / snap) * snap)
  }

  const say = (i: number) => {
    const f = flat[i]
    if (!f) return ""
    const st = program.stages[f.si]
    return `${stepName(program, f.si, f.k)}, ${fmtTemp(f.s)}, ${f.s.hold ? "held" : formatTime(f.s.seconds)}${st.cycles > 1 ? `, ${st.cycles} cycles` : ""}`
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!n) return
    if (e.key === "ArrowRight") setFocus(Math.min(n - 1, focus + 1))
    else if (e.key === "ArrowLeft") setFocus(Math.max(0, focus - 1))
    else if (e.key === "Home") setFocus(0)
    else if (e.key === "End") setFocus(n - 1)
    else if (editable && (e.key === "ArrowUp" || e.key === "ArrowDown")) moveTo(focus, cur.s.temperature + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 5 : e.altKey ? 0.1 : 0.5))
    else if (editable && (e.key === "Delete" || e.key === "Backspace")) set(removePcrStep(latest.current, cur.si, cur.k))
    else return
    e.preventDefault()
  }
  // keep the column in focus in view when the drawing scrolls
  React.useEffect(() => {
    const el = ref.current
    if (!el || el.scrollWidth <= el.clientWidth || xs[focus] === undefined) return
    const x0 = xs[focus]
    if (x0 < el.scrollLeft) el.scrollTo({ left: x0 - 8, behavior: "smooth" })
    else if (x0 + cw > el.scrollLeft + el.clientWidth) el.scrollTo({ left: x0 + cw - el.clientWidth + 8, behavior: "smooth" })
  }, [focus]) // eslint-disable-line react-hooks/exhaustive-deps

  const label = ariaLabel ?? `PCR program${program.name ? `, ${program.name}` : ""}: ${describe(program)}`
  const curStage = cur ? program.stages[cur.si] : null
  const curName = cur ? stepName(program, cur.si, cur.k) : ""

  return (
    <div data-slot="pcr-profile" className={cn("grid w-full min-w-0 gap-4", SURFACE, className)} {...props}>
      {readout && cur && (
        <Readout
          value={cur.s.gradient ? `${fmtT(cur.s.gradient[0])}–${fmtT(cur.s.gradient[1])}` : fmtT(cur.s.temperature)}
          unit="°C"
          label={`${curName}, ${cur.s.hold ? "until stopped" : formatTime(cur.s.seconds)}`}
          detail={
            [
              curStage && curStage.cycles > 1 ? `${curStage.cycles} cycles` : null,
              cur.s.touchdown ? `${cur.s.touchdown > 0 ? "+" : "−"}${fmtT(Math.abs(cur.s.touchdown))} °C a cycle` : null,
              cur.s.gradient ? "a gradient across the block" : null,
              cur.s.read ? "plate read" : null,
            ]
              .filter(Boolean)
              .join(", ") || undefined
          }
        />
      )}
      <div ref={ref} className="w-full min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div
          className={cn("relative rounded-3xl outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", editable && "touch-pan-x")}
          style={{ width: contentW, height: H }}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-roledescription={editable ? "PCR program editor" : "PCR program"}
          aria-valuemin={1}
          aria-valuemax={Math.max(1, n)}
          aria-valuenow={focus + 1}
          aria-valuetext={say(focus)}
          onKeyDown={onKeyDown}
        >
          {width > 0 && (
            <>
              <svg
                ref={svg}
                width={contentW}
                height={H}
                aria-hidden
                className="absolute inset-0 block overflow-visible"
                onPointerDown={(e) => {
                  const p = pick(e)
                  if (!p || p.i < 0) return
                  setFocus(p.i)
                  // in an editor, pressing near the top of the bar in focus picks it up
                  if (editable && p.i === focus && Math.abs(p.y - yOf(flat[p.i].s.temperature)) < 22) {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    setDrag(true)
                  }
                }}
                onPointerMove={(e) => drag && dragTo(e)}
                onPointerUp={() => setDrag(false)}
                onPointerCancel={() => setDrag(false)}
              >
                {/* cycled stages sit on a tile, their count on a pill at the top */}
                {program.stages.map((st, si) => {
                  const sp = stageSpan(si)
                  if (!sp || st.cycles <= 1) return null
                  return <rect key={si} x={sp.x - 2} y={0} width={sp.w + 4} height={H} rx={24} className="fill-surface-container-high/80 dark:fill-surface-container-high" />
                })}
                <defs>
                  {(Object.keys(COLORS) as PcrStepKind[]).map((k) => (
                    <linearGradient key={k} id={`${uid}-${k}`} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0" stopColor={COLORS[k].c} stopOpacity={0.3} />
                      <stop offset="1" stopColor={COLORS[k].c} stopOpacity={0.04} />
                    </linearGradient>
                  ))}
                </defs>
                {/* each step: the area under its ramp and plateau, in its color fading down, cut to the line's own rounded outline */}
                <clipPath id={`${uid}-clip`}>
                  <path d={`${outline}L${outlineEnd} ${plotBottom}L${outlineStart} ${plotBottom}Z`} />
                </clipPath>
                <g clipPath={`url(#${uid}-clip)`}>
                  {flat.map((f, i) => {
                    const kind = stepKind(program, f.si, f.k)
                    const x0 = i ? px1(i - 1) : xs[i]
                    const top = Math.min(yOf(f.s.temperature), yOf(i ? flat[i - 1].s.temperature : AMBIENT)) - 4
                    return (
                      <rect
                        key={`a${i}`}
                        x={x0}
                        y={top}
                        width={px1(i) - x0}
                        height={plotBottom - top}
                        fill={`url(#${uid}-${kind})`}
                        className={cn("transition-opacity duration-200", i === focus ? "opacity-100" : "opacity-70")}
                      />
                    )
                  })}
                </g>
                {/* the baseline */}
                <line x1={xs[0] ?? 0} x2={plotRight - 6} y1={plotBottom} y2={plotBottom} strokeWidth={1} className="stroke-outline-variant" />
                {/* the focus line, behind the plateaus */}
                {cur && (
                  <line x1={(px0(focus) + px1(focus)) / 2} x2={(px0(focus) + px1(focus)) / 2} y1={yOf(cur.s.temperature)} y2={plotBottom} strokeWidth={2} strokeLinecap="round" className="stroke-foreground" />
                )}
                {flat.map((f, i) => {
                  const { s, si, k } = f
                  const kind = COLORS[stepKind(program, si, k)]
                  const on = i === focus
                  const y = yOf(s.temperature)
                  return (
                    <g key={i} className="cursor-pointer">
                      <rect x={xs[i]} y={0} width={cw} height={H} fill="transparent" />
                      {s.gradient && (
                        <rect x={px0(i)} y={yOf(s.gradient[1])} width={px1(i) - px0(i)} height={yOf(s.gradient[0]) - yOf(s.gradient[1])} rx={6} style={{ fill: track(kind.c, true) }} />
                      )}
                      <line
                        x1={px0(i) + Math.min(JOINT, (px1(i) - px0(i)) * 0.22)}
                        x2={px1(i) - Math.min(JOINT, (px1(i) - px0(i)) * 0.22)}
                        y1={y}
                        y2={y}
                        strokeWidth={on ? 8 : 6}
                        strokeLinecap="round"
                        style={{ stroke: kind.c }}
                        className="transition-[stroke-width] duration-200 ease-(--ease-spring)"
                      />
                    </g>
                  )
                })}
                {/* one solid grey line from room temperature through every ramp, bend and plateau, on top of the colored plateaus except where they run, so it meets them at each joint */}
                <mask id={`${uid}-line`} maskUnits="userSpaceOnUse" x={0} y={0} width={contentW} height={H}>
                  <rect x={0} y={0} width={contentW} height={H} fill="white" />
                  {flat.map((f, i) => {
                    const inset = Math.min(JOINT, (px1(i) - px0(i)) * 0.22)
                    const y = yOf(f.s.temperature)
                    return <line key={i} x1={px0(i) + inset} x2={px1(i) - inset} y1={y} y2={y} stroke="black" strokeWidth={10} strokeLinecap="round" />
                  })}
                </mask>
                <path
                  d={outline}
                  fill="none"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  mask={`url(#${uid}-line)`}
                  style={{ stroke: "color-mix(in oklab, var(--foreground) 42%, var(--background))" }}
                />
                {/* the ring on the step in focus; in an editor it drags */}
                {cur && (
                  <circle
                    cx={(px0(focus) + px1(focus)) / 2}
                    cy={yOf(cur.s.temperature)}
                    r={drag ? 8 : 7}
                    strokeWidth={2.5}
                    className={cn("fill-background stroke-foreground transition-[r] duration-150", editable && "cursor-ns-resize")}
                  />
                )}
              </svg>

              {program.stages.map((st, si) => {
                const sp = stageSpan(si)
                if (!sp || st.cycles <= 1) return null
                return (
                  <span
                    key={si}
                    aria-hidden
                    className="pointer-events-none absolute flex h-7 -translate-x-1/2 items-center gap-1 rounded-full bg-surface-container-highest px-2.5 type-label-md whitespace-nowrap text-foreground tabular-nums"
                    style={{ left: sp.x + sp.w / 2, top: 10 }}
                  >
                    <Icon name="repeat" size={16} />
                    {sp.w < 120 ? `× ${st.cycles}` : `${st.cycles} cycles`}
                  </span>
                )
              })}

              {/* over each plateau its temperature on a pill, under it its time, at the foot its name */}
              {flat.map((f, i) => {
                const { s } = f
                const on = i === focus
                const kind = COLORS[stepKind(program, f.si, f.k)]
                const mid = (px0(i) + px1(i)) / 2
                const top = yOf(s.gradient ? s.gradient[1] : s.temperature)
                const name = stepName(program, f.si, f.k)
                return (
                  <React.Fragment key={i}>
                    <span
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute flex h-[22px] -translate-x-1/2 items-center gap-1 rounded-full px-2.5 text-[0.75rem] font-[620] whitespace-nowrap tabular-nums transition-colors duration-200",
                        on ? "bg-inverse-surface text-inverse-foreground" : "text-foreground"
                      )}
                      style={{ left: mid, top: top - 34, ...(on ? {} : { background: track(kind.c, true) }) }}
                    >
                      {s.touchdown ? <Icon name={s.touchdown < 0 ? "south_east" : "north_east"} size={12} /> : null}
                      {fmtTemp(s)}
                    </span>
                    <span aria-hidden className="pointer-events-none absolute grid justify-items-center gap-0.5 text-center" style={{ left: xs[i] + 2, width: cw - 4, top: H - XLABELS + 4 }}>
                      <span className={cn("flex items-center gap-1 type-label-md tabular-nums transition-colors", on ? "font-semibold text-foreground" : "text-muted-foreground")}>
                        {s.hold ? "∞" : formatTime(s.seconds)}
                        {s.read && <Icon name="photo_camera" size={13} />}
                      </span>
                      <span className={cn("max-w-full truncate type-label-sm transition-colors", on ? "text-foreground" : "text-muted-foreground")}>{name}</span>
                    </span>
                  </React.Fragment>
                )
              })}
              {!n && <p className="absolute inset-0 grid place-items-center type-body-md text-muted-foreground">No steps yet</p>}
            </>
          )}
        </div>
      </div>

      {editable && (
        <StepEditor
          program={program}
          at={cur ?? null}
          set={set}
          latest={latest}
          onFocusStep={(i) => setFocus(i)}
          flatIndex={(si, k) => flat.findIndex((f) => f.si === si && f.k === k)}
        />
      )}
      {summary && n > 0 && (
        <p className="type-body-sm text-muted-foreground">
          {capital(pcrSummary({ ...program, ramp: ramp ?? program.ramp }))}
          {program.lid ? `, lid at ${program.lid} °C` : ""}.
        </p>
      )}
    </div>
  )
}

/** The editor's fields for the step in focus and its stage. */
function StepEditor({
  program,
  at,
  set,
  latest,
  onFocusStep,
  flatIndex,
}: {
  program: PcrProgram
  at: { s: PcrStep; si: number; k: number } | null
  set: (p: PcrProgram) => void
  latest: React.RefObject<PcrProgram>
  onFocusStep: (i: number) => void
  flatIndex: (si: number, k: number) => number
}) {
  const id = React.useId()
  if (!at) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => set(addPcrStage(latest.current, 0, { cycles: 1, steps: [{ temperature: 95, seconds: 30 }] }))}>
          <Icon name="add" />
          Add a step
        </Button>
      </div>
    )
  }
  const { s, si, k } = at
  const st = program.stages[si]
  const name = stepName(program, si, k)
  const auto = stepName(updatePcrStep(program, si, k, { name: undefined }), si, k)
  // the program after a change, with focus moved to the step it made
  const then = (p: PcrProgram, si2: number, k2: number) => {
    set(p)
    requestAnimationFrame(() => onFocusStep(Math.max(0, flatIndexOf(p, si2, k2))))
  }
  return (
    <div className="grid gap-3" role="group" aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p id={`${id}-title`} className="me-auto type-title-sm">
          {`Stage ${si + 1}, step ${k + 1}`}
          <span className="ms-2 type-body-md text-muted-foreground">{name}</span>
        </p>
        <IconButton variant="secondary" size="sm" icon="add" label="Add a step after this one" onClick={() => then(addPcrStep(latest.current, si, k), si, k + 1)} />
        <IconButton
          variant="secondary"
          size="sm"
          icon="delete"
          label="Remove this step"
          onClick={() => {
            const p = removePcrStep(latest.current, si, k)
            set(p)
            onFocusStep(Math.max(0, flatIndex(si, k) - 1))
          }}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const p = addPcrStage(latest.current, si + 1)
            then(p, si + 1, 0)
          }}
        >
          <Icon name="add" />
          Stage
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DraftInput
          key={`t${si}-${k}`}
          label="Temperature"
          inputMode="decimal"
          trailing={<span className="pe-3 type-body-md text-muted-foreground">°C</span>}
          shown={fmtT(s.temperature)}
          commit={(t) => {
            const v = parseTemperature(t)
            if (v === null) return false
            const cur = latest.current.stages[si].steps[k]
            const g = cur.gradient ? ([round1(cur.gradient[0] + v - cur.temperature), round1(cur.gradient[1] + v - cur.temperature)] as [number, number]) : undefined
            set(updatePcrStep(latest.current, si, k, g ? { temperature: v, gradient: g } : { temperature: v }))
            return true
          }}
          nudge={(d, big, fine) => {
            const cur = latest.current.stages[si].steps[k]
            const v = clamp(round1(cur.temperature + d * (big ? 5 : fine ? 0.1 : 0.5)), T_MIN, T_MAX)
            set(updatePcrStep(latest.current, si, k, { temperature: v }))
            return fmtT(v)
          }}
        />
        <DraftInput
          key={`d${si}-${k}`}
          label="Time"
          shown={s.hold ? "∞" : formatTime(s.seconds)}
          commit={(t) => {
            const v = parseTime(t)
            if (!v) return false
            set(updatePcrStep(latest.current, si, k, { seconds: v.hold ? s.seconds || 60 : v.seconds, hold: v.hold || undefined }))
            return true
          }}
          nudge={(d, big) => {
            const cur = latest.current.stages[si].steps[k]
            if (cur.hold) return null
            const v = clamp(cur.seconds + d * (big ? 60 : 5), 1, MAX_SECONDS)
            set(updatePcrStep(latest.current, si, k, { seconds: v }))
            return formatTime(v)
          }}
        />
        <DraftInput
          key={`n${si}-${k}`}
          label="Name"
          placeholder={auto}
          shown={s.name ?? ""}
          commit={(t) => {
            const v = t.trim()
            set(updatePcrStep(latest.current, si, k, { name: v && v !== auto ? v : undefined }))
            return true
          }}
        />
        <DraftInput
          key={`c${si}`}
          label="Cycles"
          inputMode="numeric"
          icon="repeat"
          shown={`${st.cycles}`}
          commit={(t) => {
            const v = Number(t.trim().replace(/[×x]$/i, ""))
            if (!Number.isInteger(v) || v < 1 || v > MAX_CYCLES) return false
            set(updatePcrStage(latest.current, si, { cycles: v }))
            return true
          }}
          nudge={(d, big) => {
            const v = clamp(latest.current.stages[si].cycles + d * (big ? 5 : 1), 1, MAX_CYCLES)
            set(updatePcrStage(latest.current, si, { cycles: v }))
            return `${v}`
          }}
        />
      </div>
      <ChipGroup aria-label="Step options">
        <FilterChip selected={!!s.hold} onSelectedChange={(v) => set(updatePcrStep(latest.current, si, k, { hold: v || undefined, seconds: s.seconds || 60 }))}>
          Hold until stopped
        </FilterChip>
        <FilterChip selected={!!s.read} onSelectedChange={(v) => set(updatePcrStep(latest.current, si, k, { read: v || undefined }))}>
          Plate read
        </FilterChip>
        <FilterChip
          selected={!!s.touchdown}
          onSelectedChange={(v) => set(updatePcrStep(latest.current, si, k, { touchdown: v ? -1 : undefined }))}
        >
          Touchdown, −1 °C a cycle
        </FilterChip>
        <FilterChip
          selected={!!s.gradient}
          onSelectedChange={(v) => set(updatePcrStep(latest.current, si, k, { gradient: v ? [round1(s.temperature - 5), round1(s.temperature + 5)] : undefined }))}
        >
          Gradient, ±5 °C
        </FilterChip>
      </ChipGroup>
    </div>
  )
}

const flatIndexOf = (p: PcrProgram, si: number, k: number) => {
  let i = 0
  for (let a = 0; a < p.stages.length; a++)
    for (let b = 0; b < p.stages[a].steps.length; b++) {
      if (a === si && b === k) return i
      i++
    }
  return -1
}

// ---------------------------------------------------------------- the run

function niceStep(span: number, target: number) {
  const raw = span / target
  const steps = [30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200]
  return steps.find((s) => s >= raw) ?? 7200
}

function RunView({ program, height = 220, readout = true, summary = true, ramp, className, "aria-label": ariaLabel, ...props }: Omit<PcrProfileProps, "variant" | "onProgramChange">) {
  const [ref, width] = useWidth()
  const trace = React.useMemo(() => pcrTrace(program, { ramp }), [program, ramp])
  const total = trace.length ? trace[trace.length - 1].t1 : 0
  const held = trace.at(-1)?.hold
  const W = Math.max(width, 1)
  const H = height
  const top = 30
  const bottom = H - 26
  const left = 4
  const right = W - AXIS
  const tail = held ? Math.max(24, (right - left) * 0.05) : 0
  const xOf = (t: number) => left + (total ? (t / total) * (right - left - tail) : 0)
  const yOf = (T: number) => bottom - ((clamp(T, T_MIN, T_MAX) - T_MIN) / (T_MAX - T_MIN)) * (bottom - top)
  const plateaus = React.useMemo(() => trace.map((s, i) => ({ s, i })).filter((p) => !p.s.ramp), [trace])

  const [hover, setHover] = React.useState<number | null>(null) // seconds
  const [cursor, setCursor] = React.useState<number | null>(null)
  const at = hover ?? (cursor !== null && plateaus[cursor] ? (plateaus[cursor].s.hold ? total : (plateaus[cursor].s.t0 + plateaus[cursor].s.t1) / 2) : null)
  const seg = at === null ? null : (trace.find((s) => at >= s.t0 && at <= s.t1) ?? trace.at(-1) ?? null)
  const tempAt = seg && at !== null ? (seg.t1 > seg.t0 ? seg.from + ((seg.to - seg.from) * (at - seg.t0)) / (seg.t1 - seg.t0) : seg.to) : null

  const say = (s: PcrSegment) => {
    const st = program.stages[s.stage]
    const name = stepName(program, s.stage, s.step)
    return `${s.ramp ? `Ramping to ${name.toLowerCase()}` : name}${st.cycles > 1 ? `, cycle ${s.cycle + 1} of ${st.cycles}` : ""}`
  }

  const d = trace.map((s, i) => `${i ? "L" : "M"}${xOf(s.t0).toFixed(1)} ${yOf(s.from).toFixed(1)}L${xOf(s.t1).toFixed(1)} ${yOf(s.to).toFixed(1)}`).join("")
  const step = niceStep(total, Math.max(2, Math.floor((right - left) / 90)))
  const ticks: number[] = []
  for (let t = 0; t <= total; t += step) ticks.push(t)
  const bands = program.stages
    .map((st, si) => {
      const segs = trace.filter((s) => s.stage === si)
      return st.cycles > 1 && segs.length ? { si, t0: segs[0].t0, t1: segs[segs.length - 1].t1, cycles: st.cycles } : null
    })
    .filter((b) => b !== null)

  const sum = pcrSummary({ ...program, ramp: ramp ?? program.ramp })
  const label = ariaLabel ?? `PCR run${program.name ? `, ${program.name}` : ""}, ${sum}`
  const lastStep = trace.at(-1)
  const totalMin = total / 60

  return (
    <div data-slot="pcr-profile" className={cn("grid w-full min-w-0 gap-4", SURFACE, className)} {...props}>
      {readout &&
        (at !== null && seg && tempAt !== null ? (
          <Readout value={fmtT(round1(tempAt))} unit="°C" label={say(seg)} detail={`${formatTime(at)} into the run`} />
        ) : (
          <Readout
            value={totalMin >= 60 ? formatDuration(total).replace(/ min$/, "") : Math.round(totalMin)}
            unit={totalMin >= 60 ? (formatDuration(total).endsWith("min") ? "min" : "h") : "min"}
            label={capital(sum.replace(/, about [^,]+/, ""))}
            detail={`Ramping at ${fmtT(ramp ?? program.ramp ?? DEFAULT_RAMP)} °C/s`}
          />
        ))}
      <div
        ref={ref}
        className="relative w-full rounded-2xl outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        style={{ height: H }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={Math.max(1, plateaus.length)}
        aria-valuenow={(cursor ?? 0) + 1}
        aria-valuetext={plateaus[cursor ?? 0] ? `${say(plateaus[cursor ?? 0].s)}, ${fmtT(plateaus[cursor ?? 0].s.to)} °C, at ${formatTime(plateaus[cursor ?? 0].s.t0)}` : undefined}
        onBlur={() => setCursor(null)}
        onKeyDown={(e) => {
          const last = plateaus.length - 1
          const c = cursor ?? -1
          let next = c
          if (e.key === "ArrowRight") next = Math.min(last, c + 1)
          else if (e.key === "ArrowLeft") next = Math.max(0, c - 1)
          else if (e.key === "PageDown" || e.key === "PageUp") {
            const curSeg = plateaus[Math.max(0, c)]?.s
            const per = curSeg ? program.stages[curSeg.stage].steps.length : 1
            next = clamp(c + (e.key === "PageDown" ? per : -per), 0, last)
          } else if (e.key === "Home") next = 0
          else if (e.key === "End") next = last
          else if (e.key === "Escape") return setCursor(null)
          else return
          e.preventDefault()
          setHover(null)
          setCursor(next)
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const x = e.clientX - r.left
          if (x < left || x > right || !total) return setHover(null)
          setHover(clamp(((x - left) / (right - left - tail)) * total, 0, total))
        }}
        onPointerLeave={() => setHover(null)}
      >
        {width > 0 && (
          <svg width={W} height={H} aria-hidden className="absolute inset-0 block overflow-visible">
            <defs>
              <linearGradient id="pcr-hold-fade" x1="0" x2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity={1} />
                <stop offset="1" stopColor="currentColor" stopOpacity={0} />
              </linearGradient>
            </defs>
            {bands.map((b) => (
              <g key={b.si}>
                <rect x={xOf(b.t0) - 2} y={0} width={Math.max(0, xOf(b.t1) - xOf(b.t0) + 4)} height={bottom + 6} rx={18} className="fill-surface-container-high/80 dark:fill-surface-container-high" />
                <text x={(xOf(b.t0) + xOf(b.t1)) / 2} y={16} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.75rem] font-[560] tabular-nums">
                  {`${b.cycles} cycles`}
                </text>
              </g>
            ))}
            {[0, 25, 50, 75, 100].map((t) => (
              <text key={t} x={right + 10} y={yOf(t)} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tracking-[0.02em] tabular-nums">
                {`${t}°`}
              </text>
            ))}
            {ticks.map((t, i) => (
              <text key={t} x={xOf(t)} y={H - 8} textAnchor={i ? "middle" : "start"} className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                {step >= 60 ? `${Math.round(t / 60)} min` : formatTime(t)}
              </text>
            ))}
            <path d={d} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-foreground/35" />
            {plateaus.map(({ s, i }) => {
              if (s.hold) return null
              const c = COLORS[stepKind(program, s.stage, s.step)].c
              return <line key={i} x1={xOf(s.t0)} x2={xOf(s.t1)} y1={yOf(s.to)} y2={yOf(s.to)} strokeWidth={4} strokeLinecap="round" style={{ stroke: c }} />
            })}
            {held && lastStep && (
              <g style={{ color: COLORS.hold.c }}>
                <rect x={xOf(total)} y={yOf(lastStep.to) - 1.5} width={tail} height={3} rx={1.5} fill="url(#pcr-hold-fade)" />
              </g>
            )}
            {at !== null && tempAt !== null && (
              <g>
                <line x1={xOf(at)} x2={xOf(at)} y1={0} y2={bottom + 6} strokeWidth={2} strokeLinecap="round" className="stroke-foreground" />
                <circle cx={xOf(at)} cy={yOf(tempAt)} r={7} strokeWidth={2.5} className="fill-background stroke-foreground" />
              </g>
            )}
          </svg>
        )}
      </div>
      {summary && trace.length > 0 && readout === false && (
        <p className="type-body-sm text-muted-foreground">
          {capital(sum)}, ramping at {fmtT(ramp ?? program.ramp ?? DEFAULT_RAMP)} °C/s.
        </p>
      )}
    </div>
  )
}

/** A key to the colors: what each kind of step is, with how many there are. */
function PcrLegend({ program, className, ...props }: Omit<React.ComponentProps<"ul">, "children"> & { program: PcrProgram }) {
  const counts = new Map<PcrStepKind, number>()
  program.stages.forEach((st, si) => st.steps.forEach((_, k) => counts.set(stepKind(program, si, k), (counts.get(stepKind(program, si, k)) ?? 0) + 1)))
  return (
    <ul data-slot="pcr-legend" className={cn("flex flex-wrap gap-x-5 gap-y-1.5 type-label-md text-foreground", className)} {...props}>
      {(Object.keys(COLORS) as PcrStepKind[])
        .filter((k) => counts.has(k))
        .map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span aria-hidden className={cn("size-2.5 rounded-full", COLORS[k].dot)} />
            {COLORS[k].name}
            <span className="text-muted-foreground tabular-nums">{counts.get(k)}</span>
          </li>
        ))}
    </ul>
  )
}

export { PcrProfile, PcrLegend, type PcrProfileProps }
