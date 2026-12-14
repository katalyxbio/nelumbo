"use client"

import * as React from "react"
import { GenotypeSummaryPlot, type GenotypeFocus } from "@/registry/nelumbo/ui/genotype-summary-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { GROUPS, SAMPLES } from "./data"

const ALL = SAMPLES.map(([name, het, hom, ti, tv, indels, group]) => ({ name, het, hom, group, note: `Ti/Tv ${(ti / tv).toFixed(2)}, ${indels.toLocaleString("en-US")} indels` }))
const TWO = ALL.filter((s) => s.group === 0 || s.group === 2).map((s) => ({ ...s, group: s.group === 0 ? 0 : 1 }))

export default function GenotypeSummaryPlotPage() {
  const [focus, setFocus] = React.useState<GenotypeFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 188" title="Genotype Summary Plot">
        Every sample&apos;s heterozygous calls against its homozygous-alternate calls, one dot each, coloured by group, with each group&apos;s mean ratio.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/genotype-summary-plot`}</Code>
      </Section>

      <Section
        title="3,202 samples on chromosome 21"
        description="Real: each sample of the 1000 Genomes high-coverage panel, counted here with bcftools stats over the chr21 slice: SNV calls that are heterozygous and homozygous-alternate, coloured by the project's sampling group (its own codes: AFR, AMR, EAS, EUR, SAS). The groups form separate clouds because the ratio of het to hom-alt calls follows how far a population's genomes sit from the reference: 2.09 in the AFR group, 1.57 in EAS, about 1.75 in the others. A sample outside its group's cloud is the thing to look for: the dot far to the lower right, HG03625 with 3,589 het calls, is the pattern long homozygous stretches leave. Point at a dot; focus the plot and use the arrows (Shift for fifty)."
      >
        <Preview className="block">
          <GenotypeSummaryPlot samples={ALL} groups={GROUPS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name} (${focus.groupName}): ${focus.het.toLocaleString("en-US")} het, ${focus.hom.toLocaleString("en-US")} hom-alt, ratio ${focus.ratio.toFixed(2)}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Two groups" description="Real: only the AFR and EAS samples, the most different pair.">
        <Preview className="block">
          <GenotypeSummaryPlot samples={TWO} groups={["AFR", "EAS"]} colors={["orange", "blue"]} height={240} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<GenotypeSummaryPlot groups={["AFR", "EUR"]} samples={[{ name: "HG00096", het: 31412, hom: 18412, group: 1 }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "{ name, het, hom, group, note? }[]", "", "group indexes `groups`."],
            ["groups", "string[]", "", "Group names, in the order of their colours."],
            ["colors", "Color[]", "", "A hue per group."],
            ["height", "number", "320", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per group with its size and mean ratio."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the samples from the lowest ratio to the highest."],
            ["onActiveChange", "(focus) => void", "", "The sample in focus with its ratio and group, or null."],
          ]}
        />
      </Section>
    </>
  )
}
