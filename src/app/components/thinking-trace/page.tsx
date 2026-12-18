"use client"

import * as React from "react"
import { ThinkingTrace, type TraceStep } from "@/registry/nelumbo/ui/thinking-trace"
import { Button } from "@/registry/nelumbo/ui/button"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const DONE: TraceStep[] = [
  {
    id: "1",
    kind: "thought",
    title: "Reading the request",
    text: "The export fails for runs with more than 200 samples. The error comes from the samplesheet writer, so the sheet is the place to start.",
    status: "done",
    duration: 1.2,
  },
  {
    id: "2",
    kind: "tool",
    title: "Search the code for the writer",
    detail: 'grep -rn "writeSamplesheet" src/\nsrc/lib/nextflow/samplesheet.ts:88: export function writeSamplesheet(rows, schema) {\nsrc/components/pipeline/run-button.tsx:41: writeSamplesheet(rows, schema)',
    status: "done",
    duration: 0.8,
  },
  {
    id: "3",
    kind: "thought",
    title: "Found the limit",
    text: "The writer joins rows into one string with a fixed 64 KB buffer. A sheet of 200 samples with long paths goes past it.",
    status: "done",
    duration: 2.4,
  },
  {
    id: "4",
    kind: "tool",
    title: "Run the samplesheet tests",
    detail: "pnpm vitest run samplesheet\n  ✓ writes one row per sample (3 ms)\n  ✗ writes 300 samples (12 ms)\n    expected 300 rows, got 214",
    status: "error",
    duration: 4.1,
  },
  {
    id: "5",
    kind: "plan",
    title: "Write rows in chunks",
    text: "Stream the rows into an array and join once at the end, then add a test with 1,000 samples.",
    status: "done",
    duration: 1.6,
  },
]

type Script = { step: TraceStep; text?: string; at: number }
const SCRIPT: Script[] = [
  { at: 0, text: "Two questions: where the plot gets its data, and why the hover reads zero. I will start with the data.", step: { id: "a", kind: "thought", title: "Reading the request" } },
  { at: 30, step: { id: "b", kind: "tool", title: "Open the component", detail: "sed -n 1,60p registry/nelumbo/ui/pk-plot.tsx" } },
  { at: 52, text: "The focus index is set from the pointer, but the readout is only shown once a subject is selected. That is why it stays at zero.", step: { id: "c", kind: "thought", title: "Found the cause" } },
  { at: 92, step: { id: "d", kind: "tool", title: "Run the type check", detail: "npx tsc --noEmit -p .\n(no output)" } },
  { at: 106, text: "Show the readout for the hovered subject, and fall back to the median half-life when nothing is under the pointer.", step: { id: "e", kind: "plan", title: "Show the hovered subject" } },
]
const TICK = 80
const END = 130

function useLive(run: number) {
  const [tick, setTick] = React.useState(0)
  React.useEffect(() => {
    setTick(0)
    const id = setInterval(() => setTick((t) => (t >= END ? t : t + 1)), TICK)
    return () => clearInterval(id)
  }, [run])
  const steps: TraceStep[] = SCRIPT.filter((s) => tick >= s.at).map((s, i, all) => {
    const next = all[i + 1]?.at ?? END
    const ends = s.step.kind === "thought" ? s.at + Math.ceil((s.text?.length ?? 0) / 4) : s.at + 14
    const running = tick < ends && !(tick >= END)
    const chars = s.step.kind === "thought" || s.step.kind === "plan" ? Math.min(s.text?.length ?? 0, (tick - s.at) * 4) : undefined
    return {
      ...s.step,
      text: s.text ? s.text.slice(0, chars ?? s.text.length) : undefined,
      status: running && next > tick ? "running" : "done",
      duration: running ? undefined : Math.max(0.3, ((Math.min(ends, next) - s.at) * TICK) / 1000),
    }
  })
  return { steps, done: tick >= END, seconds: (tick * TICK) / 1000 }
}

