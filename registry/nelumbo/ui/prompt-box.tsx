"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { IconButton } from "@/registry/nelumbo/ui/icon-button"
import { Button } from "@/registry/nelumbo/ui/button"
import { InputChip, Chip } from "@/registry/nelumbo/ui/chip"
import { Icon } from "@/registry/nelumbo/ui/icon"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/registry/nelumbo/ui/dropdown-menu"

/**
 * Nelumbo Prompt Box: where the person writes to an AI agent.
 *
 *   <PromptBox
 *     value={text}
 *     onValueChange={setText}
 *     onSubmit={({ text, files, model }) => send(text, files, model)}
 *     models={[{ id: "fast", label: "Fast", description: "Quick answers" }, { id: "deep", label: "Deep", description: "Thinks longer" }]}
 *     model={model}
 *     onModelChange={setModel}
 *     status={streaming ? "streaming" : "ready"}
 *     onStop={stop}
 *   />
 *
 * One tile (16px radius, 16px padding) with the text on top and a toolbar under it:
 *
 * - The field grows with what is written, from `minRows` to `maxRows`, then
 *   scrolls. Enter sends, Shift+Enter starts a new line (`submitOn="mod-enter"`
 *   flips that for long prompts: Ctrl or Cmd + Enter sends). Enter while an
 *   input method is composing text never sends.
 * - Files are added from the paperclip, by dropping them on the tile or by
 *   pasting. Each is an InputChip with a remove button (an image shows its own
 *   thumbnail). `accept`, `maxFiles` and `maxFileSize` limit them; a file that
 *   is refused is reported through `onReject` with the reason.
 * - `models` adds a menu (Radix radio group) beside the paperclip that picks
 *   the model; `tools` is a slot for anything else in the toolbar, such as
 *   FilterChips for Search or Think.
 * - The send button is a filled IconButton, disabled while there is nothing
 *   to send. While `status` is "streaming" it becomes Stop (`onStop`), and
 *   the field stays editable so the next prompt can be written meanwhile.
 *   "submitted" shows a spinner; "error" shows `error` under the tile.
 * - `suggestions` shows starter prompts as Chips above the tile while the
 *   field is empty; pressing one calls `onSuggestion` (or fills the field).
 * - Controlled (`value`) or not (`defaultValue`); files likewise (`files`,
 *   `defaultFiles`, `onFilesChange`). `maxLength` shows a count that turns red
 *   at the limit. Everything is a real button or field, so Tab reaches every
 *   control in reading order.
 */

export type PromptModel = { id: string; label: string; description?: string }
export type PromptSubmit = { text: string; files: File[]; model?: string }

type PromptBoxProps = Omit<React.ComponentProps<"div">, "onSubmit" | "defaultValue" | "children"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  onSubmit?: (submit: PromptSubmit) => void
  placeholder?: string
  minRows?: number
  maxRows?: number
  maxLength?: number
  submitOn?: "enter" | "mod-enter"
  disabled?: boolean
  status?: "ready" | "submitted" | "streaming" | "error"
  error?: string
  onStop?: () => void
  models?: PromptModel[]
  model?: string
  onModelChange?: (id: string) => void
  /** Extra controls for the toolbar, after the model menu. */
  tools?: React.ReactNode
  /** Allow files. Default true; false hides the paperclip and refuses drops. */
  attachments?: boolean
  accept?: string
  maxFiles?: number
  /** Bytes. */
  maxFileSize?: number
  files?: File[]
  defaultFiles?: File[]
  onFilesChange?: (files: File[]) => void
  onReject?: (file: File, reason: "type" | "size" | "count") => void
  suggestions?: string[]
  onSuggestion?: (text: string) => void
  /** Clear the field and the files after a send. Default true. */
  clearOnSubmit?: boolean
}

