"use client"

import * as React from "react"
import { VariantSpectrumPlot, collapseSubstitutions, type SpectrumFocus } from "@/registry/nelumbo/ui/variant-spectrum-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { INDELS, SUBSTITUTIONS, TYPES } from "./data"

const SUBS = collapseSubstitutions(SUBSTITUTIONS)

export default function VariantSpectrumPlotPage() {
  const [focus, setFocus] = React.useState<SpectrumFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 186" title="Variant Spectrum Plot">
        What kinds of variants a call set holds: the variant types, the six substitution classes with the transition to transversion ratio, and the lengths of
        the indels.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/variant-spectrum-plot`}</Code>
      </Section>

      <Section
        title="Chromosome 21 of the 1000 Genomes panel"
        description="Real: the chr21 slice of the 1000 Genomes high-coverage phased panel (3,202 samples, GRCh38, 1,002,753 variants), counted here with bcftools stats. C>T and its reverse complement T>C dominate, which is what makes the ratio of transitions to transversions 2.07, the figure a human whole-genome call set should give. Indels are mostly one base, and slightly more are deletions than insertions. Point at a bar; focus it and use the arrows."
      >
        <Preview className="block">
          <VariantSpectrumPlot types={TYPES} substitutions={SUBS} indels={INDELS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus
              ? focus.kind === "type"
                ? `${focus.label}: ${focus.count.toLocaleString("en-US")}`
                : focus.kind === "substitution"
                  ? `${focus.label}: ${focus.count.toLocaleString("en-US")}`
                  : `${focus.length > 0 ? "Insertion" : "Deletion"} of ${Math.abs(focus.length)}: ${focus.count.toLocaleString("en-US")}`
              : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Substitutions only" description="Real: the six classes alone, in green and amber.">
        <Preview className="block">
          <VariantSpectrumPlot substitutions={SUBS} colors={["green", "amber"]} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<VariantSpectrumPlot types={[{ label: "SNVs", count: 876432 }]} substitutions={collapseSubstitutions({ "C>T": 179213, "G>A": 178708 })} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          collapseSubstitutions folds twelve ref&gt;alt counts into the six classes with a pyrimidine reference, adding a purine reference&apos;s counts to its
          reverse complement; titv(substitutions) gives the ratio.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["types", "{ label, count, color? }[]", "", "Variant types as horizontal bars."],
            ["substitutions", "{ class, count }[]", "", "The six classes, from collapseSubstitutions."],
            ["indels", "{ length, count }[]", "", "Deletions negative; the end bars can hold everything longer."],
            ["colors", "[Color, Color]", '["blue", "orange"]', "Transitions and transversions."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the bars."],
            ["onActiveChange", "(focus) => void", "", "The bar in focus, or null."],
          ]}
        />
      </Section>
    </>
  )
}
