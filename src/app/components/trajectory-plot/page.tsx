"use client"

import * as React from "react"
import { PseudotimePlot, TrajectoryPlot, type TrajectoryFocus } from "@/registry/nelumbo/ui/trajectory-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BRANCHES, CELLS, GATA1, LINEAGES } from "./data"

export default function TrajectoryPlotPage() {
  const [focus, setFocus] = React.useState<TrajectoryFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 121" title="Trajectory Plot">
        Cells ordered along a developmental path: an embedding coloured by pseudotime with the lineages drawn through it, and genes followed along
        pseudotime, a trend per lineage.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/trajectory-plot`}</Code>
      </Section>

      <Section
        title="Lineages"
        description="Simulated: blood-cell development in a made-up embedding, lymphoid cells parting first, then erythroid and myeloid. Point at a lineage or a cell, or focus the plot and use the arrows to walk the lineages."
      >
        <Preview className="block">
          <TrajectoryPlot cells={CELLS} lineages={LINEAGES} branches={BRANCHES} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? [focus.lineage, focus.cell ? `${focus.cell.group}, pseudotime ${focus.cell.pseudotime?.toFixed(2)}` : null].filter(Boolean).join(": ") : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="By cell type" description="by=&quot;group&quot; colours cells by their group instead.">
        <Preview className="block">
          <TrajectoryPlot cells={CELLS} lineages={LINEAGES} by="group" height={360} />
        </Preview>
      </Section>

      <Section title="A gene along pseudotime" description="PseudotimePlot: GATA1 in each cell as a pale dot and a smoothed trend per lineage, switched on as cells commit to the erythroid fate. Point to read the trends.">
        <Preview className="block">
          <PseudotimePlot cells={GATA1} gene="GATA1" colors={{ Erythroid: "red", Myeloid: "amber", Lymphoid: "blue" }} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["cells", "{ x, y, pseudotime?, group?, lineages?, id? }[]", "", "Embedding coordinates, y up; lineages names the curves a cell belongs to."],
            ["lineages", "{ name, points, color? }[]", "", "A smooth curve through the points, ending in an arrow."],
            ["by / color", "\"pseudotime\" | \"group\", Color", "pseudotime, \"purple\"", ""],
            ["branches / height / pointSize", "[x, y][], number, number", ", 420, from the count", ""],
            ["selectable / onActiveChange", "boolean, ({ lineage, cell } | null) => void", "false", "Arrows walk the lineages."],
            ["PseudotimePlot", "cells: { pseudotime, value, lineage? }[], gene?, colors?, height?", "", "A smoothed trend per lineage."],
            ["Helpers", "smoothTrend", "", "A Gaussian-kernel trend along pseudotime."],
          ]}
        />
      </Section>
    </>
  )
}
