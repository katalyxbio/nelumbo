"use client"

import * as React from "react"
import { DoseResponsePlot, type DoseFocus } from "@/registry/nelumbo/ui/dose-response-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { RYEGRASS, S_ALBA } from "./data"

const herbicides = Object.entries(S_ALBA).map(([name, points]) => ({ name, points }))

export default function DoseResponsePlotPage() {
  const [focus, setFocus] = React.useState<DoseFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 146" title="Dose-Response Plot">
        Responses against dose on a log axis with a four-parameter log-logistic curve through each series, and the dose that gives half the effect
        marked where it falls.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/dose-response-plot`}</Code>
      </Section>

      <Section
        title="Two herbicides"
        description="Real: white mustard dry matter against glyphosate and bentazone (the S.alba set in the drc R package, Christensen et al. 2003). The fits here match drc's LL.4: glyphosate ED50 62 g/ha, bentazone 29. Untreated plants sit at zero, past the break in the axis. Point at a dot or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <DoseResponsePlot series={herbicides} xLabel="Dose (g/ha)" yLabel="Dry matter (g/pot)" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.series} at ${focus.dose} g/ha: ${focus.response} measured, ${focus.fitted.toFixed(2)} fitted` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One series" description="Ryegrass root length against ferulic acid (drc's ryegrass set): ED50 3.06 mM, slope 2.98, as drc reports.">
        <Preview className="block">
          <DoseResponsePlot series={[{ name: "Ferulic acid", points: RYEGRASS, color: "green" }]} xLabel="Concentration (mM)" yLabel="Root length (cm)" height={300} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<DoseResponsePlot series={[{ name: "Glyphosate", points: [[0, 4.7], [7.5, 4.4], [15, 4.1]] }]} xLabel="Dose (g/ha)" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">fitLogLogistic(points) returns b, c, d, e (the ED50) and the residual sum of squares; logLogistic(x, fit) evaluates it.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, points: [dose, response][], color?, fit? }[]", "", "A fit is computed unless given."],
            ["xLabel / yLabel", "string", "\"Dose\", \"Response\"", "Axis captions."],
            ["ed50", "boolean", "true", "Drop line and pill at each ED50."],
            ["height / legend", "number, boolean", "360, true", ""],
            ["selectable / onActiveChange", "boolean, (point | null) => void", "false", "Arrows walk the measurements by dose."],
            ["Helpers", "fitLogLogistic, logLogistic", "", "Four-parameter log-logistic (drc's LL.4)."],
          ]}
        />
      </Section>
    </>
  )
}
