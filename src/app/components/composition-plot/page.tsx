"use client"

import * as React from "react"
import { CompositionPlot, type CompositionFocus } from "@/registry/nelumbo/ui/composition-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CATEGORIES, SAMPLES } from "./data"

export default function CompositionPlotPage() {
  const [focus, setFocus] = React.useState<CompositionFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 122" title="Composition Plot">
        What each sample is made of: cell types as stacked pills, samples grouped by condition, and a type lit across every sample to show how it
        shifts.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/composition-plot`}</Code>
      </Section>

      <Section
        title="Healthy against severe"
        description="Simulated: blood immune cells from single-cell runs of five healthy donors and six patients, monocytes up and lymphocytes down in the patients. Point at a segment or a legend pill, or focus the chart and use the arrows to walk the cell types; each group's mean share is written in its pill."
      >
        <Preview className="block">
          <CompositionPlot samples={SAMPLES} categories={CATEGORIES} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.category}${focus.sample ? ` in ${focus.sample}: ${Math.round((focus.share ?? 0) * 100)}% (${focus.count?.toLocaleString("en-US")} cells)` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Counts" description="mode=&quot;count&quot; stacks the cells themselves, so the samples' sizes show too.">
        <Preview className="block">
          <CompositionPlot samples={SAMPLES} categories={CATEGORIES} mode="count" height={260} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "{ name, group?, counts }[]", "", "counts by category; samples sit under their group's pill."],
            ["categories", "string[]", "by abundance", "Bottom to top."],
            ["colors", "Record<string, Color>", "the family's hues in turn", ""],
            ["mode", "\"share\" | \"count\"", "\"share\"", ""],
            ["height", "number", "320", ""],
            ["selectable / onActiveChange", "boolean, ({ category, sample, share, count } | null) => void", "false", "Arrows walk the categories."],
            ["Helpers", "compositionFromCells", "", "One label per cell to counts per sample."],
          ]}
        />
      </Section>
    </>
  )
}
