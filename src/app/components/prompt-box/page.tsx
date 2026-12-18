"use client"

import * as React from "react"
import { PromptBox, type PromptSubmit } from "@/registry/nelumbo/ui/prompt-box"
import { FilterChip } from "@/registry/nelumbo/ui/chip"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const MODELS = [
  { id: "fast", label: "Fast", description: "Quick answers" },
  { id: "balanced", label: "Balanced", description: "Good for most questions" },
  { id: "deep", label: "Deep", description: "Thinks longer, for hard problems" },
]

export default function PromptBoxPage() {
  const [status, setStatus] = React.useState<"ready" | "submitted" | "streaming">("ready")
  const [sent, setSent] = React.useState<string>("")
  const [search, setSearch] = React.useState(false)
  const timers = React.useRef<number[]>([])
  const stop = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setStatus("ready")
  }
  const send = (s: PromptSubmit) => {
    setSent(`${s.text || "(no text)"}${s.files.length ? ` + ${s.files.length} file${s.files.length > 1 ? "s" : ""}` : ""} · ${s.model}${search ? " · search" : ""}`)
    setStatus("submitted")
    timers.current = [window.setTimeout(() => setStatus("streaming"), 900), window.setTimeout(() => setStatus("ready"), 4500)]
  }
  React.useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const [text, setText] = React.useState("")
  return (
    <>
      <PageHeader eyebrow="Component 196" title="Prompt Box">
        Where the person writes to an AI agent: a field that grows with the text, files added by the paperclip, by dropping or by pasting, a model menu, and a send button that
        turns into Stop while the agent answers.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/prompt-box`}</Code>
      </Section>

      <Section
        title="Send and stop"
        description="Enter sends, Shift+Enter starts a new line. After a send the button shows a spinner, then Stop while the answer streams; the field stays editable so the next prompt can be written meanwhile. The model menu and the Search chip are the toolbar's slots."
      >
        <Preview className="block">
          <div className="grid max-w-2xl gap-3">
            <PromptBox
              status={status}
              onSubmit={send}
              onStop={stop}
              models={MODELS}
              tools={<FilterChip icon="travel_explore" selected={search} onSelectedChange={setSearch}>Search</FilterChip>}
              suggestions={["Summarise this paper", "Write a Nextflow process for fastp", "Explain this error"]}
              maxFileSize={5_000_000}
            />
            <p className="type-body-sm truncate font-mono text-muted-foreground">{sent ? `onSubmit ${sent}` : "Nothing sent yet"}</p>
          </div>
        </Preview>
      </Section>

      <Section title="Limits and a long prompt" description='maxLength shows a count near the limit and turns red at it. submitOn="mod-enter" makes Enter a new line and Ctrl or Cmd + Enter send, for long prompts. The field grows to maxRows, then scrolls.'>
        <Preview className="block">
          <div className="max-w-2xl">
            <PromptBox value={text} onValueChange={setText} maxLength={200} submitOn="mod-enter" minRows={3} maxRows={6} placeholder="Describe the analysis (Ctrl+Enter to send)" attachments={false} />
          </div>
        </Preview>
      </Section>

      <Section title="States" description="Disabled, and an error from the last send under the tile.">
        <Preview className="block">
          <div className="grid max-w-2xl gap-4">
            <PromptBox disabled placeholder="Sign in to ask" />
            <PromptBox status="error" error="The request timed out. Your prompt is still here, press Send to try again." defaultValue="Compare the two aligners on the Nanopore run" />
          </div>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PromptBox onSubmit={({ text, files, model }) => send(text, files, model)} models={models} status={status} onStop={stop} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          Keep <code>status</code> in your own state: &quot;submitted&quot; until the first token, &quot;streaming&quot; while it arrives, then &quot;ready&quot;. Files are real{" "}
          <code>File</code> objects, so they can be uploaded or read as they are.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["value / defaultValue", "string", "", "The text, controlled or initial."],
            ["onValueChange", "(value) => void", "", "Called on every change."],
            ["onSubmit", "({ text, files, model }) => void", "", "Enter or the Send button. Not called when there is nothing to send."],
            ["status", "\"ready\" | \"submitted\" | \"streaming\" | \"error\"", '"ready"', "Submitted shows a spinner, streaming turns Send into Stop, error shows `error` under the tile."],
            ["onStop", "() => void", "", "Called by Stop."],
            ["models / model / onModelChange", "PromptModel[] / string / (id) => void", "", "Adds the model menu: id, label and description."],
            ["tools", "ReactNode", "", "Anything else in the toolbar, such as FilterChips."],
            ["attachments", "boolean", "true", "Show the paperclip and accept drops and pastes."],
            ["accept / maxFiles / maxFileSize", "string / number / number", "", "Limits; a refused file goes to onReject with the reason (type, size, count)."],
            ["files / defaultFiles / onFilesChange", "File[]", "", "Controlled or initial files."],
            ["suggestions / onSuggestion", "string[] / (text) => void", "", "Starter prompts shown while the field is empty; by default pressing one fills the field."],
            ["submitOn", "\"enter\" | \"mod-enter\"", '"enter"', "Which key sends."],
            ["minRows / maxRows", "number", "1 / 8", "How far the field grows."],
            ["maxLength", "number", "", "Limit, with a count near it."],
            ["placeholder / disabled / clearOnSubmit", "", '"Ask anything" / false / true', ""],
          ]}
        />
      </Section>
    </>
  )
}
