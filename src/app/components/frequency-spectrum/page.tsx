"use client"

import * as React from "react"
import { FrequencySpectrum, type SpectrumFocus } from "@/registry/nelumbo/ui/frequency-spectrum"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { FOLDED, LOF, MISSENSE, N, N_SMALL, SYNONYMOUS } from "./data"

export default function FrequencySpectrumPage() {
  const [focus, setFocus] = React.useState<SpectrumFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 105" title="Frequency Spectrum">
        The site frequency spectrum: how many variants are carried once, twice and so on, binned on a log scale past
        the first classes, against what a neutral population of constant size would give, with Tajima&apos;s D for each
        series.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/frequency-spectrum`}</Code>
      </Section>

      <Section
        title="By kind of variant"
        description="Simulated: exome variants in 100 people from a growing population. Every class has more singletons than the neutral dots, and the more damaging the change, the more of its sites are rare: selection removes them before they spread. Point at a class, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <FrequencySpectrum
            n={N}
            series={[
              { name: "Synonymous", sfs: SYNONYMOUS, color: "blue" },
              { name: "Missense", sfs: MISSENSE, color: "orange" },
              { name: "Loss of function", sfs: LOF, color: "red" },
            ]}
            selectable
            onActiveChange={setFocus}
          />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.label}: ${focus.values.map((v) => `${v.name} ${v.sites.toLocaleString("en-US")} sites`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section
        title="Folded, every class"
        description="Without an outgroup the ancestral allele is unknown, so the spectrum counts the minor allele and stops at half the sample. Here 3,000 sites in 10 people from a constant population, built with siteFrequencySpectrum: the bars follow the neutral dots and D is close to 0."
      >
        <Preview className="block">
          <div className="max-w-xl">
            <FrequencySpectrum n={N_SMALL} folded series={[{ name: "Neutral sites", sfs: FOLDED, color: "green" }]} height={200} />
          </div>
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, sfs, color? }[]", "", "sfs[i] is the number of sites carried i times (sfs[0] ignored)."],
            ["n", "number", "", "Chromosomes sampled."],
            ["folded", "boolean", "false", "Minor allele counts, up to n / 2."],
            ["scale", "\"share\" | \"count\"", "\"share\"", "Each series' share of its sites, or raw counts."],
            ["exact", "number", "20", "Classes shown one by one up to this many; binned on a log scale past it."],
            ["neutral", "boolean", "true", "The constant-size neutral expectation, as dots (shares only)."],
            ["height / legend", "number, boolean", "260, true", "The legend names each series with its sites and Tajima's D."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Keyboard focus and the class in focus, with each series' sites and share."],
            ["Helpers", "siteFrequencySpectrum, tajimasD", "", "A spectrum from allele counts; Tajima's D from a spectrum."],
          ]}
        />
      </Section>
    </>
  )
}
