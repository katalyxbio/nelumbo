"use client"

import * as React from "react"
import { PlateHeatmap, type PlateFocus } from "@/registry/nelumbo/ui/plate-heatmap"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BACTERIA, CONCENTRATION, DRUG, KILLING } from "./data"

export default function PlateHeatmapPage() {
  const [focus, setFocus] = React.useState<PlateFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 148" title="Plate Heatmap">
        A microplate with a reading in every well, as it sits on the bench: round wells on one color ramp, rows lettered and columns numbered, and
        what each well holds a chip away.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/plate-heatmap`}</Code>
      </Section>

      <Section
        title="Killing assay"
        description="The example plate of the plater R package (rOpenSci), an illustrative layout rather than a published experiment: two drugs, four bacteria, a twelve-step dilution across the columns, and the percentage of bacteria killed. Point at a well or a chip; focus the plate and use the arrows."
      >
        <Preview className="block">
          <PlateHeatmap values={KILLING} layout={{ Drug: DRUG, Bacteria: BACTERIA, Concentration: CONCENTRATION }} label="Killed (%)" color="purple" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.well}: ${focus.value ?? "empty"}% killed, drug ${focus.layout.Drug}, ${focus.layout.Bacteria}, ${focus.layout.Concentration}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PlateHeatmap values={readings} layout={{ Drug: drugs, Bacteria: bacteria }} label="Killed (%)" />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["values", "(number | null)[][]", "", "Readings by row then column; null is an empty well."],
            ["layout", "Record<string, (string | number)[][]>", "{}", "What the wells hold, one grid per layer."],
            ["label / color / domain", "string, Color, [low, high]", "\"Reading\", blue, extent", "The ramp."],
            ["showValues / chips", "boolean, string[]", "true, layers with at most 8 values", ""],
            ["selectable / onActiveChange", "boolean, (well | null) => void", "false", "Arrows move across the plate."],
          ]}
        />
      </Section>
    </>
  )
}
