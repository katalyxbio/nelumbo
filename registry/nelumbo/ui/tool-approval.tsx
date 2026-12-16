"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/nelumbo/ui/button"
import { RadioGroup, RadioGroupItem } from "@/registry/nelumbo/ui/radio-group"
import { Textarea } from "@/registry/nelumbo/ui/textarea"
import { Icon, type IconName } from "@/registry/nelumbo/ui/icon"

/**
 * Nelumbo Tool Approval: the card an AI agent shows before it does something
 * that needs a person's go-ahead (run a command, change a file, call a
 * service).
 *
 *   <ToolApproval
 *     agent="Claude"
 *     request={{
 *       tool: "bash",
 *       title: "Run a command",
 *       risk: "medium",
 *       command: "nextflow run main.nf -profile docker",
 *       fields: [{ label: "Folder", value: "~/studies/rnaseq" }],
 *     }}
 *     onDecide={(d) => send(d)}
 *   />
 *
 * - The card says what will happen before it asks: a tool mark, the title, a
 *   risk tag (Low, Medium, High, always in words as well as colour), the
 *   exact command or arguments in a monospace tile and a few labelled
 *   details. `warning` adds a line that explains the risk.
 * - How long the answer lasts is a Radio Group: this once, for the rest of
 *   the session, or always for this kind of call (`scopes` picks which are
 *   offered and `scopeLabels` words them). With one scope the group is not
 *   shown.
 * - `editable` adds an Edit button: the command opens in a Textarea and what
 *   comes back in `onDecide` is the edited text, so the agent runs what the
 *   person approved, not what it proposed.
 * - Allow and Deny are Buttons. Escape denies while focus is inside the
 *   card. A high-risk request does not preselect "always".
 * - Once answered the card folds into one line ("Allowed once", "Denied")
 *   with the command beside it. Pass `decision` to control it, or let the
 *   card keep its own. `status` shows "Waiting for you" under the card.
 */

export type ToolScope = "once" | "session" | "always"

export type ToolRequest = {
  /** The tool's name, as the agent knows it. Shown in the footer line. */
  tool: string
  /** What will happen, in a few words: "Run a command". */
  title: string
  description?: string
  icon?: IconName
  risk?: "low" | "medium" | "high"
  /** The exact command or call, in a monospace tile. */
  command?: string
  /** Labelled details: folder, file, host. */
  fields?: { label: string; value: React.ReactNode }[]
  /** A line that says why this one needs care. */
  warning?: string
}

export type ToolDecision = {
  allow: boolean
  scope: ToolScope
  /** The command as approved, when it was edited. */
  command?: string
}

type ToolApprovalProps = Omit<React.ComponentProps<"div">, "children" | "onChange"> & {
  request: ToolRequest
  agent?: string
  /** Which lengths of approval to offer, in order. Default once, session, always. */
  scopes?: ToolScope[]
  scopeLabels?: Partial<Record<ToolScope, { label: string; description?: string }>>
  /** Let the person edit the command before allowing it. */
  editable?: boolean
  decision?: ToolDecision | null
  defaultDecision?: ToolDecision | null
  onDecide?: (decision: ToolDecision) => void
  allowLabel?: string
  denyLabel?: string
  /** Shown under the card while no answer has been given. */
  status?: "waiting" | "running"
}

const RISK = {
  low: { label: "Low risk", icon: "shield" as const, tone: "bg-foreground/8 text-muted-foreground" },
  medium: { label: "Medium risk", icon: "warning" as const, tone: "bg-brand/15 text-foreground" },
  high: { label: "High risk", icon: "error" as const, tone: "bg-destructive/15 text-destructive" },
}

const DEFAULT_SCOPES: Record<ToolScope, { label: string; description?: string }> = {
  once: { label: "Just this once" },
  session: { label: "For the rest of this session", description: "Same kind of call, no more questions until you close it" },
  always: { label: "Always", description: "Same kind of call, in every session" },
}

