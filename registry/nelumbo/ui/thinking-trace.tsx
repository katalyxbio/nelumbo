"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Icon, type IconName } from "@/registry/nelumbo/ui/icon"
import { LoadingIndicator } from "@/registry/nelumbo/ui/loading-indicator"
import { Progress } from "@/registry/nelumbo/ui/progress"

/**
 * Nelumbo Thinking Trace: what an AI agent did before it answered.
 *
 *   <ThinkingTrace
 *     status="thinking"
 *     steps={[
 *       { id: "1", kind: "thought", title: "Reading the request", text: "The retry only applies to idempotent calls…", status: "done" },
 *       { id: "2", kind: "tool", title: "Search the code", detail: 'grep -rn "retry" src/', status: "running" },
 *     ]}
 *   />
 *
 * One tile that is a single line when folded and a timeline when open:
 *
 * - While the agent works the label shimmers ("Thinking") with the step it
 *   is on beside it, a live seconds counter, and the open timeline follows
 *   the newest step. When `status` turns "done" the tile folds itself
 *   (`autoCollapse`) into "Thought for 12 s, 5 steps".
 * - Steps sit on a rail, each with its own mark: a thought (its text streams
 *   in with a caret while it is running), a tool call, a result, a plan; a
 *   running step pulses and a failed one turns red. Tool calls and results
 *   take a `detail` (the command, the arguments, the output) that opens
 *   under the step in a monospace tile.
 * - `indicator` picks how it moves while working: "shimmer", "shape", "dots"
 *   or "wave" (see the prop).
 * - `hidden` is for models whose reasoning is not shown: a single line that
 *   says so, with the time it took.
 * - Keyboard: the header is one button (Enter or Space), step details are
 *   buttons too. Motion stops with reduced motion; the state is still
 *   spoken through `aria-live`.
 */

export type TraceStep = {
  id: string
  kind?: "thought" | "tool" | "result" | "plan"
  title: string
  /** Free text of a thought, or a line under a tool call. */
  text?: string
  /** The command, arguments or output of a tool call, shown in a monospace tile. */
  detail?: React.ReactNode
  status?: "running" | "done" | "error"
  /** Seconds the step took. */
  duration?: number
}

type ThinkingTraceProps = Omit<React.ComponentProps<"div">, "children"> & {
  steps: TraceStep[]
  status?: "thinking" | "done"
  /** Seconds in total; while thinking it counts up from mount when left out. */
  duration?: number
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Fold when the work is done. Default true. */
  autoCollapse?: boolean
  /** The reasoning is not shown, only that it happened. */
  hidden?: boolean
  /**
   * How "Thinking" moves while the agent works.
   * - "shimmer": light sweeps across the label and the running step, and the badges pulse.
   * - "shape": Nelumbo's morphing LoadingIndicator in the header badge; the text stays still.
   * - "dots": three dots rise and fall in turn after the label; the text stays still.
   * - "wave": a thin wavy Progress line under the header; the text stays still.
   */
  indicator?: "shimmer" | "shape" | "dots" | "wave"
}

const MARKS: Record<NonNullable<TraceStep["kind"]>, IconName> = { thought: "lightbulb", tool: "build", result: "check", plan: "checklist" }

