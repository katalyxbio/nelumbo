"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/nelumbo/ui/button"
import { Checkbox } from "@/registry/nelumbo/ui/checkbox"
import { Icon, type IconName } from "@/registry/nelumbo/ui/icon"
import { RadioGroup, RadioGroupItem } from "@/registry/nelumbo/ui/radio-group"

/**
 * Nelumbo Questions: what an AI agent asks when it needs the person to decide.
 *
 *   <Questions
 *     agent="Claude"
 *     questions={[
 *       {
 *         id: "db",
 *         header: "Database",
 *         question: "Which database should the service use?",
 *         options: [
 *           { value: "pg", label: "PostgreSQL", description: "Relational, what the rest of the stack runs on", recommended: true },
 *           { value: "sqlite", label: "SQLite", description: "A file, nothing to host" },
 *         ],
 *         other: true,
 *       },
 *     ]}
 *     onSubmit={(answers) => send(answers)}
 *   />
 *
 * One card for one or several questions, built to be answered in a few
 * seconds:
 *
 * - Each option is a tile with a label and a line of description around
 *   Nelumbo's own Radio (single choice) or Checkbox (`multiple`), so it is a
 *   real form control; the one the agent would pick carries a "Recommended" pill and
 *   comes first.
 * - `other` adds a last tile that opens a text field, so the agent's list is
 *   never a wall. Choosing a single-choice option moves on to the next
 *   question (`autoAdvance`); the last question waits for Submit.
 * - With several questions the headers become a row of steps that show which
 *   are answered; the footer reads "Next", then "Submit" once everything
 *   required has an answer. Skip hands `onSkip` back to the agent.
 * - Options with a `preview` (a code snippet, a layout, a mock) show it
 *   beside the list for the one under the pointer or in focus.
 * - Keyboard: ↑ ↓ move between options, 1 to 9 pick one, Enter goes on.
 *   After Submit the card folds into a summary of the answers, which Edit
 *   opens again.
 */

export type QuestionOption = {
  value: string
  label: string
  description?: string
  icon?: IconName
  /** Marks the option the agent would choose. */
  recommended?: boolean
  /** Shown beside the list while this option is under the pointer or in focus. */
  preview?: React.ReactNode
}

export type Question = {
  id: string
  /** Short name for the step, a word or two. */
  header?: string
  question: string
  options: QuestionOption[]
  /** More than one option may be chosen. */
  multiple?: boolean
  /** Adds an "Other" tile with a text field; a string sets its label. */
  other?: boolean | string
  /** A question without an answer blocks Submit unless this is false. Default true. */
  required?: boolean
}

export type Answer = { values: string[]; other?: string }
export type Answers = Record<string, Answer>

type QuestionsProps = Omit<React.ComponentProps<"div">, "onSubmit" | "defaultValue"> & {
  questions: Question[]
  /** Who is asking, for the title. */
  agent?: string
  value?: Answers
  defaultValue?: Answers
  onValueChange?: (answers: Answers) => void
  onSubmit?: (answers: Answers) => void
  /** Shows a Skip button; called when it is pressed. */
  onSkip?: () => void
  submitLabel?: string
  /** Move to the next question as soon as a single-choice option is picked. Default true. */
  autoAdvance?: boolean
  /** Controls the folded state: "answered" shows the summary. */
  status?: "open" | "answered"
}


const has = (a?: Answer) => !!a && (a.values.length > 0 || !!a.other?.trim())

