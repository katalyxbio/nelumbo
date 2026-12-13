"use client"

import * as React from "react"
import { FishPlot, type FishFocus } from "@/registry/nelumbo/ui/fish-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CLONES, SOLID, SOLID_TIMES, TIMES } from "./data"

export default function FishPlotPage() {
  const [focus, setFocus] = React.useState<FishFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 124" title="Fish Plot">
        How a tumour&apos;s clones rise and fall between samples: each clone a band as tall as its cell fraction, growing out of the clone it came from.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/fish-plot`}</Code>
      </Section>

      <Section
        title="Leukaemia, diagnosis to relapse"
        description="Illustrative: a founding DNMT3A clone survives treatment, the NPM1/FLT3 clone that dominated at diagnosis is cleared, and a WT1 subclone, then NRAS within it, drives the relapse. Point at a band or a pill, or focus the chart and use the arrows to walk the clones."
      >
        <Preview className="block">
          <FishPlot times={TIMES} clones={CLONES} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name ?? focus.id}: ${focus.fractions.map((f, i) => `${TIMES[i].label} ${f}%`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Under treatment" description="A solid tumour sampled four times as one subclone gives way to another.">
        <Preview className="block">
          <FishPlot times={SOLID_TIMES} clones={SOLID} height={240} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["times", "{ label, t }[]", "", "Sampling times, spaced by t."],
            ["clones", "{ id, parent?, name?, fractions, color? }[]", "", "Cancer cell fractions in percent, one per time; a child within its parent."],
            ["height", "number", "300", ""],
            ["selectable / onActiveChange", "boolean, (clone | null) => void", "false", "Arrows walk the clones, parents before children."],
            ["Helpers", "checkClones", "", "Where children add up to more than their parent."],
          ]}
        />
      </Section>
    </>
  )
}
