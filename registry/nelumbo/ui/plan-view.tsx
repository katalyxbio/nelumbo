"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/nelumbo/ui/button"
import { Checkbox } from "@/registry/nelumbo/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger, CollapsibleChevron } from "@/registry/nelumbo/ui/collapsible"
import { Progress } from "@/registry/nelumbo/ui/progress"
import { Spinner } from "@/registry/nelumbo/ui/spinner"
import { Switch } from "@/registry/nelumbo/ui/switch"
import { Textarea } from "@/registry/nelumbo/ui/textarea"
import { Icon } from "@/registry/nelumbo/ui/icon"

/**
 * Nelumbo Plan View: the plan an AI agent proposes before it starts, and the
 * same list while it works through it.
 *
 *   <PlanView
 *     title="Re-run the RNA-seq pipeline"
 *     summary="Trim, align, count and report for the 12 samples."
 *     steps={[
 *       { id: "trim", title: "Trim the reads", description: "fastp with the default adapters", estimate: "8 min" },
 *       { id: "align", title: "Align to GRCh38", detail: "STAR --genomeDir …", estimate: "40 min" },
 *     ]}
 *     onApprove={({ skipped, pauseEach }) => start(skipped, pauseEach)}
 *   />
 *
 * One component for the whole life of a plan, set by `status`:
 *
 * - "proposed" (default): every step has a Checkbox, so the person can take
 *   steps out before approving; a skipped step is struck through. A Switch
 *   asks the agent to pause after each step. "Approve plan" and "Suggest
 *   changes" are Buttons; the second opens a Textarea whose text goes to
 *   `onRequestChanges`.
 * - "approved", "running", "done": the checkboxes become status marks
 *   (waiting, a spinner while it runs, a check, an error), a wavy Progress bar
 *   counts the steps finished (the wave runs while the plan runs and settles
 *   straight before it starts and once it is done), and the step that runs is tinted. Set each
 *   step's own `status` as the agent moves along.
 * - "rejected": folds to one line. The plan stays readable through `note`.
 * - A step can carry `description` (one line under the title), `estimate`
 *   (shown at the end) and `detail` (a command or longer text) and `steps`
 *   (sub-steps); the last two open under the step from a chevron button.
 * - `skipped` is controlled (or `defaultSkipped`), by step id. Sub-steps
 *   follow their step. Keys: Space toggles the focused checkbox, Enter on the
 *   chevron opens the step, Escape inside the change box closes it.
 */

export type PlanStatus = "pending" | "running" | "done" | "error"

export type PlanSubstep = { id: string; title: string; status?: PlanStatus }

export type PlanStep = {
  id: string
  title: string
  description?: string
  /** A command or longer explanation, opened from the chevron. */
  detail?: React.ReactNode
  /** How long it should take: "8 min". */
  estimate?: string
  status?: PlanStatus
  steps?: PlanSubstep[]
}

export type PlanApproval = { skipped: string[]; pauseEach: boolean }

type PlanViewProps = Omit<React.ComponentProps<"div">, "children" | "title" | "onChange"> & {
  title: string
  summary?: string
  steps: PlanStep[]
  agent?: string
  status?: "proposed" | "approved" | "running" | "done" | "rejected"
  skipped?: string[]
  defaultSkipped?: string[]
  onSkippedChange?: (skipped: string[]) => void
  /** Offer the "pause after each step" switch. Default true. */
  pauseSwitch?: boolean
  approveLabel?: string
  onApprove?: (approval: PlanApproval) => void
  onRequestChanges?: (note: string) => void
  onReject?: () => void
  /** What the person said when they declined or asked for changes. */
  note?: string
}

function Mark({ status, skipped }: { status: PlanStatus; skipped?: boolean }) {
  if (skipped) return <Icon name="remove" className="size-5 text-muted-foreground" aria-label="Skipped" />
  if (status === "running") return <Spinner className="size-5 text-brand" />
  if (status === "done") return <Icon name="check_circle" className="size-5 text-brand" aria-label="Done" />
  if (status === "error") return <Icon name="error" className="size-5 text-destructive" aria-label="Failed" />
  return <span className="size-4 rounded-full border-2 border-muted-foreground/60" role="img" aria-label="Waiting" />
}

