"use client"

import * as React from "react"
import { PcoaPlot, type PcoaFocus } from "@/registry/nelumbo/ui/pcoa-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { COORDS, EXPLAINED, PERMANOVA, SAMPLES, TYPES } from "./data"

const test = { name: "PERMANOVA", stat: `F = ${PERMANOVA.F}`, p: PERMANOVA.p }

export default function PcoaPlotPage() {
  const [focus, setFocus] = React.useState<PcoaFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 138" title="PCoA Plot">
        Samples placed by how alike their communities are, a blob around each group: whether the groups separate, along which axes, and how much of
        the variation those axes carry.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pcoa-plot`}</Code>
      </Section>

      <Section
        title="Bray–Curtis"
        description="Real: 23 Global Patterns samples (Caporaso et al. 2011), rarefied to 50,000 reads, Bray–Curtis distances, principal coordinates. PERMANOVA over the sample type, 999 permutations. Point at a dot or a group; focus the plot and use the arrows."
      >
        <Preview className="block">
          <PcoaPlot coords={COORDS} groups={TYPES} ids={SAMPLES} explained={EXPLAINED} test={test} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id} (${focus.group}): PC${focus.axes[0] + 1} ${focus.x.toFixed(3)}, PC${focus.axes[1] + 1} ${focus.y.toFixed(3)}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Other axes" description="x and y pick the axes: the third separates skin and tongue from the gut.">
        <Preview className="block">
          <PcoaPlot coords={COORDS} groups={TYPES} ids={SAMPLES} explained={EXPLAINED} x={0} y={2} legend={false} height={340} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PcoaPlot coords={coords} groups={types} ids={samples} explained={[0.14, 0.13]} test={{ name: "PERMANOVA", stat: "F = 4.78", p: 0.001 }} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["coords", "number[][]", "", "One row per sample: its coordinates."],
            ["groups / ids", "string[]", "", "Group and name of each sample."],
            ["explained", "number[]", "", "Share of variation per axis (0 to 1), shown in the captions."],
            ["x / y / axisName", "number, number, string", "0, 1, \"PC\"", "Which axes to draw and what to call them."],
            ["order / colors", "string[], Record<string, Color>", "order found", "Group order and hues."],
            ["test", "{ name, stat?, p? }", "", "A chip with a group test."],
            ["height / legend", "number, boolean", "400, true", ""],
            ["selectable / onActiveChange", "boolean, (sample | null) => void", "false", "Arrows walk the samples."],
          ]}
        />
      </Section>
    </>
  )
}
