"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Icon } from "@/registry/nelumbo/ui/icon"
import { IconButton } from "@/registry/nelumbo/ui/icon-button"

/**
 * Nelumbo PCR
 *
 * A thermal cycler program, drawn the way cyclers show it: each step a
 * plateau at its temperature, joined by ramps, with its temperature above and
 * its time below; a cycled stage on a tile of its own with its count at the
 * top. The same drawing is the editor: with `onProgramChange`, temperatures,
 * times, names and cycle counts are fields in place, a plateau drags up and
 * down, and steps and stages are added and removed where they are.
 *
 *   const [program, setProgram] = React.useState(PCR_PROGRAMS.q5)
 *   <PcrProfile program={program} />                                  // to read
 *   <PcrProfile program={program} onProgramChange={setProgram} />     // to edit
 *   <PcrProfile program={program} variant="run" />                   // the whole run against time
 *
 * Variants:
 * - "program" (default): one column per step, every cycled stage drawn once.
 * - "run": the run unrolled against the clock, every cycle and every ramp at
 *   the block's ramp rate, touchdowns stepping down, the hold trailing off.
 *   Hover, or focus and use the arrow keys, for the temperature at a moment.
 *
 * A step's kind (denature, anneal, extend, hold) sets its color and its name,
 * and is read from its temperature and place unless given: 90 °C and over
 * denatures, 15 °C and under holds, inside a cycle 68 °C and over extends and
 * the rest anneals, after the cycles it is the final extension.
 *
 * Fields take what people type: "95", "62.5 °C"; "30", "0:30", "1:30",
 * "2 min", "1m30s", "∞" or "hold". Up and Down nudge a temperature by 0.5 °C
 * (Shift, 5) and a time by 5 s (Shift, 1 min). Dragging a plateau snaps to
 * 0.5 °C, or 0.1 with Alt.
 *
 * Helpers: `pcrTrace` (the run as segments in time), `pcrDuration`,
 * `stepKind` and `stepName`, `parseTime` and `formatTime`, the editing
 * functions (`updatePcrStep`, `addPcrStep`, `removePcrStep`, `addPcrStage`,
 * `updatePcrStage`) and `PCR_PROGRAMS`, programs from the polymerases' own
 * protocols to start from.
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

const KINDS: Record<PcrStepKind, { line: string; area: string; text: string; dot: string }> = {
  denature: { line: "stroke-red", area: "fill-red/12 dark:fill-red/16", text: "text-red", dot: "bg-red" },
  anneal: { line: "stroke-blue", area: "fill-blue/12 dark:fill-blue/16", text: "text-blue", dot: "bg-blue" },
  extend: { line: "stroke-green", area: "fill-green/12 dark:fill-green/16", text: "text-green", dot: "bg-green" },
  hold: { line: "stroke-cyan", area: "fill-cyan/12 dark:fill-cyan/16", text: "text-cyan", dot: "bg-cyan" },
  other: { line: "stroke-purple", area: "fill-purple/12 dark:fill-purple/16", text: "text-purple", dot: "bg-purple" },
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

/** A value shown as text that is a field when focused: commits on Enter or blur, Escape puts it back. */
function InlineField({
  shown,
  edit,
  commit,
  nudge,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
  shown: string
  edit: string
  /** Applies the text; false when it can't be read. */
  commit: (text: string) => boolean
  /** Up and Down: the new text after a nudge, already applied. */
  nudge?: (dir: 1 | -1, big: boolean, fine: boolean, text: string) => string | null
}) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const cancel = React.useRef(false)
  const [bad, setBad] = React.useState(false)
  return (
    <input
      {...props}
      value={draft ?? shown}
      aria-invalid={bad || undefined}
      spellCheck={false}
      autoComplete="off"
      className={cn(
        "h-6 min-w-0 rounded-md bg-transparent px-1 text-center tabular-nums outline-none transition-colors duration-150",
        "hover:bg-foreground/6 focus:bg-surface-container-highest focus-visible:outline-2 focus-visible:outline-ring",
        "aria-invalid:bg-destructive-container aria-invalid:text-destructive-container-foreground aria-invalid:outline-destructive",
        className
      )}
      onFocus={(e) => {
        setDraft(edit)
        const el = e.currentTarget
        requestAnimationFrame(() => el.select())
        props.onFocus?.(e)
      }}
      onChange={(e) => {
        setDraft(e.target.value)
        setBad(false)
      }}
      onBlur={(e) => {
        if (!cancel.current && draft !== null && draft !== edit) commit(draft)
        cancel.current = false
        setDraft(null)
        setBad(false)
        props.onBlur?.(e)
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          if (draft !== null && !commit(draft)) return setBad(true)
          setDraft(null)
          e.currentTarget.blur()
        } else if (e.key === "Escape") {
          cancel.current = true
          setBad(false)
          e.currentTarget.blur()
        } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && nudge) {
          e.preventDefault()
          const next = nudge(e.key === "ArrowUp" ? 1 : -1, e.shiftKey, e.altKey, draft ?? edit)
          if (next !== null) {
            setDraft(next)
            setBad(false)
          }
        }
        props.onKeyDown?.(e)
      }}
    />
  )
}

