"use client"

import * as React from "react"
import { PathwayPlot, type PathwayFocus } from "@/registry/nelumbo/ui/pathway-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CHANGED, MEASURED, PATHWAYS } from "./data"

export default function PathwayPlotPage() {
  const [focus, setFocus] = React.useState<PathwayFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 152" title="Pathway Plot">
        A pathway enrichment as a bubble per pathway: placed by its p value, sized by how much of it was measured, and solid when it passes.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pathway-plot`}</Code>
      </Section>

      <Section
        title="Diabetes in urine"
        description={`Real: MetaboLights MTBLS1, urine NMR of 48 people with type 2 diabetes and 84 controls. Each named metabolite was tested (Mann–Whitney U), and the ${CHANGED} of ${MEASURED} at p < 0.05 were tested for over-representation in KEGG's human metabolic pathways. Only nicotinate and nicotinamide metabolism passes, from its urinary breakdown products. Point at a row; focus the plot and use the arrows.`}
      >
        <Preview className="block">
          <PathwayPlot pathways={PATHWAYS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground">{focus ? `${focus.name} (${focus.id}): ${focus.metabolites?.join(", ") || "none changed"}` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PathwayPlot pathways={[{ name: "TCA cycle", measured: 3, hits: 2, p: 0.04 }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["pathways", "{ name, measured, hits, p, id?, size?, metabolites? }[]", "", "Sorted by p for you."],
            ["alpha", "number", "0.05", "Pathways under it are solid; a dotted rule marks it."],
            ["color", "Color", '"amber"', ""],
            ["rowHeight / labelWidth", "number, number", "36, 290", "The label column takes at most 46% of the width."],
            ["selectable / onActiveChange", "boolean, (pathway | null) => void", "false", "Arrows walk the pathways."],
          ]}
        />
      </Section>
    </>
  )
}
