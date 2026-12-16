"use client"

import * as React from "react"
import { ToolApproval, type ToolDecision, type ToolRequest } from "@/registry/nelumbo/ui/tool-approval"
import { Button } from "@/registry/nelumbo/ui/button"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const RUN: ToolRequest = {
  tool: "bash",
  title: "run the pipeline",
  description: "Starts the RNA-seq pipeline on the 12 samples in the samplesheet. It uses Docker and writes into the results folder.",
  risk: "medium",
  command: "nextflow run main.nf -profile docker \\\n  --input samplesheet.csv --outdir results",
  fields: [
    { label: "Folder", value: "~/studies/rnaseq-2026" },
    { label: "Writes to", value: "results/, work/" },
  ],
}

const DELETE: ToolRequest = {
  tool: "bash",
  title: "delete the work folder",
  icon: "delete",
  risk: "high",
  command: "rm -rf ~/studies/rnaseq-2026/work",
  fields: [{ label: "Frees", value: "212 GB" }],
  warning: "A run that stopped halfway cannot be resumed once the work folder is gone.",
}

const READ: ToolRequest = {
  tool: "read_file",
  title: "read the samplesheet",
  icon: "description",
  risk: "low",
  command: "samplesheet.csv",
}

export default function ToolApprovalPage() {
  const [log, setLog] = React.useState<string>("")
  const [d, setD] = React.useState<ToolDecision | null>(null)
  return (
    <>
      <PageHeader eyebrow="Component 194" title="Tool Approval">
        The card an AI agent shows before it does something that needs a go-ahead: what it wants to do, the exact command, how risky it is, and how long the
        answer should last.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/tool-approval`}</Code>
      </Section>

      <Section
        title="Ask, then answer"
        description="The command is shown exactly as it will run, in a monospace tile. How long the answer lasts is a radio group; Edit opens the command in a text area and what comes back is the edited text. Escape denies."
      >
        <Preview className="block">
          <div className="grid gap-3">
            <ToolApproval
              request={RUN}
              editable
              decision={d}
              onDecide={(x) => {
                setD(x)
                setLog(JSON.stringify(x))
              }}
            />
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setD(null)
                  setLog("")
                }}
              >
                Ask again
              </Button>
              <p className="type-body-sm truncate font-mono text-muted-foreground">{log ? `onDecide ${log}` : "Waiting for an answer"}</p>
            </div>
          </div>
        </Preview>
      </Section>

      <Section title="A risk that needs care" description="High risk is a red tag with the word in it, and a line that says why. Only one scope is offered, so the radio group is not shown.">
        <Preview className="block">
          <ToolApproval request={DELETE} scopes={["once"]} allowLabel="Delete it" />
        </Preview>
      </Section>

      <Section title="Answered" description="Once answered, the card folds into one line with the command beside it.">
        <Preview className="block">
          <div className="grid gap-3">
            <ToolApproval request={READ} defaultDecision={{ allow: true, scope: "session" }} />
            <ToolApproval request={RUN} defaultDecision={{ allow: true, scope: "once", command: "nextflow run main.nf -profile docker -resume" }} />
            <ToolApproval request={DELETE} defaultDecision={{ allow: false, scope: "once" }} />
          </div>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ToolApproval request={{ tool: "bash", title: "run the pipeline", risk: "medium", command: "nextflow run main.nf" }} onDecide={(d) => d.allow ? run(d.command) : cancel()} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          The title finishes the sentence &ldquo;Claude wants to …&rdquo;. Run what <code>onDecide</code> returns, not what was asked: with <code>editable</code> its
          <code> command</code> is the person&apos;s text.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["request", "ToolRequest", "", "tool, title, description, icon, risk (low, medium, high), command, fields (label, value) and warning."],
            ["agent", "string", '"Claude"', "Who is asking."],
            ["scopes", "(\"once\" | \"session\" | \"always\")[]", "all three", "Which lengths of approval to offer. One scope hides the radio group."],
            ["scopeLabels", "Record<scope, { label, description? }>", "", "Reword a scope, for example Always allow git status."],
            ["editable", "boolean", "false", "Adds Edit, which opens the command in a text area."],
            ["decision / defaultDecision", "ToolDecision | null", "", "Controlled or initial answer: allow, scope and the command if it was edited."],
            ["onDecide", "(decision) => void", "", "Called when Allow or Deny is pressed, or Escape denies."],
            ["allowLabel / denyLabel", "string", '"Allow" / "Deny"', "Button words."],
            ["status", "\"waiting\" | \"running\"", '"waiting"', "The line under the card while it is unanswered."],
          ]}
        />
      </Section>
    </>
  )
}
