"use client"

import * as React from "react"
import { DiversityPlot, type DiversityFocus } from "@/registry/nelumbo/ui/diversity-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { OBSERVED, SAMPLES, SHANNON, TYPES } from "./data"

export default function DiversityPlotPage() {
  const [focus, setFocus] = React.useState<DiversityFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 137" title="Diversity Plot">
        A diversity score for every sample, compared between groups: a dot per sample, the middle half and the median of each group, and the
        Kruskal–Wallis test across them with the pairs that differ.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/diversity-plot`}</Code>
      </Section>

      <Section
        title="Shannon index"
        description="Real: 23 Global Patterns samples (Caporaso et al. 2011), each rarefied to 50,000 reads. Soil is the most even community, tongue and gut the least. Point at a dot, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <DiversityPlot values={SHANNON} groups={TYPES} ids={SAMPLES} label="Shannon index" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id} (${focus.group}): ${focus.value}, group median ${focus.groupMedian.toFixed(2)} over ${focus.groupN} samples` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Observed OTUs" description="The same samples by richness. Any score works: Chao1, inverse Simpson, a phylogenetic index.">
        <Preview className="block">
          <DiversityPlot values={OBSERVED} groups={TYPES} ids={SAMPLES} label="Observed OTUs" pairwise={0} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<DiversityPlot values={shannon} groups={types} ids={samples} label="Shannon index" />

const { H, df, p } = kruskalWallis([[1, 2, 3], [4, 5, 6]])`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">With only a few samples per group the tests have little power (the smallest Mann–Whitney p-value for 3 against 3 is 0.1); read them as a guide.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["values / groups / ids", "number[], string[], string[]", "", "One entry per sample."],
            ["label", "string", "\"Diversity\"", "The caption at the top of the axis."],
            ["order / colors", "string[], Record<string, Color>", "order found", "Group order and hues."],
            ["pairwise", "number", "0.05", "Pairs with a Mann–Whitney p under this are listed; 0 hides them."],
            ["zero / height / legend", "boolean, number, boolean", "true, 320, true", "Axis from zero; the tests chip row."],
            ["selectable / onActiveChange", "boolean, (sample | null) => void", "false", "Arrows walk the samples group by group."],
            ["Helpers", "kruskalWallis, mannWhitney, quantile", "", "The statistics used."],
          ]}
        />
      </Section>
    </>
  )
}
