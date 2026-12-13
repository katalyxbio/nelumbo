"use client"

import * as React from "react"
import { RegionalPlot, type RegionalFocus } from "@/registry/nelumbo/ui/regional-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CHR, GENES, LEAD, RECOMBINATION, REGION, VARIANTS } from "./data"

export default function RegionalPlotPage() {
  const [focus, setFocus] = React.useState<RegionalFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 101" title="Regional Plot">
        One locus of a Manhattan plot up close, as LocusZoom draws it: each variant coloured by its LD with the lead,
        the recombination rate behind them, and the genes underneath, so a peak can be read against the blocks and
        genes it sits in.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/regional-plot`}</Code>
      </Section>

      <Section
        title="TCF7L2"
        description="Simulated: the strongest type 2 diabetes locus, led by rs7903146 inside TCF7L2. Its block is red and orange; the weaker peak over VTI1A is blue, in no LD with the lead, so it is a second signal and not the same one. Point at a variant, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <RegionalPlot chr={CHR} region={REGION} variants={VARIANTS} lead={LEAD} genes={GENES} recombination={RECOMBINATION} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id ?? `chr${CHR}:${focus.pos.toLocaleString()}`}, p ${focus.p.toExponential(1)}${focus.r2 != null ? `, r² ${focus.r2.toFixed(2)}` : ", no LD"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Without genes or recombination" description="Only what is required: the variants and their LD.">
        <Preview className="block">
          <RegionalPlot chr={CHR} region={REGION} variants={VARIANTS} lead={LEAD} height={220} legend={false} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["chr / region", "string, [number, number]", "", "The chromosome and the span in bp."],
            ["variants", "{ pos, p, id?, r2? }[]", "", "r² with the lead from 0 to 1; null when the reference panel lacks it (grey)."],
            ["lead", "string", "the most significant", "The variant the LD is measured from: a purple diamond, named."],
            ["genes", "{ name, start, end, strand? }[]", "", "Drawn in lanes under the plot, with the strand as chevrons."],
            ["recombination", "{ pos, rate }[]", "", "cM/Mb, drawn behind the points on its own axis."],
            ["threshold", "number", "5e-8", "The genome-wide line."],
            ["focusBelow", "number", "1e-4", "Only variants below it take the pointer, so the noise is not in the way."],
            ["height / legend", "number, boolean", "280, true", ""],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Keyboard focus and the variant in focus."],
          ]}
        />
      </Section>
    </>
  )
}