/** A name on up to two lines: Enter commits, Escape puts it back. */
function NameField({ value, commit, className, ...props }: Omit<React.ComponentProps<"textarea">, "value" | "onChange"> & { value: string; commit: (text: string) => void }) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const cancel = React.useRef(false)
  return (
    <textarea
      {...props}
      rows={2}
      value={draft ?? value}
      spellCheck={false}
      className={cn(
        "h-8 w-0 min-w-0 flex-1 resize-none text-center overflow-hidden rounded-md bg-transparent px-1 py-0.5 type-label-md leading-[0.875rem] text-muted-foreground outline-none transition-colors duration-150 [field-sizing:fixed]",
        "hover:bg-foreground/6 focus:bg-surface-container-highest focus:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
        className
      )}
      onFocus={(e) => {
        setDraft(value)
        const el = e.currentTarget
        requestAnimationFrame(() => el.select())
      }}
      onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
      onBlur={() => {
        if (!cancel.current && draft !== null && draft !== value) commit(draft.trim())
        cancel.current = false
        setDraft(null)
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          e.currentTarget.blur()
        } else if (e.key === "Escape") {
          cancel.current = true
          e.currentTarget.blur()
        }
      }}
    />
  )
}

// geometry of the program view, px
const COL_MIN = 96
const COL_MAX = 200
const GUTTER = 34
const HEAD = 40
const PAD_TOP = 46
const PAD_BOTTOM = 30
const NAME = 34
const STAGE_GAP = 10
const ADD_COL = 64