export default function ThinkingTracePage() {
  const [run, setRun] = React.useState(0)
  const live = useLive(run)
  return (
    <>
      <PageHeader eyebrow="Component 193" title="Thinking Trace">
        What an AI agent did before it answered: one line while it works, with the step it is on and a running clock, a timeline of thoughts and tool calls when
        opened, and a folded &ldquo;Thought for 12 s&rdquo; once it is done.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/thinking-trace`}</Code>
      </Section>

      <Section
        title="Live"
        description="A scripted run: thoughts stream in with a caret, each tool call pulses while it runs, and when the work is done the tile folds itself into a summary that opens again. The tile is open while the agent thinks and the timeline follows the newest step."
      >
        <Preview className="block">
          <div className="grid gap-3">
            <ThinkingTrace steps={live.steps} status={live.done ? "done" : "thinking"} duration={live.done ? live.seconds : undefined} />
            <div>
              <Button size="sm" variant="secondary" onClick={() => setRun((r) => r + 1)}>
                Run again
              </Button>
            </div>
          </div>
        </Preview>
      </Section>

      <Section
        title="How it moves"
        description='indicator picks what moves while the agent works. "shimmer" sweeps light across the label and the running step; "shape" puts Nelumbo&apos;s morphing loading shape in the badge; "dots" rises three dots after the label; "wave" draws a thin wavy progress line under the header. In the last three the text stays still. All of them stop with reduced motion.'
      >
        <Preview className="block">
          <div className="grid gap-3" id="indicators">
            {(["shimmer", "shape", "dots", "wave"] as const).map((k) => (
              <ThinkingTrace key={k} indicator={k} steps={live.steps} status={live.done ? "done" : "thinking"} duration={live.done ? live.seconds : undefined} defaultOpen />
            ))}
          </div>
        </Preview>
      </Section>

      <Section title="Compact" description="compact is the smaller tile, for a chat that already has a lot going on: a 40px header, tighter steps, and a thought cut to its first line. Everything else works the same, including the indicator.">
        <Preview className="block">
          <div className="grid gap-3" id="compact">
            <ThinkingTrace compact steps={live.steps} status={live.done ? "done" : "thinking"} duration={live.done ? live.seconds : undefined} defaultOpen />
            <ThinkingTrace compact steps={DONE} duration={10.1} defaultOpen />
            <ThinkingTrace compact steps={DONE} duration={10.1} />
            <ThinkingTrace compact steps={[]} duration={6} hidden />
          </div>
        </Preview>
      </Section>

      <Section title="A finished trace" description="Opened to show the steps. A step that failed is red, and a tool call's command and output open under it with Show details.">
        <Preview className="block">
          <ThinkingTrace steps={DONE} duration={10.1} defaultOpen />
        </Preview>
      </Section>

      <Section title="Folded, and hidden reasoning" description="The folded tile is one line. For a model that does not show its reasoning, the tile only says that it happened and how long it took.">
        <Preview className="block">
          <div className="grid gap-3">
            <ThinkingTrace steps={DONE} duration={10.1} />
            <ThinkingTrace steps={[]} duration={6} hidden />
          </div>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ThinkingTrace status="thinking" steps={[{ id: "1", kind: "thought", title: "Reading the request", text: "…", status: "running" }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          Keep the steps in your own state and append to them as the agent streams. While <code>status</code> is &quot;thinking&quot; the clock counts from mount;
          pass <code>duration</code> to set it yourself.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["steps", "TraceStep[]", "", "id, kind (thought, tool, result, plan), title, text, detail, status (running, done, error), duration in seconds."],
            ["status", "\"thinking\" | \"done\"", '"done"', "Thinking shimmers and counts; done shows Thought for N s."],
            ["duration", "number", "", "Total seconds; counted live when left out while thinking."],
            ["open / defaultOpen", "boolean", "", "Controlled or initial; open by default while thinking."],
            ["onOpenChange", "(open) => void", "", "Called when the header is pressed or the tile folds itself."],
            ["autoCollapse", "boolean", "true", "Fold when status turns done."],
            ["indicator", '"shimmer" | "shape" | "dots" | "wave"', '"shimmer"', "What moves while the agent works."],
            ["compact", "boolean", "false", "A smaller tile: 40px header, 16px radius, tighter steps, a thought cut to one line."],
            ["hidden", "boolean", "false", "The reasoning is not shown, only that it happened."],
          ]}
        />
      </Section>
    </>
  )
}
