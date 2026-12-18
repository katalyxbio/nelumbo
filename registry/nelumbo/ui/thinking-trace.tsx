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
 * - `compact` makes the tile smaller: a 40px header, a 16px radius (and 16px
 *   padding), 20px marks, a tighter timeline and a thought cut to one line.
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
  /** A smaller tile: a 36px header, a 16px radius, smaller marks and a tighter timeline. A thought shows only its first line. */
  compact?: boolean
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
  compact = false,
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
      data-compact={compact || undefined}
      style={{ "--tt-r": compact ? "16px" : "22px", ...props.style } as React.CSSProperties}
      className={cn("w-full overflow-hidden rounded-[var(--tt-r)] bg-surface-container-high text-foreground dark:bg-surface-container-high", className)}
      {...props}
    >
      <style>{STYLE}</style>
      <button
        type="button"
        aria-expanded={hidden ? undefined : open}
        aria-controls={`${id}-body`}
        disabled={hidden}
        onClick={() => setOpen(!open)}
        className={cn("state-layer flex w-full cursor-pointer items-center text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default", compact ? "min-h-10 gap-2.5 px-4 py-1.5" : "min-h-14 gap-3 px-5.5 py-2.5")}
      >
        <span className={cn("grid shrink-0 place-items-center rounded-full bg-brand/15 text-brand", compact ? "size-6" : "size-7", thinking && shimmer && "nlb-pulse")}>
          {thinking && indicator === "shape" ? <LoadingIndicator size={compact ? 24 : 28} color="brand" aria-label="Thinking" /> : <Icon name={hidden ? "lock" : "psychology"} fill size={compact ? 15 : 18} />}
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
        {!hidden && <Icon name="keyboard_arrow_down" size={compact ? 18 : 22} className={cn("shrink-0 text-muted-foreground transition-transform duration-300 ease-(--ease-standard)", open && "rotate-180")} />}
      </button>

      {thinking && indicator === "wave" && !hidden && (
        <div className={compact ? "px-4" : "px-5.5 pb-1"}>
          <Progress shape="wavy" color="brand" aria-label="Thinking" />
        </div>
      )}

      {!hidden && (
        <div id={`${id}-body`} className={cn("grid transition-[grid-template-rows] duration-300 ease-(--ease-standard) motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="min-h-0 overflow-hidden">
            <div ref={body} className={cn("max-h-[28rem] overflow-y-auto", compact ? "px-4 pt-1.5 pb-4" : "px-5.5 pt-3 pb-5.5")} aria-live={thinking ? "polite" : "off"} inert={!open || undefined}>
              <ol className={cn("relative flex flex-col", compact ? "gap-2.5" : "gap-6")}>
                <span aria-hidden className={cn("absolute w-0.5 rounded-full bg-outline-variant", compact ? "top-2.5 bottom-2.5 left-[9px]" : "top-4 bottom-4 left-[13px]")} />
                {steps.map((s, i) => {
                  const running = s.status === "running"
                  const error = s.status === "error"
                  const kind = s.kind ?? "thought"
                  const last = i === steps.length - 1
                  const isOpen = shown.has(s.id)
                  return (
                    <li key={s.id} className={cn("relative flex", compact ? "gap-2.5" : "gap-3")}>
                      <span
                        aria-hidden
                        className={cn(
                          "relative z-10 grid shrink-0 place-items-center rounded-full", compact ? "size-5" : "size-7",
                          error ? "bg-destructive/15 text-destructive" : running ? cn(shimmer && "nlb-pulse", "bg-brand/20 text-brand") : "bg-surface-container-highest text-muted-foreground",
                        )}
                      >
                        <Icon name={error ? "error" : MARKS[kind]} fill={running || error} size={compact ? 12 : 16} />
                      </span>
                      <div className={cn("min-w-0 flex-1", !compact && "pt-1")}>
                        <div className="flex items-baseline gap-2">
                          <span className={cn(compact ? "type-label-md" : "type-label-lg", "min-w-0 flex-1", running && shimmer && "nlb-shimmer", error && "text-destructive")}>{s.title}</span>
                          {s.duration !== undefined && !running && <span className="type-label-sm shrink-0 text-muted-foreground tabular-nums">{fmtSeconds(s.duration)}</span>}
                        </div>
                        {s.text && (
                          <p className={cn("type-body-sm text-muted-foreground", compact ? "mt-0.5 line-clamp-1" : "mt-1.5 whitespace-pre-wrap")}>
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
                              <pre className="mt-2.5 max-h-48 overflow-auto rounded-xl bg-surface-container px-3 py-2 font-mono text-[0.75rem] leading-relaxed text-foreground">{s.detail}</pre>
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