function matches(file: File, accept?: string) {
  if (!accept) return true
  return accept.split(",").some((a) => {
    const t = a.trim().toLowerCase()
    if (!t) return false
    if (t.startsWith(".")) return file.name.toLowerCase().endsWith(t)
    if (t.endsWith("/*")) return file.type.toLowerCase().startsWith(t.slice(0, -1))
    return file.type.toLowerCase() === t
  })
}

function PromptBox({
  value,
  defaultValue = "",
  onValueChange,
  onSubmit,
  placeholder = "Ask anything",
  minRows = 1,
  maxRows = 8,
  maxLength,
  submitOn = "enter",
  disabled = false,
  status = "ready",
  error,
  onStop,
  models,
  model,
  onModelChange,
  tools,
  attachments = true,
  accept,
  maxFiles,
  maxFileSize,
  files: filesProp,
  defaultFiles = [],
  onFilesChange,
  onReject,
  suggestions,
  onSuggestion,
  clearOnSubmit = true,
  className,
  ...props
}: PromptBoxProps) {
  const [innerText, setInnerText] = React.useState(defaultValue)
  const text = value ?? innerText
  const setText = (v: string) => {
    if (value === undefined) setInnerText(v)
    onValueChange?.(v)
  }
  const [innerFiles, setInnerFiles] = React.useState<File[]>(defaultFiles)
  const files = filesProp ?? innerFiles
  const setFiles = (f: File[]) => {
    if (filesProp === undefined) setInnerFiles(f)
    onFilesChange?.(f)
  }
  const [innerModel, setInnerModel] = React.useState(models?.[0]?.id)
  const modelId = model ?? innerModel
  const current = models?.find((m) => m.id === modelId) ?? models?.[0]

  const field = React.useRef<HTMLTextAreaElement>(null)
  const picker = React.useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = React.useState(false)
  const composing = React.useRef(false)
  const id = React.useId()

  // grow with the content
  React.useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const cs = getComputedStyle(el)
    const line = parseFloat(cs.lineHeight) || 24
    el.style.height = "auto"
    const min = line * minRows
    const max = line * maxRows
    el.style.height = `${Math.min(max, Math.max(min, el.scrollHeight))}px`
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden"
  }, [text, minRows, maxRows])

  const add = (list: File[]) => {
    if (!attachments || disabled) return
    const next = [...files]
    for (const f of list) {
      if (!matches(f, accept)) onReject?.(f, "type")
      else if (maxFileSize !== undefined && f.size > maxFileSize) onReject?.(f, "size")
      else if (maxFiles !== undefined && next.length >= maxFiles) onReject?.(f, "count")
      else next.push(f)
    }
    if (next.length !== files.length) setFiles(next)
  }

  const busy = status === "submitted"
  const streaming = status === "streaming"
  const canSend = !disabled && !busy && (text.trim().length > 0 || files.length > 0)

  const send = () => {
    if (!canSend) return
    onSubmit?.({ text: text.trim(), files, model: modelId })
    if (clearOnSubmit) {
      setText("")
      setFiles([])
    }
  }

  const over = maxLength !== undefined && text.length >= maxLength

  return (
    <div data-slot="prompt-box" data-status={status} className={cn("w-full", className)} {...props}>
      {suggestions && suggestions.length > 0 && text.length === 0 && files.length === 0 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Suggestions">
          {suggestions.map((s) => (
            <Chip
              key={s}
              variant="suggestion"
              onClick={() => {
                if (onSuggestion) onSuggestion(s)
                else {
                  setText(s)
                  field.current?.focus()
                }
              }}
            >
              {s}
            </Chip>
          ))}
        </div>
      )}

      <div
        onDragOver={(e) => {
          if (!attachments || disabled || !e.dataTransfer.types.includes("Files")) return
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
        }}
        onDrop={(e) => {
          setDragging(false)
          if (!attachments || disabled || e.dataTransfer.files.length === 0) return
          e.preventDefault()
          add(Array.from(e.dataTransfer.files))
        }}
        className={cn(
          "relative rounded-2xl bg-surface-container-high p-4 transition-shadow dark:bg-surface-container-highest",
          "focus-within:shadow-[inset_0_0_0_2px_var(--ring)]",
          dragging && "shadow-[inset_0_0_0_2px_var(--brand)]",
          disabled && "opacity-60",
        )}
      >
        {dragging && (
          <div aria-hidden className="type-label-lg pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-brand/15 text-brand">
            Drop to attach
          </div>
        )}

        {files.length > 0 && (
          <div className="flex flex-wrap gap-2 px-2 pt-2 pb-1" role="list" aria-label="Attachments">
            {files.map((f, i) => (
              <div role="listitem" key={`${f.name}-${f.size}-${i}`}>
                <InputChip icon={f.type.startsWith("image/") ? "image" : "draft"} onRemove={() => setFiles(files.filter((_, j) => j !== i))} disabled={disabled}>
                  {f.name}
                </InputChip>
              </div>
            ))}
          </div>
        )}

        <label htmlFor={id} className="sr-only">
          Message
        </label>
        <textarea
          ref={field}
          id={id}
          value={text}
          rows={minRows}
          maxLength={maxLength}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => (composing.current = false)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || composing.current || e.nativeEvent.isComposing) return
            const mod = e.metaKey || e.ctrlKey
            // enter: Shift+Enter is a new line; mod-enter: only Ctrl or Cmd sends
            if (submitOn === "enter" ? e.shiftKey : !mod) return
            e.preventDefault()
            send()
          }}
          onPaste={(e) => {
            const pasted = Array.from(e.clipboardData.files)
            if (pasted.length && attachments) {
              e.preventDefault()
              add(pasted)
            }
          }}
          className="type-body-lg block w-full resize-none bg-transparent px-2 py-2 leading-6 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />

        <div className="mt-1 flex items-center gap-1.5">
          {attachments && (
            <>
              <input
                ref={picker}
                type="file"
                multiple
                hidden
                accept={accept}
                tabIndex={-1}
                onChange={(e) => {
                  add(Array.from(e.target.files ?? []))
                  e.target.value = ""
                }}
              />
              <IconButton icon="attach_file" label="Attach files" variant="standard" size="sm" disabled={disabled} onClick={() => picker.current?.click()} />
            </>
          )}
          {models && models.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" disabled={disabled} className="text-muted-foreground" aria-label={`Model: ${current?.label}`}>
                  {current?.label}
                  <Icon name="keyboard_arrow_down" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top">
                <DropdownMenuRadioGroup
                  value={modelId}
                  onValueChange={(v) => {
                    if (model === undefined) setInnerModel(v)
                    onModelChange?.(v)
                  }}
                >
                  {models.map((m) => (
                    <DropdownMenuRadioItem key={m.id} value={m.id} className={m.description ? "h-auto min-h-10 py-2.5" : undefined}>
                      <span className="flex flex-col">
                        <span>{m.label}</span>
                        {m.description && <span className="type-body-sm text-muted-foreground">{m.description}</span>}
                      </span>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {tools}
          <span className="flex-1" />
          {maxLength !== undefined && text.length > maxLength * 0.8 && (
            <span className={cn("type-label-md tabular-nums", over ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
              {text.length} / {maxLength}
            </span>
          )}
          {streaming ? (
            <IconButton icon="stop" label="Stop" variant="filled" onClick={onStop} />
          ) : (
            <IconButton icon="arrow_upward" label="Send" variant="filled" loading={busy} disabled={!canSend} onClick={send} />
          )}
        </div>
      </div>

      {status === "error" && error && (
        <p className="type-body-sm mt-2 flex items-center gap-1.5 px-2 text-destructive" role="alert">
          <Icon name="error" className="size-4" />
          {error}
        </p>
      )}
    </div>
  )
}

export { PromptBox, type PromptBoxProps }
