"use client"

import * as React from "react"
import { AlleleBalancePlot, type BalanceFocus } from "@/registry/nelumbo/ui/allele-balance-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CALLS } from "./data"

const ALL = CALLS.map(([alt, ref, hom, confirmed]) => ({ alt, ref, hom: hom === 1, confirmed: confirmed === 1 }))
const HETS = ALL.filter((c) => !c.hom)

export default function AlleleBalancePlotPage() {
  const [focus, setFocus] = React.useState<BalanceFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 185" title="Allele Balance Plot">
        The share of reads that carry the alternate allele at each variant call, het calls around one half and hom-alt calls near one, over what sampling alone
        would give.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/allele-balance-plot`}</Code>
      </Section>

      <Section
        title="One genome, called here"
        description="Real: NA12878 (a CEU woman from 1000 Genomes) over 3 Mb of chromosome 21 at about 35× from a NovaSeq run, called here with bcftools with no filtering and kept inside the Genome in a Bottle high-confidence regions: 5,304 het and hom-alt calls. Het calls sit around 0.5 as tightly as read sampling allows (the dashed curve is the binomial the same depths would give), hom-alt calls near 1. 5,288 calls are in GIAB's benchmark; the 16 that are not are the dots under the axis, one per call. Point at the plot; focus it and use the arrows."
      >
        <Preview className="block">
          <AlleleBalancePlot calls={ALL} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.from.toFixed(2)} to ${focus.to.toFixed(2)}: ${focus.het} het, ${focus.hom} hom-alt` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Het calls only" description="Real: the same het calls without the hom-alt ones, with a narrower flag window.">
        <Preview className="block">
          <AlleleBalancePlot calls={HETS} window={[0.3, 0.7]} height={200} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<AlleleBalancePlot calls={[{ alt: 14, ref: 16, hom: false, confirmed: true }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          alleleBalance(call) is the alt fraction of one call; binomialBalance(depths, p, bins) is the histogram the same depths would give if every call drew
          its reads from an allele at p.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["calls", "{ alt, ref, hom?, confirmed? }[]", "", "Reads for each allele; confirmed false marks a call a truth set does not hold."],
            ["bins", "number", "50", "Bins across 0 to 1."],
            ["window", "[number, number]", "[0.25, 0.75]", "Het calls outside it are counted in the pill."],
            ["expected", "boolean", "true", "Draw the binomial expectation."],
            ["height", "number", "260", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per genotype class."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the bins."],
            ["onActiveChange", "(focus) => void", "", "The bin in focus with its het, hom-alt and expected counts, or null."],
          ]}
        />
      </Section>
    </>
  )
}