function PlanView({
  title,
  summary,
  steps,
  agent = "Claude",
  status = "proposed",
  skipped,
  defaultSkipped = [],
  onSkippedChange,
  pauseSwitch = true,
  approveLabel = "Approve plan",
  onApprove,
  onRequestChanges,
  onReject,
  note,
  className,
  ...props
}: PlanViewProps) {
  const [innerSkipped, setInnerSkipped] = React.useState<string[]>(defaultSkipped)
  const out = skipped ?? innerSkipped
  const setOut = (next: string[]) => {
    if (skipped === undefined) setInnerSkipped(next)
    onSkippedChange?.(next)
  }
  const [pauseEach, setPauseEach] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const [text, setText] = React.useState("")
  const pauseId = React.useId()

  const review = status === "proposed"
  const kept = steps.filter((s) => !out.includes(s.id))
  const finished = kept.filter((s) => s.status === "done").length

  if (status === "rejected") {
    return (
      <div data-slot="plan-view" data-status="rejected" className={cn("flex w-full items-center gap-3 rounded-[28px] bg-surface-container p-4 dark:bg-surface-container-high", className)} {...props}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground/8 text-muted-foreground">
          <Icon name="block" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="type-label-lg">
            Plan declined<span className="font-normal text-muted-foreground">{`: ${title}`}</span>
          </p>
          {note && <p className="type-body-sm truncate text-muted-foreground">{note}</p>}
        </div>
      </div>
    )
  }

  return (
    <div data-slot="plan-view" data-status={status} className={cn("w-full overflow-hidden rounded-[28px] bg-surface-container p-5 dark:bg-surface-container-high", className)} {...props}>
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
          <Icon name="checklist" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="type-label-md text-muted-foreground">{review ? `${agent}'s plan` : status === "done" ? "Plan finished" : "Plan in progress"}</p>
          <h3 className="type-title-md text-balance">{title}</h3>
        </div>
        <span className="type-label-md shrink-0 text-muted-foreground tabular-nums" aria-live="polite">
          {review ? `${kept.length} of ${steps.length} steps` : `${finished} of ${kept.length} done`}
        </span>
      </div>
      {summary && <p className="type-body-md mt-3 text-muted-foreground">{summary}</p>}
      {!review && <Progress className="mt-4" shape="wavy" waving={status === "running"} value={kept.length ? (finished / kept.length) * 100 : 0} color="brand" aria-label="Steps finished" />}

      <ol className="mt-4 flex flex-col gap-0.5">
        {steps.map((s, i) => {
          const off = out.includes(s.id)
          const st = s.status ?? "pending"
          const more = s.detail !== undefined || (s.steps && s.steps.length > 0)
          const active = !review && !off && st === "running"
          return (
            <li key={s.id}>
              <Collapsible
                className={cn(
                  "rounded-[10px] transition-colors",
                  i === 0 && "rounded-t-[22px]",
                  i === steps.length - 1 && "rounded-b-[22px]",
                  active ? "bg-brand/18 dark:bg-brand/22" : "bg-surface-container-high dark:bg-surface-container-highest",
                )}
              >
                <div className="flex items-start gap-3 px-4 py-3">
                  {review ? (
                    <Checkbox
                      id={`${pauseId}-${s.id}`}
                      checked={!off}
                      onCheckedChange={(v) => setOut(v === true ? out.filter((x) => x !== s.id) : [...out, s.id])}
                      color="brand"
                      aria-label={`Include step ${i + 1}: ${s.title}`}
                      className="mt-0.5"
                    />
                  ) : (
                    <span className="mt-px grid size-5 shrink-0 place-items-center">
                      <Mark status={st} skipped={off} />
                    </span>
                  )}
                  <label htmlFor={review ? `${pauseId}-${s.id}` : undefined} className={cn("min-w-0 flex-1", review && "cursor-pointer")}>
                    <span className={cn("type-label-lg flex items-baseline gap-2", off && "text-muted-foreground line-through")}>
                      <span className="type-label-md text-muted-foreground tabular-nums">{i + 1}</span>
                      <span>{s.title}</span>
                    </span>
                    {s.description && <span className="type-body-sm mt-0.5 block text-muted-foreground">{s.description}</span>}
                  </label>
                  {s.estimate && <span className="type-label-md mt-0.5 shrink-0 text-muted-foreground tabular-nums">{s.estimate}</span>}
                  {more && (
                    <CollapsibleTrigger asChild>
                      <Button size="icon-xs" variant="ghost" aria-label={`Details of step ${i + 1}`} className="-my-1 -mr-2">
                        <CollapsibleChevron />
                      </Button>
                    </CollapsibleTrigger>
                  )}
                </div>
                {more && (
                  <CollapsibleContent>
                    <div className={cn("flex flex-col gap-2 pr-4 pb-3 pl-[3.25rem]", off && "opacity-60")}>
                      {s.detail !== undefined && (
                        <div className="type-body-sm rounded-2xl bg-surface-container px-3 py-2 font-mono break-words whitespace-pre-wrap dark:bg-surface-container-high">{s.detail}</div>
                      )}
                      {s.steps && s.steps.length > 0 && (
                        <ul className="flex flex-col gap-1.5">
                          {s.steps.map((c) => (
                            <li key={c.id} className="type-body-sm flex items-center gap-2.5">
                              {review ? (
                                <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                              ) : (
                                <span className="grid size-5 shrink-0 place-items-center">
                                  <Mark status={c.status ?? "pending"} skipped={off} />
                                </span>
                              )}
                              <span className={cn(off && "line-through")}>{c.title}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </CollapsibleContent>
                )}
              </Collapsible>
            </li>
          )
        })}
      </ol>

      {review && (
        <div className="mt-4 flex flex-col gap-3">
          {pauseSwitch && (
            <label htmlFor={pauseId} className="flex cursor-pointer items-center gap-3 px-1">
              <span className="min-w-0 flex-1">
                <span className="type-label-lg block">Pause after each step</span>
                <span className="type-body-sm block text-muted-foreground">{`${agent} waits for you before the next one`}</span>
              </span>
              <Switch id={pauseId} checked={pauseEach} onCheckedChange={setPauseEach} size="sm" color="brand" />
            </label>
          )}
          {asking && (
            <div
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation()
                  setAsking(false)
                }
              }}
            >
              <Textarea
                label={`What should ${agent} change?`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                autoFocus
              />
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            {onReject && (
              <Button variant="ghost" onClick={onReject}>
                Decline
              </Button>
            )}
            {asking ? (
              <>
                <Button variant="secondary" onClick={() => setAsking(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={!text.trim()}
                  onClick={() => {
                    onRequestChanges?.(text.trim())
                    setAsking(false)
                    setText("")
                  }}
                >
                  Send
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setAsking(true)}>
                  Suggest changes
                </Button>
                <Button disabled={kept.length === 0} onClick={() => onApprove?.({ skipped: out, pauseEach })}>
                  {approveLabel}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export { PlanView }
