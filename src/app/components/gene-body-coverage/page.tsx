"use client"

import * as React from "react"
import { GeneBodyCoverage, type GeneBodyFocus } from "@/registry/nelumbo/ui/gene-body-coverage"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { SAMPLES } from "./data"

export default function GeneBodyCoveragePage() {
  const [focus, setFocus] = React.useState<GeneBodyFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 123" title="Gene Body Coverage">
        Read coverage from the 5′ to the 3′ end of genes, a line and a strip per sample, so a degraded library&apos;s 3′ bias stands out.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/gene-body-coverage`}</Code>
      </Section>

      <Section
        title="Intact against degraded"
        description="Simulated: RSeQC-style profiles for four fresh-frozen samples and four from fixed tissue, the more degraded ones piling up at the 3′ end; each row ends in its 3′/5′ ratio from threePrimeBias. Point at a line or a row, or focus the chart and use the arrows."
      >
        <Preview className="block">
          <GeneBodyCoverage samples={SAMPLES} colors={{ "RIN 9": "green", "RIN 4": "amber", "RIN 2": "red" }} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{focus ? `${focus.name}: 3′/5′ ratio ${focus.bias.toFixed(2)}` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="Lines only" description="strips={false} leaves the lines.">
        <Preview className="block">
          <GeneBodyCoverage samples={SAMPLES.slice(0, 5)} strips={false} height={180} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "{ name, coverage, group? }[]", "", "coverage over percentiles of the gene body, 5′ first (RSeQC gives 100)."],
            ["colors", "Record<group, Color>", "the family's hues in turn", "By group, or by sample when none."],
            ["strips", "boolean", "true", "A shaded row per sample under the lines."],
            ["height", "number", "220", "Of the lines; the strips add to it."],
            ["selectable / onActiveChange", "boolean, (sample & { bias } | null) => void", "false", "Arrows walk the samples."],
            ["Helpers", "threePrimeBias", "", "Mean coverage of the last fifth over the first."],
          ]}
        />
      </Section>
    </>
  )
}
