"use client"

import * as React from "react"
import { RarefactionPlot, type RarefactionFocus } from "@/registry/nelumbo/ui/rarefaction-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CURVES, SAMPLES, TYPES } from "./data"

const curves = SAMPLES.map((id, i) => ({ id, group: TYPES[i], points: CURVES[i] }))

export default function RarefactionPlotPage() {
  const [focus, setFocus] = React.useState<RarefactionFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 136" title="Rarefaction Plot">
        How many taxa a sequencing run would have seen at each depth, a curve per sample: whether a community was sampled deeply enough, and where
        to rarefy.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/rarefaction-plot`}</Code>
      </Section>

      <Section
        title="Global Patterns"
        description="Real: 23 samples from the Global Patterns survey (Caporaso et al. 2011), 8 kinds of environment, the exact expected number of OTUs at each depth. Every curve is still climbing at 50,000 reads: soil and estuary sediment highest, gut and tongue lowest. Point at a curve, or focus the plot and use the arrows to walk them from the poorest."
      >
        <Preview className="block">
          <RarefactionPlot curves={curves} depth={50000} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id} (${focus.group}): ${focus.at != null ? `${Math.round(focus.at).toLocaleString("en-US")} OTUs at 50,000 reads, ` : ""}${Math.round(focus.final).toLocaleString("en-US")} at ${focus.depth.toLocaleString("en-US")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="From counts" description="expectedTaxa gives the expected number of taxa in a subsample of n reads from one sample's counts, so a curve is a few calls.">
        <Code>{`const points = depths.map((n) => [n, expectedTaxa(counts, n)])
<RarefactionPlot curves={[{ id: "S1", group: "Gut", points }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["curves", "{ id, group?, points: [depth, taxa][] }[]", "", "Points in order of depth."],
            ["depth", "number", "", "The rarefaction depth: a dotted line and a pill."],
            ["xScale", "\"linear\" | \"log\"", "\"linear\"", "The depth axis."],
            ["colors", "Record<string, Color>", "from a fixed set of hues", "Group colors by name."],
            ["xLabel / yLabel / legend / height", "string, string, boolean, number", "\"Reads sampled\", \"Taxa observed\", true, 340", ""],
            ["selectable / onActiveChange", "boolean, (curve | null) => void", "false", "Arrows walk the curves from the poorest."],
            ["Helpers", "expectedTaxa", "", "Expected taxa in a random subsample."],
          ]}
        />
      </Section>
    </>
  )
}