const fmtSeconds = (s: number) => (s < 10 && s % 1 !== 0 ? `${s.toFixed(1)} s` : s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`)

const STYLE = `
@keyframes nlb-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes nlb-caret{0%,45%{opacity:1}55%,100%{opacity:0}}
@keyframes nlb-pulse{0%,100%{box-shadow:0 0 0 0 color-mix(in oklab,var(--brand) 40%,transparent)}60%{box-shadow:0 0 0 7px transparent}}
.nlb-shimmer{background:linear-gradient(90deg,var(--muted-foreground) 30%,var(--foreground) 50%,var(--muted-foreground) 70%);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nlb-shimmer 2.2s linear infinite}
.nlb-caret{animation:nlb-caret 1s steps(1) infinite}
.nlb-pulse{animation:nlb-pulse 1.6s ease-out infinite}
@keyframes nlb-dot{0%,60%,100%{transform:translateY(0);opacity:.35}30%{transform:translateY(-4px);opacity:1}}
.nlb-dots{display:inline-flex;gap:3px;margin-left:2px;align-items:flex-end}
.nlb-dots i{display:block;width:4px;height:4px;border-radius:9999px;background:currentColor;animation:nlb-dot 1.2s ease-in-out infinite}
.nlb-dots i:nth-child(2){animation-delay:.15s}.nlb-dots i:nth-child(3){animation-delay:.3s}
@media (prefers-reduced-motion:reduce){.nlb-dots i{animation:none;opacity:.7}}
@media (prefers-reduced-motion:reduce){.nlb-shimmer{animation:none;background:none;color:var(--muted-foreground)}.nlb-caret,.nlb-pulse{animation:none}}
`

function ThinkingTrace({
  steps,
  status = "done",
  duration,
  open: openProp,
  defaultOpen,
  onOpenChange,
  autoCollapse = true,
  hidden = false,
  indicator = "shimmer",
  className,
  ...props
}: ThinkingTraceProps) {
  const thinking = status === "thinking"
  const [inner, setInner] = React.useState(defaultOpen ?? thinking)
  const open = openProp ?? inner
  const setOpen = (v: boolean) => {
    if (openProp === undefined) setInner(v)
    onOpenChange?.(v)
  }
  const wasThinking = React.useRef(thinking)
  React.useEffect(() => {
    if (wasThinking.current && !thinking && autoCollapse) setOpen(false)
    wasThinking.current = thinking
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thinking])

  const [elapsed, setElapsed] = React.useState(0)
  React.useEffect(() => {
    if (!thinking || duration !== undefined) return
    const t0 = Date.now()
    const id = setInterval(() => setElapsed((Date.now() - t0) / 1000), 500)
    return () => clearInterval(id)
  }, [thinking, duration])
  const seconds = duration ?? elapsed

  const [shown, setShown] = React.useState<Set<string>>(new Set())
  const body = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (thinking && open && body.current) body.current.scrollTop = body.current.scrollHeight
  }, [steps, thinking, open])

  const current = [...steps].reverse().find((s) => s.status === "running") ?? steps[steps.length - 1]
  const failed = steps.some((s) => s.status === "error")
  const label = thinking ? "Thinking" : "Thought"
  const id = React.useId()
  const shimmer = indicator === "shimmer"

  return (
    <div
      data-slot="thinking-trace"
      data-status={status}
      className={cn("w-full overflow-hidden rounded-[22px] bg-surface-container-high text-foreground dark:bg-surface-container-high", className)}
      {...props}
    >
      <style>{STYLE}</style>
      <button
        type="button"
        aria-expanded={hidden ? undefined : open}
        aria-controls={`${id}-body`}
        disabled={hidden}
        onClick={() => setOpen(!open)}
        className="state-layer flex min-h-14 w-full cursor-pointer items-center gap-3 px-5.5 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
      >
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full bg-brand/15 text-brand", thinking && shimmer && "nlb-pulse")}>
          {thinking && indicator === "shape" ? <LoadingIndicator size={28} color="brand" aria-label="Thinking" /> : <Icon name={hidden ? "lock" : "psychology"} fill size={18} />}
        </span>
        <span className="type-label-lg flex min-w-0 flex-1 items-baseline gap-2">
          <span className={cn("shrink-0", thinking && shimmer && "nlb-shimmer")}>
            {thinking ? (indicator === "dots" ? label : `${label}…`) : `${label} for ${fmtSeconds(seconds)}`}
            {thinking && indicator === "dots" && (
              <span aria-hidden className="nlb-dots">
                <i />
                <i />
                <i />
              </span>
            )}
          </span>
          {!hidden && (
            <span className="type-body-sm min-w-0 truncate text-muted-foreground">
              {thinking && current ? current.title : `${steps.length} ${steps.length === 1 ? "step" : "steps"}${failed ? ", one failed" : ""}`}
            </span>
          )}
          {hidden && <span className="type-body-sm min-w-0 truncate text-muted-foreground">{thinking ? "The reasoning is not shown" : "The reasoning is not shown for this model"}</span>}
        </span>
        {thinking && <span className="type-label-md shrink-0 text-muted-foreground tabular-nums">{fmtSeconds(Math.floor(seconds))}</span>}
        {!hidden && <Icon name="keyboard_arrow_down" size={22} className={cn("shrink-0 text-muted-foreground transition-transform duration-300 ease-(--ease-standard)", open && "rotate-180")} />}
      </button>

      {thinking && indicator === "wave" && !hidden && (
        <div className="px-5.5 pb-1">
          <Progress shape="wavy" color="brand" aria-label="Thinking" />
        </div>
      )}

      {!hidden && (
        <div id={`${id}-body`} className={cn("grid transition-[grid-template-rows] duration-300 ease-(--ease-standard) motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="min-h-0 overflow-hidden">
            <div ref={body} className="max-h-[28rem] overflow-y-auto px-5.5 pt-3 pb-5.5" aria-live={thinking ? "polite" : "off"} inert={!open || undefined}>
              <ol className="relative flex flex-col gap-6">
                <span aria-hidden className="absolute top-4 bottom-4 left-[13px] w-0.5 rounded-full bg-outline-variant" />
                {steps.map((s, i) => {
                  const running = s.status === "running"
                  const error = s.status === "error"
                  const kind = s.kind ?? "thought"
                  const last = i === steps.length - 1
                  const isOpen = shown.has(s.id)
                  return (
                    <li key={s.id} className="relative flex gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          "relative z-10 grid size-7 shrink-0 place-items-center rounded-full",
                          error ? "bg-destructive/15 text-destructive" : running ? cn(shimmer && "nlb-pulse", "bg-brand/20 text-brand") : "bg-surface-container-highest text-muted-foreground",
                        )}
                      >
                        <Icon name={error ? "error" : MARKS[kind]} fill={running || error} size={16} />
                      </span>
                      <div className="min-w-0 flex-1 pt-1">
                        <div className="flex items-baseline gap-2">
                          <span className={cn("type-label-lg min-w-0 flex-1", running && shimmer && "nlb-shimmer", error && "text-destructive")}>{s.title}</span>
                          {s.duration !== undefined && !running && <span className="type-label-sm shrink-0 text-muted-foreground tabular-nums">{fmtSeconds(s.duration)}</span>}
                        </div>
                        {s.text && (
                          <p className="type-body-sm mt-1.5 whitespace-pre-wrap text-muted-foreground">
                            {s.text}
                            {running && thinking && last && kind === "thought" && <span aria-hidden className="nlb-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.2em] rounded-full bg-foreground" />}
                          </p>
                        )}
                        {s.detail && (
                          <>
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() =>
                                setShown((p) => {
                                  const n = new Set(p)
                                  if (n.has(s.id)) n.delete(s.id)
                                  else n.add(s.id)
                                  return n
                                })
                              }
                              className="type-label-sm state-layer mt-2.5 inline-flex h-6 cursor-pointer items-center gap-1 rounded-full bg-surface-container-highest px-2.5 text-muted-foreground outline-none focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              {isOpen ? "Hide details" : "Show details"}
                              <Icon name="keyboard_arrow_down" size={16} className={cn("transition-transform duration-200", isOpen && "rotate-180")} />
                            </button>
                            {isOpen && (
                              <pre className="mt-2.5 max-h-48 overflow-auto rounded-2xl bg-surface-container px-3.5 py-2.5 font-mono text-[0.75rem] leading-relaxed text-foreground">{s.detail}</pre>
                            )}
                          </>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export { ThinkingTrace, type ThinkingTraceProps }