type PcrProfileProps = Omit<React.ComponentProps<"div">, "children"> & {
  program: PcrProgram
  /** Makes it an editor: every change comes back as a new program. */
  onProgramChange?: (program: PcrProgram) => void
  variant?: "program" | "run"
  /** px, the drawing alone. Default 300 for a program, 240 for a run. */
  height?: number
  /** The line under the drawing: cycles, how long, the hold. Default true. */
  summary?: boolean
  /** Ramp rate for the run and the summary, °C a second; default the program's, else 3. */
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

function ProgramView({ program, onProgramChange, height = 300, summary = true, ramp, className, "aria-label": ariaLabel, ...props }: Omit<PcrProfileProps, "variant">) {
  const [ref, width] = useWidth()
  const editable = !!onProgramChange
  const change = React.useRef(onProgramChange)
  change.current = onProgramChange
  const latest = React.useRef(program)
  latest.current = program
  const set = (p: PcrProgram) => change.current?.(p)

  // columns: one per step, a gap between stages
  const flat = program.stages.flatMap((st, si) => st.steps.map((s, k) => ({ s, si, k })))
  const n = flat.length
  const gaps = Math.max(0, program.stages.length - 1) * STAGE_GAP
  const extra = editable ? ADD_COL + STAGE_GAP : 0
  const cw = clamp(n ? (width - GUTTER - gaps - extra - 4) / n : COL_MIN, COL_MIN, COL_MAX)
  const xs: number[] = []
  {
    let x = GUTTER
    let prev = -1
    for (const f of flat) {
      if (prev !== -1 && f.si !== prev) x += STAGE_GAP
      xs.push(x)
      x += cw
      prev = f.si
    }
  }
  const contentW = Math.max(width, (xs.length ? xs[xs.length - 1] + cw : GUTTER) + extra + 4)
  const H = height
  const plotTop = HEAD + PAD_TOP
  const plotBottom = H - NAME - PAD_BOTTOM
  const yOf = (t: number) => plotBottom - ((clamp(t, T_MIN, T_MAX) - T_MIN) / (T_MAX - T_MIN)) * (plotBottom - plotTop)
  const tOf = (y: number) => T_MIN + ((plotBottom - y) / (plotBottom - plotTop)) * (T_MAX - T_MIN)
  const rampW = Math.min(36, cw * 0.3)
  const stageSpan = (si: number) => {
    const idx = flat.map((f, i) => (f.si === si ? i : -1)).filter((i) => i >= 0)
    if (!idx.length) return null
    return { x: xs[idx[0]], w: xs[idx[idx.length - 1]] + cw - xs[idx[0]] }
  }

  // dragging a plateau
  const svg = React.useRef<SVGSVGElement>(null)
  const [drag, setDrag] = React.useState<number | null>(null)
  const [hover, setHover] = React.useState<number | null>(null)
  const onDrag = (e: React.PointerEvent, i: number) => {
    const r = svg.current?.getBoundingClientRect()
    if (!r) return
    const raw = tOf(e.clientY - r.top)
    const snap = e.altKey ? 0.1 : 0.5
    const t = clamp(Math.round(raw / snap) * snap, T_MIN, T_MAX)
    const { si, k } = flat[i]
    const s = latest.current.stages[si].steps[k]
    const v = round1(t)
    if (v === s.temperature) return
    const g = s.gradient ? ([round1(s.gradient[0] + v - s.temperature), round1(s.gradient[1] + v - s.temperature)] as [number, number]) : undefined
    set(updatePcrStep(latest.current, si, k, g ? { temperature: v, gradient: g } : { temperature: v }))
  }

  const label = ariaLabel ?? `PCR program${program.name ? `, ${program.name}` : ""}: ${describe(program)}`

  return (
    <div data-slot="pcr-profile" className={cn("grid w-full min-w-0 gap-3", className)} {...props}>
      <div ref={ref} className="w-full min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:thin]">
        <div
          className="relative select-none"
          style={{ width: contentW, height: H }}
          {...(editable ? { role: "group", "aria-label": label } : { role: "img", "aria-label": label })}
        >
          {width > 0 && (
            <>
              <svg ref={svg} width={contentW} height={H} aria-hidden className="absolute inset-0 block overflow-visible">
                {/* cycled stages sit on a tile of their own */}
                {program.stages.map((st, si) => {
                  const sp = stageSpan(si)
                  if (!sp || st.cycles <= 1) return null
                  return <rect key={si} x={sp.x - 3} y={4} width={sp.w + 6} height={H - 8} rx={20} className="fill-surface-container-high/70 dark:fill-surface-container-high" />
                })}
                {/* the temperature scale */}
                {[0, 25, 50, 75, 100].map((t) => (
                  <g key={t}>
                    <line x1={GUTTER - 4} x2={contentW - (editable ? ADD_COL : 0)} y1={yOf(t)} y2={yOf(t)} className="stroke-outline-variant/60" strokeDasharray="2 4" />
                    <text x={GUTTER - 10} y={yOf(t) + 3.5} textAnchor="end" className="fill-muted-foreground text-[0.625rem] tabular-nums">
                      {t}°
                    </text>
                  </g>
                ))}
                {/* each step: the ramp into it and its plateau, with the area under them in its color */}
                {flat.map((f, i) => {
                  const { s, si, k } = f
                  const kind = KINDS[stepKind(program, si, k)]
                  const x = xs[i]
                  const prevX = i ? xs[i - 1] + cw - 6 : x
                  const prevT = i ? flat[i - 1].s.temperature : AMBIENT
                  const y0 = yOf(prevT)
                  const y = yOf(s.temperature)
                  const px0 = x + rampW
                  const px1 = x + cw - 6
                  const lit = hover === i || drag === i
                  return (
                    <g key={i}>
                      <path d={`M${prevX} ${y0}L${px0} ${y}L${px1} ${y}L${px1} ${plotBottom}L${prevX} ${plotBottom}Z`} className={kind.area} />
                      <line x1={prevX} y1={y0} x2={px0} y2={y} strokeWidth={1.5} strokeLinecap="round" className={i ? "stroke-muted-foreground/60" : "stroke-muted-foreground/40"} strokeDasharray={i ? undefined : "3 3"} />
                      {s.gradient && (
                        <rect x={px0} y={yOf(s.gradient[1])} width={px1 - px0} height={yOf(s.gradient[0]) - yOf(s.gradient[1])} rx={3} className={kind.area} />
                      )}
                      {s.gradient && (
                        <>
                          <line x1={px0} x2={px1} y1={yOf(s.gradient[1])} y2={yOf(s.gradient[1])} strokeWidth={1.5} strokeLinecap="round" className={kind.line} opacity={0.6} />
                          <line x1={px0} x2={px1} y1={yOf(s.gradient[0])} y2={yOf(s.gradient[0])} strokeWidth={1.5} strokeLinecap="round" className={kind.line} opacity={0.6} />
                        </>
                      )}
                      <line
                        x1={px0}
                        x2={px1}
                        y1={y}
                        y2={y}
                        strokeWidth={lit ? 5 : 3.5}
                        strokeLinecap="round"
                        strokeDasharray={s.hold ? "0 0" : undefined}
                        className={cn(kind.line, "transition-[stroke-width] duration-150")}
                      />
                      {s.hold && (
                        <line x1={px1} x2={px1 + 4} y1={y} y2={y} strokeWidth={3.5} strokeLinecap="round" className={kind.line} strokeDasharray="0.1 6" opacity={0.7} />
                      )}
                      {editable && (
                        <>
                          <circle cx={(px0 + px1) / 2} cy={y} r={lit ? 7 : 5.5} className={cn("fill-background stroke-2 transition-[r] duration-150", kind.line)} />
                          <rect
                            x={px0 - 4}
                            y={y - 11}
                            width={px1 - px0 + 8}
                            height={22}
                            fill="transparent"
                            className="cursor-ns-resize touch-none"
                            onPointerEnter={() => setHover(i)}
                            onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                            onPointerDown={(e) => {
                              e.currentTarget.setPointerCapture(e.pointerId)
                              setDrag(i)
                            }}
                            onPointerMove={(e) => drag === i && onDrag(e, i)}
                            onPointerUp={() => setDrag(null)}
                            onPointerCancel={() => setDrag(null)}
                          />
                        </>
                      )}
                    </g>
                  )
                })}
              </svg>

              {/* stage heads: the cycle count, and in an editor, a step to add */}
              {program.stages.map((st, si) => {
                const sp = stageSpan(si)
                if (!sp) return null
                const cycled = st.cycles > 1
                if (!cycled && !editable) return null
                return (
                  <div key={si} className="group/stage absolute flex items-center justify-between gap-1 px-2" style={{ left: sp.x, width: sp.w, top: 10, height: HEAD - 10 }}>
                    {editable ? (
                      <label
                        className={cn(
                          "flex h-7 items-center gap-0.5 rounded-full ps-2 pe-1 type-label-md transition-opacity duration-150",
                          cycled ? "bg-surface-container-highest text-foreground" : "text-muted-foreground opacity-0 group-hover/stage:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-60"
                        )}
                        title={cycled ? `${st.cycles} cycles` : "Repeat this stage"}
                      >
                        <Icon name="repeat" size={16} />
                        <InlineField
                          aria-label={`Stage ${si + 1}, cycles`}
                          className="w-[3.25ch] px-0.5 type-label-md"
                          shown={`${st.cycles}`}
                          edit={`${st.cycles}`}
                          commit={(t) => {
                            const v = Number(t.trim().replace(/[×x]$/i, ""))
                            if (!Number.isInteger(v) || v < 1 || v > MAX_CYCLES) return false
                            set(updatePcrStage(latest.current, si, { cycles: v }))
                            return true
                          }}
                          nudge={(d, big) => {
                            const v = clamp(st.cycles + d * (big ? 5 : 1), 1, MAX_CYCLES)
                            set(updatePcrStage(latest.current, si, { cycles: v }))
                            return `${v}`
                          }}
                        />
                        <span className="pe-1">×</span>
                      </label>
                    ) : (
                      <span className="mx-auto flex h-7 items-center gap-1 rounded-full bg-surface-container-highest px-2.5 type-label-md text-foreground tabular-nums">
                        <Icon name="repeat" size={16} />
                        {st.cycles} cycles
                      </span>
                    )}
                    {editable && (
                      <IconButton
                        size="xs"
                        icon="add"
                        label={`Add a step to stage ${si + 1}`}
                        className="opacity-0 transition-opacity duration-150 group-hover/stage:opacity-100 focus-visible:opacity-100"
                        onClick={() => set(addPcrStep(latest.current, si))}
                      />
                    )}
                  </div>
                )
              })}

              {/* each step's temperature above its plateau, its time below, its name at the foot */}
              {flat.map((f, i) => {
                const { s, si, k } = f
                const kindId = stepKind(program, si, k)
                const kind = KINDS[kindId]
                const x = xs[i]
                const px0 = x + rampW
                const px1 = x + cw - 6
                const mid = (px0 + px1) / 2
                const y = yOf(s.temperature)
                const top = s.gradient ? yOf(s.gradient[1]) : y
                const bottom = s.gradient ? yOf(s.gradient[0]) : y
                const name = stepName(program, si, k)
                const where = `Stage ${si + 1}, ${name}`
                const nudgeTemp = (d: 1 | -1, big: boolean, fine: boolean) => {
                  const cur = latest.current.stages[si].steps[k]
                  const v = clamp(round1(cur.temperature + d * (big ? 5 : fine ? 0.1 : 0.5)), T_MIN, T_MAX)
                  const g = cur.gradient ? ([round1(cur.gradient[0] + v - cur.temperature), round1(cur.gradient[1] + v - cur.temperature)] as [number, number]) : undefined
                  set(updatePcrStep(latest.current, si, k, g ? { temperature: v, gradient: g } : { temperature: v }))
                  return fmtT(v)
                }
                return (
                  <React.Fragment key={i}>
                    <div className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center" style={{ left: mid, top: top - (s.touchdown ? 42 : 30) }}>
                      {s.touchdown ? (
                        <span className={cn("flex items-center gap-0.5 type-label-sm tabular-nums", kind.text)}>
                          <Icon name={s.touchdown < 0 ? "south_east" : "north_east"} size={12} />
                          {`${s.touchdown > 0 ? "+" : "−"}${fmtT(Math.abs(s.touchdown))} °C a cycle`}
                        </span>
                      ) : null}
                      {editable && !s.gradient ? (
                        <InlineField
                          aria-label={`${where}, temperature`}
                          className="pointer-events-auto w-[4.75rem] type-label-lg font-semibold"
                          shown={fmtTemp(s)}
                          edit={fmtT(s.temperature)}
                          commit={(t) => {
                            const v = parseTemperature(t)
                            if (v === null) return false
                            set(updatePcrStep(latest.current, si, k, { temperature: v }))
                            return true
                          }}
                          nudge={nudgeTemp}
                        />
                      ) : (
                        <span className="h-6 px-1 type-label-lg leading-6 font-semibold whitespace-nowrap tabular-nums">{fmtTemp(s)}</span>
                      )}
                    </div>
                    <div className="pointer-events-none absolute flex -translate-x-1/2 items-center gap-0.5" style={{ left: mid, top: bottom + 6 }}>
                      {editable ? (
                        <InlineField
                          aria-label={`${where}, time`}
                          className="pointer-events-auto w-[4.25rem] type-label-md text-muted-foreground focus:text-foreground"
                          shown={s.hold ? "∞" : formatTime(s.seconds)}
                          edit={s.hold ? "∞" : formatTime(s.seconds)}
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
                      ) : (
                        <span className="h-6 px-1 type-label-md leading-6 text-muted-foreground tabular-nums">{s.hold ? "∞" : formatTime(s.seconds)}</span>
                      )}
                      {s.read && <Icon name="photo_camera" size={14} label="Plate read" className={kind.text} />}
                    </div>
                    <div className="group/step absolute flex items-center justify-center gap-1" style={{ left: x + 2, width: cw - 6, top: H - NAME - 4, height: NAME }}>
                      {!editable && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", kind.dot)} />}
                      {editable && (
                        <button
                          type="button"
                          aria-label={`Remove ${name}, stage ${si + 1}`}
                          title="Remove this step"
                          onClick={() => set(removePcrStep(latest.current, si, k))}
                          className="state-layer absolute -top-5 right-0 z-10 grid size-6 cursor-pointer place-items-center rounded-full bg-surface-container-highest text-muted-foreground opacity-0 shadow-e1 outline-none transition-opacity duration-150 group-hover/step:opacity-100 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring [@media(hover:none)]:opacity-100"
                        >
                          <Icon name="close" size={14} />
                        </button>
                      )}
                      {editable ? (
                        <NameField
                          aria-label={`Stage ${si + 1}, step ${k + 1}, name`}
                          placeholder={name}
                          value={s.name ?? name}
                          commit={(t) => {
                            const auto = stepName(updatePcrStep(latest.current, si, k, { name: undefined }), si, k)
                            set(updatePcrStep(latest.current, si, k, { name: t && t !== auto ? t : undefined }))
                          }}
                        />
                      ) : (
                        <span className="line-clamp-2 text-center type-label-md leading-[0.875rem] text-muted-foreground" title={name}>
                          {name}
                        </span>
                      )}
                    </div>
                  </React.Fragment>
                )
              })}

              {/* an editor ends with a stage to add */}
              {editable && (
                <div className="absolute flex flex-col items-center justify-center gap-1" style={{ left: contentW - ADD_COL - 4, width: ADD_COL, top: 4, height: H - 8 }}>
                  <button
                    type="button"
                    aria-label="Add a stage"
                    onClick={() => set(addPcrStage(latest.current))}
                    className="tactile state-layer flex h-full w-full flex-col items-center justify-center gap-1 rounded-[20px] border border-dashed border-outline-variant type-label-md text-muted-foreground outline-none hover:border-outline hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Icon name="add" size={20} />
                    Stage
                  </button>
                </div>
              )}
              {!n && !editable && (
                <p className="absolute inset-0 grid place-items-center type-body-md text-muted-foreground">No steps</p>
              )}
            </>
          )}
        </div>
      </div>
      {summary && n > 0 && <p className="type-body-sm text-muted-foreground">{capital(pcrSummary({ ...program, ramp: ramp ?? program.ramp }))}{program.lid ? `, lid at ${program.lid} °C` : ""}.</p>}
    </div>
  )
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// ---------------------------------------------------------------- the run

function niceStep(span: number, target: number) {
  const raw = span / target
  const steps = [30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200]
  return steps.find((s) => s >= raw) ?? 7200
}

function RunView({ program, height = 240, summary = true, ramp, className, "aria-label": ariaLabel, ...props }: Omit<PcrProfileProps, "variant" | "onProgramChange">) {
  const [ref, width] = useWidth()
  const trace = React.useMemo(() => pcrTrace(program, { ramp }), [program, ramp])
  const total = trace.length ? trace[trace.length - 1].t1 : 0
  const held = trace.at(-1)?.hold
  const W = Math.max(width, 1)
  const H = height
  const top = 30
  const bottom = H - 24
  const left = GUTTER
  const right = W - 6
  const tail = held ? Math.max(24, (right - left) * 0.04) : 0
  const xOf = (t: number) => left + (total ? (t / total) * (right - left - tail) : 0)
  const yOf = (T: number) => bottom - ((clamp(T, T_MIN, T_MAX) - T_MIN) / (T_MAX - T_MIN)) * (bottom - top)
  const plateaus = React.useMemo(() => trace.map((s, i) => ({ s, i })).filter((p) => !p.s.ramp), [trace])

  const [hover, setHover] = React.useState<number | null>(null) // seconds
  const [cursor, setCursor] = React.useState(0)
  const [focused, setFocused] = React.useState(false)
  const at = hover ?? (focused && plateaus[cursor] ? (plateaus[cursor].s.t0 + plateaus[cursor].s.t1) / 2 : null)
  const seg = at === null ? null : (trace.find((s) => at >= s.t0 && at <= s.t1) ?? trace.at(-1) ?? null)
  const tempAt = seg && at !== null ? (seg.t1 > seg.t0 ? seg.from + ((seg.to - seg.from) * (at - seg.t0)) / (seg.t1 - seg.t0) : seg.to) : null

  const say = (s: PcrSegment) => {
    const st = program.stages[s.stage]
    const name = stepName(program, s.stage, s.step)
    return `${s.ramp ? `Ramp to ${name.toLowerCase()}` : name}${st.cycles > 1 ? `, cycle ${s.cycle + 1} of ${st.cycles}` : ""}`
  }

  const d = trace.map((s, i) => `${i ? "L" : "M"}${xOf(s.t0).toFixed(1)} ${yOf(s.from).toFixed(1)}L${xOf(s.t1).toFixed(1)} ${yOf(s.to).toFixed(1)}`).join("")
  const step = niceStep(total, Math.max(2, Math.floor((right - left) / 90)))
  const ticks: number[] = []
  for (let t = 0; t <= total; t += step) ticks.push(t)

  // the stretch of each cycled stage, for its band
  const bands = program.stages
    .map((st, si) => {
      const segs = trace.filter((s) => s.stage === si)
      return st.cycles > 1 && segs.length ? { si, t0: segs[0].t0, t1: segs[segs.length - 1].t1, cycles: st.cycles } : null
    })
    .filter((b) => b !== null)

  const label = ariaLabel ?? `PCR run${program.name ? `, ${program.name}` : ""}, ${pcrSummary({ ...program, ramp: ramp ?? program.ramp })}`
  const lastStep = trace.at(-1)

  return (
    <div data-slot="pcr-profile" className={cn("grid w-full min-w-0 gap-3", className)} {...props}>
      <div
        ref={ref}
        className="relative w-full rounded-2xl outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        style={{ height: H }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={Math.max(1, plateaus.length)}
        aria-valuenow={cursor + 1}
        aria-valuetext={plateaus[cursor] ? `${say(plateaus[cursor].s)}, ${fmtT(plateaus[cursor].s.to)} °C, from ${formatTime(plateaus[cursor].s.t0)}` : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          const last = plateaus.length - 1
          let next = cursor
          if (e.key === "ArrowRight") next = Math.min(last, cursor + 1)
          else if (e.key === "ArrowLeft") next = Math.max(0, cursor - 1)
          else if (e.key === "PageDown" || e.key === "PageUp") {
            // a cycle at a time
            const cur = plateaus[cursor]?.s
            const per = cur ? program.stages[cur.stage].steps.length : 1
            next = clamp(cursor + (e.key === "PageDown" ? per : -per), 0, last)
          } else if (e.key === "Home") next = 0
          else if (e.key === "End") next = last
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
                <rect x={xOf(b.t0)} y={4} width={Math.max(0, xOf(b.t1) - xOf(b.t0))} height={bottom - 4} rx={12} className="fill-surface-container-high/70 dark:fill-surface-container-high" />
                <text x={(xOf(b.t0) + xOf(b.t1)) / 2} y={20} textAnchor="middle" className="fill-muted-foreground text-[0.6875rem] font-medium tabular-nums">
                  {`${b.cycles} cycles`}
                </text>
              </g>
            ))}
            {[0, 25, 50, 75, 100].map((t) => (
              <g key={t}>
                <line x1={left - 4} x2={right} y1={yOf(t)} y2={yOf(t)} className="stroke-outline-variant/60" strokeDasharray="2 4" />
                <text x={left - 10} y={yOf(t) + 3.5} textAnchor="end" className="fill-muted-foreground text-[0.625rem] tabular-nums">
                  {t}°
                </text>
              </g>
            ))}
            {ticks.map((t) => (
              <text key={t} x={xOf(t)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[0.625rem] tabular-nums">
                {step >= 60 ? `${Math.round(t / 60)} min` : formatTime(t)}
              </text>
            ))}
            {/* the plateaus in their kind's color, over one neutral line */}
            <path d={d} fill="none" strokeWidth={1.25} strokeLinejoin="round" className="stroke-muted-foreground/70" />
            {plateaus.map(({ s, i }) => {
              if (s.hold) return null
              const kind = KINDS[stepKind(program, s.stage, s.step)]
              return <line key={i} x1={xOf(s.t0)} x2={xOf(s.t1)} y1={yOf(s.to)} y2={yOf(s.to)} strokeWidth={2.5} strokeLinecap="round" className={kind.line} />
            })}
            {held && lastStep && (
              <g className={KINDS.hold.text}>
                <rect x={xOf(total)} y={yOf(lastStep.to) - 1.25} width={tail} height={2.5} rx={1.25} fill="url(#pcr-hold-fade)" />
                <text x={right} y={yOf(lastStep.to) - 7} textAnchor="end" className="fill-current text-[0.6875rem] font-medium">
                  {`${fmtT(lastStep.to)} °C ∞`}
                </text>
              </g>
            )}
            {at !== null && tempAt !== null && (
              <g>
                <line x1={xOf(at)} x2={xOf(at)} y1={top - 6} y2={bottom} className="stroke-foreground/40" strokeWidth={1} />
                <circle cx={xOf(at)} cy={yOf(tempAt)} r={4.5} className="fill-background stroke-foreground" strokeWidth={2} />
              </g>
            )}
          </svg>
        )}
        {at !== null && seg && tempAt !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute z-10 grid max-w-60 gap-0.5 rounded-md bg-inverse-surface px-3 py-2 text-inverse-foreground shadow-e2"
            style={{
              left: xOf(at) + 12 + 200 > W ? undefined : xOf(at) + 12,
              right: xOf(at) + 12 + 200 > W ? W - xOf(at) + 12 : undefined,
              top: clamp(yOf(tempAt) - 52, 0, H - 64),
            }}
          >
            <span className="type-label-lg font-semibold tabular-nums">{`${fmtT(round1(tempAt))} °C`}</span>
            <span className="type-label-sm opacity-80">{say(seg)}</span>
            <span className="type-label-sm tabular-nums opacity-80">{`at ${formatTime(at)}`}</span>
          </div>
        )}
      </div>
      {summary && trace.length > 0 && (
        <p className="type-body-sm text-muted-foreground">
          {capital(pcrSummary({ ...program, ramp: ramp ?? program.ramp }))}, ramping at {fmtT(ramp ?? program.ramp ?? DEFAULT_RAMP)} °C/s.
        </p>
      )}
    </div>
  )
}

export { PcrProfile, type PcrProfileProps }