function ToolApproval({
  request,
  agent = "Claude",
  scopes = ["once", "session", "always"],
  scopeLabels,
  editable = false,
  decision,
  defaultDecision = null,
  onDecide,
  allowLabel = "Allow",
  denyLabel = "Deny",
  status = "waiting",
  className,
  ...props
}: ToolApprovalProps) {
  const id = React.useId()
  const [inner, setInner] = React.useState<ToolDecision | null>(defaultDecision)
  const done = decision !== undefined ? decision : inner
  const [scope, setScope] = React.useState<ToolScope>(scopes[0] ?? "once")
  const [editing, setEditing] = React.useState(false)
  const [text, setText] = React.useState(request.command ?? "")
  React.useEffect(() => setText(request.command ?? ""), [request.command])

  const risk = RISK[request.risk ?? "low"]
  const icon = request.icon ?? "terminal"
  const words = { ...DEFAULT_SCOPES, ...scopeLabels }

  const decide = (allow: boolean) => {
    const d: ToolDecision = { allow, scope: allow ? scope : "once", ...(allow && editing && text !== request.command ? { command: text } : {}) }
    if (decision === undefined) setInner(d)
    onDecide?.(d)
  }

  if (done) {
    const edited = done.allow && done.command !== undefined
    const verb = !done.allow ? "Denied" : done.scope === "once" ? "Allowed once" : done.scope === "session" ? "Allowed for this session" : "Always allowed"
    return (
      <div
        data-slot="tool-approval"
        data-status={done.allow ? "allowed" : "denied"}
        className={cn("flex w-full items-center gap-3 rounded-[28px] bg-surface-container p-4 dark:bg-surface-container-high", className)}
        {...props}
      >
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", done.allow ? "bg-brand/15 text-brand" : "bg-destructive/15 text-destructive")}>
          <Icon name={done.allow ? "check" : "block"} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="type-label-lg">
            {verb}
            <span className="font-normal text-muted-foreground">{`: ${request.title}${edited ? " (edited)" : ""}`}</span>
          </p>
          {(done.command ?? request.command) && <p className="type-body-sm truncate font-mono text-muted-foreground">{done.command ?? request.command}</p>}
        </div>
      </div>
    )
  }

  return (
    <div
      data-slot="tool-approval"
      data-status="pending"
      className={cn("w-full rounded-[28px] bg-surface-container p-5 dark:bg-surface-container-high", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault()
          decide(false)
        }
      }}
      {...props}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
          <Icon name={icon} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="type-label-md text-muted-foreground">{`${agent} wants to`}</p>
          <h3 className="type-title-md text-balance">{request.title}</h3>
        </div>
        <span className={cn("type-label-md inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-3 pl-2", risk.tone)}>
          <Icon name={risk.icon} className="size-4" />
          {risk.label}
        </span>
      </div>

      {request.description && <p className="type-body-md mt-3 text-muted-foreground">{request.description}</p>}

      {request.command !== undefined && (
        <div className="mt-4 rounded-[22px] bg-surface-container-high p-4 dark:bg-surface-container-highest">
          {editing ? (
            <Textarea aria-label="Command" value={text} onChange={(e) => setText(e.target.value)} rows={2} className="font-mono" />
          ) : (
            <pre className="type-body-sm max-h-40 overflow-auto font-mono break-words whitespace-pre-wrap">{request.command}</pre>
          )}
          {editable && (
            <div className="mt-2 flex justify-end">
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  if (editing) setText(request.command ?? "")
                  setEditing((v) => !v)
                }}
              >
                <Icon name={editing ? "undo" : "edit"} />
                {editing ? "Use the original" : "Edit"}
              </Button>
            </div>
          )}
        </div>
      )}

      {request.fields && request.fields.length > 0 && (
        <dl className="type-body-sm mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-1">
          {request.fields.map((f) => (
            <React.Fragment key={f.label}>
              <dt className="text-muted-foreground">{f.label}</dt>
              <dd className="min-w-0 truncate font-mono">{f.value}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}

      {request.warning && (
        <p className="type-body-sm mt-3 flex items-start gap-2 rounded-2xl bg-destructive/10 px-3 py-2 text-foreground">
          <Icon name="warning" className="mt-0.5 size-4 shrink-0 text-destructive" />
          {request.warning}
        </p>
      )}

      {scopes.length > 1 && (
        <RadioGroup value={scope} onValueChange={(v) => setScope(v as ToolScope)} aria-label="How long this answer lasts" className="mt-4 gap-0.5">
          {scopes.map((s) => (
            <label
              key={s}
              htmlFor={`${id}-${s}`}
              className={cn(
                "state-layer relative flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors",
                "rounded-[10px] first:rounded-t-[22px] last:rounded-b-[22px] has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring",
                scope === s ? "bg-brand/18 dark:bg-brand/22" : "bg-surface-container-high dark:bg-surface-container-highest",
              )}
            >
              <RadioGroupItem id={`${id}-${s}`} value={s} color="brand" />
              <span className="min-w-0 flex-1">
                <span className="type-label-lg block">{words[s].label}</span>
                {words[s].description && <span className="type-body-sm block text-muted-foreground">{words[s].description}</span>}
              </span>
            </label>
          ))}
        </RadioGroup>
      )}

      <div className="mt-4 flex items-center gap-2">
        <p className="type-label-md min-w-0 flex-1 truncate font-mono text-muted-foreground">{request.tool}</p>
        <Button variant="secondary" onClick={() => decide(false)}>
          {denyLabel}
        </Button>
        <Button onClick={() => decide(true)}>{allowLabel}</Button>
      </div>
      <p className="type-label-md mt-3 px-1 text-muted-foreground" aria-live="polite">
        {status === "running" ? "Running other steps while you decide" : "Waiting for you"}
      </p>
    </div>
  )
}

export { ToolApproval }