function Questions({
  questions,
  agent = "Claude",
  value: valueProp,
  defaultValue,
  onValueChange,
  onSubmit,
  onSkip,
  submitLabel = "Submit",
  autoAdvance = true,
  status: statusProp,
  className,
  ...props
}: QuestionsProps) {
  const [inner, setInner] = React.useState<Answers>(defaultValue ?? {})
  const answers = valueProp ?? inner
  const set = (next: Answers) => {
    if (valueProp === undefined) setInner(next)
    onValueChange?.(next)
  }
  const [step, setStep] = React.useState(0)
  const [doneState, setDone] = React.useState(false)
  const done = statusProp ? statusProp === "answered" : doneState
  const [peek, setPeek] = React.useState<string | null>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const n = questions.length
  const q = questions[Math.min(step, n - 1)]
  const a = answers[q.id]
  const required = (x: Question) => x.required !== false
  const complete = questions.every((x) => !required(x) || has(answers[x.id]))
  const last = step === n - 1
  const answered = questions.filter((x) => has(answers[x.id])).length

  const ordered = [...q.options].sort((x, y) => Number(!!y.recommended) - Number(!!x.recommended))
  const otherLabel = typeof q.other === "string" ? q.other : "Other"
  const otherOn = a?.other !== undefined
  const advance = React.useRef(false)

  const pick = (v: string, byPointer = false) => {
    const cur = a ?? { values: [] }
    let next: Answer
    if (q.multiple) next = { ...cur, values: cur.values.includes(v) ? cur.values.filter((x) => x !== v) : [...cur.values, v] }
    else next = { values: [v] }
    set({ ...answers, [q.id]: next })
    advance.current = false
    if (!q.multiple && autoAdvance && !last && byPointer) {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setStep((s) => Math.min(n - 1, s + 1)), 260)
    }
  }
  const selectOther = () => {
    advance.current = false
    set({ ...answers, [q.id]: { values: [], other: a?.other ?? "" } })
  }
  const toggleOther = () => {
    const cur = a ?? { values: [] }
    if (cur.other !== undefined) {
      const { other: _o, ...rest } = cur
      void _o
      set({ ...answers, [q.id]: rest })
    } else set({ ...answers, [q.id]: { values: q.multiple ? cur.values : [], other: "" } })
  }
  const typeOther = (text: string) => set({ ...answers, [q.id]: { values: q.multiple ? (a?.values ?? []) : [], other: text } })

  const submit = () => {
    setDone(true)
    onSubmit?.(answers)
  }
  const next = () => (last ? complete && submit() : setStep((s) => s + 1))

  const onKeyDown = (ev: React.KeyboardEvent) => {
    const t = ev.target as HTMLElement
    if (t.tagName === "TEXTAREA" || t.tagName === "INPUT") {
      if (ev.key === "Enter" && !ev.shiftKey && t.tagName === "INPUT") {
        ev.preventDefault()
        next()
      }
      return
    }
    const items = [...(list.current?.querySelectorAll<HTMLElement>("[data-option]") ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (q.multiple && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) {
      ev.preventDefault()
      const j = ev.key === "ArrowDown" ? Math.min(items.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1)
      items[j]?.focus()
    } else if (/^[1-9]$/.test(ev.key)) {
      const o = ordered[Number(ev.key) - 1]
      if (o) {
        ev.preventDefault()
        pick(o.value, true)
        items[Number(ev.key) - 1]?.focus()
      }
    } else if (ev.key === "Enter" && t.dataset.option === undefined) {
      ev.preventDefault()
      next()
    }
  }

  if (done)
    return (
      <div data-slot="questions" data-status="answered" className={cn("w-full rounded-[28px] bg-surface-container p-5 dark:bg-surface-container-high", className)} {...props}>
        <div className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-full bg-brand/15 text-brand">
            <Icon name="check" size={18} weight={600} />
          </span>
          <p className="type-title-sm flex-1">{`${agent}'s ${n > 1 ? "questions" : "question"} answered`}</p>
          <Button variant="ghost" size="sm" onClick={() => setDone(false)}>
            Edit
          </Button>
        </div>
        <dl className="mt-3 grid gap-2">
          {questions.map((x) => {
            const ans = answers[x.id]
            const labels = [...(ans?.values ?? []).map((v) => x.options.find((o) => o.value === v)?.label ?? v), ...(ans?.other?.trim() ? [ans.other.trim()] : [])]
            return (
              <div key={x.id} className="rounded-2xl bg-surface-container-high px-4 py-3 dark:bg-surface-container-highest">
                <dt className="type-label-sm text-muted-foreground">{x.header ?? x.question}</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {labels.length ? (
                    labels.map((l) => (
                      <span key={l} className="type-label-md rounded-full bg-brand/15 px-2.5 py-0.5">
                        {l}
                      </span>
                    ))
                  ) : (
                    <span className="type-body-sm text-muted-foreground">Skipped</span>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
      </div>
    )

  const shown = ordered.find((o) => o.value === (peek ?? a?.values[a.values.length - 1]))?.preview ? ordered.find((o) => o.value === (peek ?? a?.values[a.values.length - 1])) : undefined
  const anyPreview = ordered.some((o) => o.preview)

  return (
    <div data-slot="questions" className={cn("w-full overflow-hidden rounded-[28px] bg-surface-container dark:bg-surface-container-high", className)} onKeyDown={onKeyDown} {...props}>
      <div className="flex items-center gap-3 px-5 pt-4 pb-1">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
          <Icon name="help" fill size={18} />
        </span>
        <p className="type-label-lg flex-1 text-muted-foreground">{n > 1 ? `${agent} has ${n} questions` : `${agent} has a question`}</p>
        {n > 1 && (
          <span className="type-label-md text-muted-foreground tabular-nums" aria-live="polite">
            {`${step + 1} of ${n}`}
          </span>
        )}
      </div>

      {n > 1 && (
        <div role="tablist" aria-label="Questions" className="flex gap-1.5 overflow-x-auto px-5 pt-2 pb-1">
          {questions.map((x, i) => {
            const ok = has(answers[x.id])
            return (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={i === step}
                onClick={() => setStep(i)}
                className={cn(
                  "type-label-md inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 outline-none transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  i === step ? "bg-brand/20 text-foreground" : "bg-surface-container-high text-muted-foreground hover:text-foreground dark:bg-surface-container-highest",
                )}
              >
                {ok ? <Icon name="check" size={16} weight={600} className="text-brand" /> : <span className="tabular-nums">{i + 1}</span>}
                {x.header ?? `Question ${i + 1}`}
              </button>
            )
          })}
        </div>
      )}

      <div className={cn("grid gap-5 px-5 pt-3 pb-4", anyPreview && "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
        <div>
          <h3 className="type-title-md text-balance" id={`${q.id}-q`}>
            {q.question}
          </h3>
          <p className="type-body-sm mt-0.5 text-muted-foreground">{q.multiple ? "Choose any that apply" : "Choose one"}</p>
          <ListBox ref={list} multiple={!!q.multiple} labelledBy={`${q.id}-q`} value={otherOn ? OTHER : (a?.values[0] ?? "")} onChange={(v) => (v === OTHER ? selectOther() : pick(v, advance.current))}>
            {ordered.map((o, i) => {
              const on = !!a?.values.includes(o.value)
              return (
                <label
                  key={o.value}
                  onPointerDown={() => (advance.current = true)}
                  onPointerEnter={() => setPeek(o.value)}
                  onPointerLeave={() => setPeek(null)}
                  onFocus={() => setPeek(o.value)}
                  onBlur={() => setPeek(null)}
                  className={cn(
                    "state-layer group/opt relative flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring",
                    "rounded-[10px] first:rounded-t-[22px] last:rounded-b-[22px]",
                    on ? "bg-brand/18 dark:bg-brand/22" : "bg-surface-container-high dark:bg-surface-container-highest",
                  )}
                >
                  <Control multiple={!!q.multiple} value={o.value} checked={on} onToggle={() => pick(o.value, false)} />
                  {o.icon && <Icon name={o.icon} size={22} className="text-muted-foreground" />}
                  <span className="min-w-0 flex-1">
                    <span className="type-label-lg flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {o.label}
                      {o.recommended && <span className="type-label-sm rounded-full bg-brand/20 px-2 py-0.5 text-brand">Recommended</span>}
                    </span>
                    {o.description && <span className="type-body-sm mt-0.5 block text-muted-foreground">{o.description}</span>}
                  </span>
                  {i < 9 && <kbd className="type-label-sm hidden size-6 shrink-0 place-items-center rounded-md bg-foreground/8 text-muted-foreground tabular-nums sm:grid">{i + 1}</kbd>}
                </label>
              )
            })}
            {q.other && (
              <div
                className={cn(
                  "state-layer relative rounded-[10px] last:rounded-b-[22px] first:rounded-t-[22px] transition-colors",
                  otherOn ? "bg-brand/18 dark:bg-brand/22" : "bg-surface-container-high dark:bg-surface-container-highest",
                )}
              >
                <label className="flex w-full cursor-pointer items-center gap-3 rounded-[inherit] px-4 py-3 text-left has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring">
                  <Control multiple={!!q.multiple} value={OTHER} checked={otherOn} onToggle={toggleOther} />
                  <span className="type-label-lg flex-1">{otherLabel}</span>
                  <Icon name="edit" size={20} className="text-muted-foreground" />
                </label>
                {otherOn && (
                  <div className="relative px-4 pb-3 pl-[3rem]">
                    <input
                      autoFocus
                      value={a?.other ?? ""}
                      onChange={(e) => typeOther(e.target.value)}
                      aria-label={`${otherLabel}: ${q.question}`}
                      placeholder="Type your answer"
                      className="type-body-md h-10 w-full rounded-xl bg-surface-container px-3 outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring dark:bg-surface-container"
                    />
                  </div>
                )}
              </div>
            )}
          </ListBox>
        </div>
        {anyPreview && (
          <div className="hidden min-h-40 rounded-[22px] bg-surface-container-high p-4 md:block dark:bg-surface-container-highest" aria-live="polite">
            {shown?.preview ?? <p className="type-body-sm text-muted-foreground">Point at an option to see what it looks like.</p>}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 px-5 pb-5">
        {onSkip && (
          <Button variant="ghost" size="sm" onClick={onSkip}>
            Skip
          </Button>
        )}
        <span className="flex-1" />
        {step > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
        )}
        {last ? (
          <Button size="sm" disabled={!complete} onClick={submit}>
            {submitLabel}
          </Button>
        ) : (
          <Button size="sm" variant={has(a) ? "default" : "secondary"} onClick={() => setStep((s) => s + 1)}>
            Next
          </Button>
        )}
      </div>
      {n > 1 && (
        <div className="sr-only" aria-live="polite">{`${answered} of ${n} answered`}</div>
      )}
    </div>
  )
}

const OTHER = "__other"

/** A radio group for one choice, a plain group for several. */
const ListBox = React.forwardRef<
  HTMLDivElement,
  { multiple: boolean; labelledBy: string; value: string; onChange: (v: string) => void; children: React.ReactNode }
>(function ListBox({ multiple, labelledBy, value, onChange, children }, ref) {
  return multiple ? (
    <div ref={ref} role="group" aria-labelledby={labelledBy} className="mt-3 flex flex-col gap-0.5">
      {children}
    </div>
  ) : (
    <RadioGroup ref={ref} value={value} onValueChange={onChange} aria-labelledby={labelledBy} className="mt-3 gap-0.5">
      {children}
    </RadioGroup>
  )
})

/** Nelumbo's own Radio or Checkbox, so the tile is a real form control. */
function Control({ multiple, value, checked, onToggle }: { multiple: boolean; value: string; checked: boolean; onToggle: () => void }) {
  return multiple ? (
    <Checkbox data-option="" color="brand" checked={checked} onCheckedChange={onToggle} />
  ) : (
    <RadioGroupItem data-option="" color="brand" value={value} />
  )
}

export { Questions, type QuestionsProps }
