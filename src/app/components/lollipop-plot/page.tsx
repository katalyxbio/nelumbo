"use client"

import * as React from "react"
import { LollipopPlot, type LollipopFocus } from "@/registry/nelumbo/ui/lollipop-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { DOMAINS, GERMLINE, LENGTH, SOMATIC } from "./data"

export default function LollipopPlotPage() {
  const [focus, setFocus] = React.useState<LollipopFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 119" title="Lollipop Plot">
        Where a protein is mutated across a cohort: a lollipop per residue as tall as the samples it holds, coloured by the kind of change, over the
        protein&apos;s domains, with the hotspots named.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/lollipop-plot`}</Code>
      </Section>

      <Section
        title="TP53 in tumours"
        description="Simulated: TP53's domains and sequence, and counts made up around its known hotspots (R175, R248, R273, G245, R249, R282), most of them in the DNA-binding domain. Point at a lollipop, or focus the chart and use the arrows to walk the residues."
      >
        <Preview className="block">
          <LollipopPlot length={LENGTH} domains={DOMAINS} mutations={SOMATIC} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Residue ${focus.position}: ${focus.count} sample${focus.count === 1 ? "" : "s"} (${focus.changes.map((c) => `${c.label} ${c.count}`).join(", ")})` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Somatic against germline" description="mirror hangs a second cohort below the protein: here germline variants, with R337H, common in southern Brazil, standing out in the tetramerisation domain.">
        <Preview className="block">
          <LollipopPlot length={LENGTH} domains={DOMAINS} mutations={SOMATIC} mirror={GERMLINE} names={["Somatic", "Germline"]} labels={4} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["length", "number", "", "Residues."],
            ["domains", "{ start, end, name, color? }[]", "", "1-based, inclusive."],
            ["mutations", "{ position, type, label?, count? }[]", "", "type is missense, truncating, inframe, splice, fusion or other; count defaults to 1."],
            ["mirror / names", "mutations, [string, string]", "", "A second cohort hanging below."],
            ["labels", "number", "5", "How many hotspots are named."],
            ["height", "number", "260, or 380 mirrored", ""],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows walk the mutated residues."],
            ["Helpers", "byResidue", "", "Mutations gathered by residue, with each change and its count."],
          ]}
        />
      </Section>
    </>
  )
}
