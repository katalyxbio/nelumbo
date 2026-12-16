"use client"

import * as React from "react"
import { PlanView, type PlanStep } from "@/registry/nelumbo/ui/plan-view"
import { Button } from "@/registry/nelumbo/ui/button"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const STEPS: PlanStep[] = [
  { id: "check", title: "Check the samplesheet", description: "12 samples, paired-end, no duplicate names", estimate: "1 min" },
  {
    id: "trim",
    title: "Trim the reads",
    description: "Remove adapters and low-quality ends",
    estimate: "8 min",
    detail: "fastp --detect_adapter_for_pe --qualified_quality_phred 20",
    steps: [
      { id: "t1", title: "Detect the adapters" },
      { id: "t2", title: "Cut the low-quality ends" },
    ],
  },
  { id: "align", title: "Align to GRCh38", description: "STAR, about 32 GB of memory", estimate: "40 min", detail: "STAR --genomeDir GRCh38 --readFilesCommand zcat --outSAMtype BAM SortedByCoordinate" },
  { id: "count", title: "Count reads per gene", description: "featureCounts on the Ensembl 111 annotation", estimate: "6 min" },
  { id: "report", title: "Write the QC report", description: "MultiQC over every step", estimate: "2 min" },
]

type Script = Record<string, "pending" | "running" | "done" | "error">
const FRAMES: Script[] = [
  {},
  { check: "running" },
  { check: "done", trim: "running" },
  { check: "done", trim: "done", align: "running" },
  { check: "done", trim: "done", align: "done", count: "running" },
  { check: "done", trim: "done", align: "done", count: "done", report: "running" },
  { check: "done", trim: "done", align: "done", count: "done", report: "done" },
]

export default function PlanViewPage() {
  const [out, setOut] = React.useState<string[]>([])
  const [said, setSaid] = React.useState("")
  const [run, setRun] = React.useState(0)
  const [frame, setFrame] = React.useState(0)
  React.useEffect(() => {
    setFrame(0)
    const id = setInterval(() => setFrame((f) => (f >= FRAMES.length - 1 ? f : f + 1)), 1400)
    return () => clearInterval(id)
  }, [run])
  const live = STEPS.map((s) => ({ ...s, status: FRAMES[frame][s.id] ?? "pending" }))
  return (
    <>
      <PageHeader eyebrow="Component 195" title="Plan View">
        The plan an AI agent proposes before it starts. The person takes steps out, pauses after each one if they want, approves or asks for changes, and the same
        list then shows the work as it goes.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/plan-view`}</Code>
      </Section>

      <Section
        title="Proposed"
        description="Each step has a checkbox: a step taken out is struck through and left out of the count. The chevron opens a step's command and sub-steps. Suggest changes opens a text area."
      >
        <Preview className="block">
          <div className="grid gap-3">
            <PlanView
              title="Re-run the RNA-seq pipeline"
              summary="Trim, align, count and report for the 12 samples in the samplesheet."
              steps={STEPS}
              skipped={out}
              onSkippedChange={setOut}
              onApprove={(a) => setSaid(`onApprove ${JSON.stringify(a)}`)}
              onRequestChanges={(n) => setSaid(`onRequestChanges ${JSON.stringify(n)}`)}
              onReject={() => setSaid("onReject")}
            />
            <p className="type-body-sm truncate font-mono text-muted-foreground">{said || "Waiting for an answer"}</p>
          </div>
        </Preview>
      </Section>

      <Section title="Running" description="The checkboxes turn into status marks and a wavy progress bar counts the steps finished. The step that runs is tinted and has a spinner.">
        <Preview className="block">
          <div className="grid gap-3">
            <PlanView title="Re-run the RNA-seq pipeline" steps={live} status={frame === 0 ? "approved" : frame >= FRAMES.length - 1 ? "done" : "running"} />
            <div>
              <Button size="sm" variant="secondary" onClick={() => setRun((r) => r + 1)}>
                Run again
              </Button>
            </div>
          </div>
        </Preview>
      </Section>

      <Section title="With a step left out, and declined" description="A step the person took out stays in the list, struck through, with a dash for its mark. A declined plan folds to one line with what they said.">
        <Preview className="block">
          <div className="grid gap-3">
            <PlanView
              title="Re-run the RNA-seq pipeline"
              steps={STEPS.map((s, i) => ({ ...s, status: i < 2 ? "done" : i === 2 ? "error" : "pending" }))}
              skipped={["report"]}
              status="running"
            />
            <PlanView title="Re-run the RNA-seq pipeline" steps={STEPS} status="rejected" note="Use the existing alignments, only recount." />
          </div>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PlanView title="Re-run the pipeline" steps={steps} onApprove={({ skipped, pauseEach }) => start(skipped, pauseEach)} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          Keep the plan in your own state: start with <code>status</code> &quot;proposed&quot;, switch to &quot;running&quot; after <code>onApprove</code> and update each
          step&apos;s <code>status</code> as the agent works. Skip the steps in <code>skipped</code> when you run it.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["title / summary", "string", "", "The plan's name and a line about what it does."],
            ["steps", "PlanStep[]", "", "id, title, description, estimate, detail, status (pending, running, done, error) and steps (sub-steps with id, title, status)."],
            ["status", "\"proposed\" | \"approved\" | \"running\" | \"done\" | \"rejected\"", '"proposed"', "Proposed shows checkboxes and the buttons; the others show progress; rejected folds."],
            ["skipped / defaultSkipped", "string[]", "[]", "Ids of the steps taken out."],
            ["onSkippedChange", "(ids) => void", "", "Called when a checkbox changes."],
            ["onApprove", "({ skipped, pauseEach }) => void", "", "Called by Approve plan."],
            ["onRequestChanges", "(note) => void", "", "Called with the text from Suggest changes."],
            ["onReject", "() => void", "", "Adds a Decline button."],
            ["pauseSwitch", "boolean", "true", "Show the Pause after each step switch."],
            ["approveLabel", "string", '"Approve plan"', "Button word."],
            ["note", "string", "", "What the person said, shown when declined."],
            ["agent", "string", '"Claude"', "Who proposed it."],
          ]}
        />
      </Section>
    </>
  )
}
