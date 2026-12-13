"use client"

import * as React from "react"
import { FlowPlot, type FlowFocus } from "@/registry/nelumbo/ui/flow-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { SCATTER, SCATTER_GATES, TCELL_GATES, TCELLS } from "./data"

export default function FlowPlotPage() {
  const [focus, setFocus] = React.useState<FlowFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 115" title="Flow Plot">
        Two cytometry channels against each other: every event a dot coloured by how crowded it is, fluorescence on an arcsinh scale, and gates
        named with the share of events inside them.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/flow-plot`}</Code>
      </Section>

      <Section
        title="Scatter gates"
        description="Simulated: 20,000 white blood cells on forward and side scatter, linear, with lymphocytes, monocytes and granulocytes gated. Point at a gate to light its events, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <FlowPlot x={SCATTER.x} y={SCATTER.y} xLabel="FSC-A" yLabel="SSC-A" gates={SCATTER_GATES} xDomain={[0, 200000]} yDomain={[0, 240000]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.gate}: ${focus.count.toLocaleString("en-US")} events, ${(focus.share * 100).toFixed(1)}%` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="A quadrant gate" description="CD3+ T cells, CD4 against CD8 on an arcsinh scale (cofactor 150), so events near zero and below it are kept rather than piled on an axis.">
        <Preview className="block">
          <FlowPlot x={TCELLS.x} y={TCELLS.y} xLabel="CD4" yLabel="CD8" scale="asinh" gates={TCELL_GATES} color="purple" xDomain={[-600, 200000]} yDomain={[-600, 200000]} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["x / y", "ArrayLike<number>", "", "One value per event, raw."],
            ["xLabel / yLabel", "string", "", ""],
            ["scale / cofactor", "\"linear\" | \"asinh\" or a pair, number", "\"linear\", 150", "Arcsinh is linear near zero and logarithmic beyond."],
            ["xDomain / yDomain", "[number, number]", "from the events", "Raw values."],
            ["gates", "rect, polygon or quadrant gates", "", "Polygons are straight in the plot's own (transformed) space, as drawn."],
            ["color / size / dotSize", "Color, number, number", "\"blue\", 420, 1.6", "The plot is square."],
            ["selectable / onActiveChange", "boolean, ({ gate, count, share } | null) => void", "false", "Arrows walk the gates; a quadrant counts as four."],
            ["Helpers", "asinhScale, gateEvents", "", "The transform, and which events fall in a gate."],
          ]}
        />
      </Section>
    </>
  )
}
