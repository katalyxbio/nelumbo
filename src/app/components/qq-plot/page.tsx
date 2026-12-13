"use client"

import * as React from "react"
import { QQPlot } from "@/registry/nelumbo/ui/qq-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CORRECTED, NULL_P, UNCORRECTED } from "./data"

export default function QQPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 100" title="QQ Plot">
        Observed against expected p-values, the check beside every Manhattan plot: thinned to what can be seen, the 95%
        band of the expected order statistics around the diagonal, and the genomic inflation factor λ beside each
        series.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/qq-plot`}</Code>
      </Section>

      <Section
        title="Before and after correcting for ancestry"
        description="The same simulated study twice: without principal components the whole curve lifts off the diagonal (λ well above 1), with them it follows the band until the true loci break away at the top. 120,000 tests each, thinned to a few hundred points."
      >
        <Preview className="block">
          <div className="max-w-lg">
            <QQPlot series={[{ name: "Uncorrected", p: UNCORRECTED, color: "orange" }, { name: "PCs 1 to 10", p: CORRECTED, color: "blue" }]} />
          </div>
        </Preview>
      </Section>

      <Section title="No signal" description="50,000 p-values drawn uniformly: they stay in the band and λ is close to 1.">
        <Preview className="block">
          <div className="max-w-sm">
            <QQPlot p={NULL_P} />
          </div>
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["p", "ArrayLike<number>", "", "One set of p-values."],
            ["series", "{ name, p, color }[]", "", "Or several sharing the plot, each with its λ."],
            ["band", "boolean", "true", "The 95% band of the expected order statistics."],
            ["yMax / height", "number, number", "from the data, the width (≤ 360)", "The axis's top (past it, triangles); height in px."],
            ["onActiveChange", "(focus | null) => void", "", "The point under the pointer: series, rank, p, expected p."],
            ["Helpers", "genomicInflation", "", "λ: the median χ² over 0.455."],
          ]}
        />
      </Section>
    </>
  )
}
