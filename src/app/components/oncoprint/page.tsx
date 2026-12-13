"use client"

import * as React from "react"
import { Oncoprint, type OncoprintFocus } from "@/registry/nelumbo/ui/oncoprint"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ALTERATIONS, SAMPLES, TRACKS } from "./data"

export default function OncoprintPage() {
  const [focus, setFocus] = React.useState<OncoprintFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 118" title="Oncoprint">
        Which genes are altered in which tumours: copy-number changes fill a tile, mutations sit inside it, and samples sort so that mutually
        exclusive genes form a staircase.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/oncoprint`}</Code>
      </Section>

      <Section
        title="A colorectal cohort"
        description="Simulated: 90 tumours at frequencies like published ones, with side and microsatellite status as tracks; KRAS and BRAF never meet, and BRAF sits with right-sided, MSI-high tumours. Point at a tile, or focus the chart and use the arrows to walk the genes."
      >
        <Preview className="block">
          <Oncoprint alterations={ALTERATIONS} samples={SAMPLES} tracks={TRACKS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground">
            {focus ? `${[focus.gene, focus.sample].filter(Boolean).join(" in ")}: ${focus.alterations.length} alteration${focus.alterations.length === 1 ? "" : "s"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Chosen genes" description="genes fixes the rows and their order; samples with none of them altered still get a column when listed in samples.">
        <Preview className="block">
          <Oncoprint alterations={ALTERATIONS} samples={SAMPLES} genes={["KRAS", "BRAF", "PIK3CA", "ERBB2", "MYC"]} rowHeight={20} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["alterations", "{ sample, gene, type, label? }[]", "", "type is amp, gain, deep-del, shallow-del, missense, truncating, inframe, splice or fusion."],
            ["samples", "string[]", "the altered ones", "Every sample profiled, so unaltered ones count."],
            ["genes", "string[]", "by frequency", ""],
            ["tracks", "{ name, values, colors? }[]", "", "Clinical tracks above the genes."],
            ["keepOrder", "boolean", "false", "Keep the samples' order instead of the oncoprint sort."],
            ["rowHeight", "number", "22", ""],
            ["selectable / onActiveChange", "boolean, ({ gene, sample, alterations } | null) => void", "false", "Arrows walk the genes."],
            ["Helpers", "oncoprintOrder", "", "The gene and sample order."],
          ]}
        />
      </Section>
    </>
  )
}
