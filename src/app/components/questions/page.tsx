"use client"

import * as React from "react"
import { Questions, type Answers, type Question } from "@/registry/nelumbo/ui/questions"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const SETUP: Question[] = [
  {
    id: "auth",
    header: "Sign-in",
    question: "How should people sign in to the dashboard?",
    options: [
      { value: "magic", label: "Email link", description: "No passwords to store or reset" },
      { value: "oauth", label: "Google and Microsoft", description: "Most lab accounts already have one", recommended: true },
      { value: "sso", label: "Company SSO (SAML)", description: "Needs an identity provider on your side" },
    ],
    other: true,
  },
  {
    id: "data",
    header: "Data",
    question: "Which of these should the export include?",
    multiple: true,
    options: [
      { value: "raw", label: "Raw reads", description: "FASTQ files, several GB per run" },
      { value: "qc", label: "QC reports", description: "FastQC and MultiQC HTML", recommended: true },
      { value: "calls", label: "Variant calls", description: "VCF with the filters applied" },
    ],
  },
  {
    id: "when",
    header: "Schedule",
    question: "When should the nightly run start?",
    options: [
      { value: "1", label: "1:00", description: "Before the sequencer queue opens" },
      { value: "4", label: "4:00", description: "After the backups finish" },
    ],
    other: "A different time",
    required: false,
  },
]

const LAYOUT: Question[] = [
  {
    id: "layout",
    header: "Layout",
    question: "How should the results page be laid out?",
    options: [
      {
        value: "tabs",
        label: "Tabs",
        description: "One section at a time",
        preview: <Mock rows={["Summary", "Samples", "Files"]} tabs />,
      },
      {
        value: "scroll",
        label: "One long page",
        description: "Everything in order, with a table of contents",
        recommended: true,
        preview: <Mock rows={["Summary", "Samples", "Files"]} />,
      },
    ],
  },
]

function Mock({ rows, tabs }: { rows: string[]; tabs?: boolean }) {
  return (
    <div className="grid gap-2" aria-hidden>
      {tabs ? (
        <div className="flex gap-1.5">
          {rows.map((r, i) => (
            <span key={r} className={`type-label-sm rounded-full px-3 py-1 ${i === 0 ? "bg-brand/25" : "bg-foreground/8"}`}>
              {r}
            </span>
          ))}
        </div>
      ) : null}
      {(tabs ? rows.slice(0, 1) : rows).map((r) => (
        <div key={r} className="rounded-xl bg-foreground/6 p-3">
          <div className="type-label-md">{r}</div>
          <div className="mt-2 h-2 w-3/4 rounded-full bg-foreground/10" />
          <div className="mt-1.5 h-2 w-1/2 rounded-full bg-foreground/10" />
        </div>
      ))}
    </div>
  )
}

export default function QuestionsPage() {
  const [sent, setSent] = React.useState<Answers | null>(null)
  const [skipped, setSkipped] = React.useState(false)
  return (
    <>
      <PageHeader eyebrow="Component 192" title="Questions">
        What an AI agent asks when it needs the person to decide: one card with one or several questions, options as tiles with a line of explanation, a
        recommended pick and a way to answer in your own words.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/questions`}</Code>
      </Section>

      <Section
        title="Several questions"
        description="The headers become steps that show which questions are answered. A single-choice answer moves on by itself; the last question waits for Submit. The first two questions are required, the third can be skipped. Press 1 to 9 to pick, the arrows to move, Enter to go on, and once it is submitted the card folds into a summary that Edit opens again."
      >
        <Preview className="block">
          <Questions questions={SETUP} onSubmit={setSent} onSkip={() => setSkipped(true)} />
          <p className="mt-3 text-sm text-muted-foreground">{sent ? `Sent: ${JSON.stringify(sent)}` : skipped ? "Skipped" : "Waiting for an answer"}</p>
        </Preview>
      </Section>

      <Section title="One question with a preview" description="An option with a preview shows it beside the list while it is under the pointer or in focus, so a choice about how something looks can be seen first.">
        <Preview className="block">
          <Questions questions={LAYOUT} agent="Claude" />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<Questions questions={[{ id: "db", question: "Which database?", options: [{ value: "pg", label: "PostgreSQL", recommended: true }, { value: "sqlite", label: "SQLite" }], other: true }]} onSubmit={(answers) => reply(answers)} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          Answers come back as `{"{ [questionId]: { values, other? } }"}`: the chosen option values, and the typed text when Other was used.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["questions", "Question[]", "", "id, header, question, options, multiple, other, required."],
            ["agent", "string", '"Claude"', "Who is asking, for the title."],
            ["value / defaultValue", "Answers", "", "Controlled or initial answers."],
            ["onValueChange", "(answers) => void", "", "Called on every change."],
            ["onSubmit", "(answers) => void", "", "Called by Submit; the card folds into a summary."],
            ["onSkip", "() => void", "", "Shows a Skip button."],
            ["submitLabel", "string", '"Submit"', "Label of the last button."],
            ["autoAdvance", "boolean", "true", "Go to the next question after a single-choice pick."],
            ["status", "\"open\" | \"answered\"", "", "Control the folded state."],
          ]}
        />
        <PropsTable
          rows={[
            ["option.value", "string", "", "What the answer holds."],
            ["option.label", "string", "", "The tile's title."],
            ["option.description", "string", "", "One line under it."],
            ["option.recommended", "boolean", "", "A Recommended pill; the option is listed first."],
            ["option.icon", "IconName", "", "A Material Symbol before the label."],
            ["option.preview", "ReactNode", "", "Shown beside the list for that option."],
          ]}
        />
      </Section>
    </>
  )
}
