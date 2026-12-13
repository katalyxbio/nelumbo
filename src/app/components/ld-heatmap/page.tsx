"use client"

import * as React from "react"
import { LDHeatmap, type LDFocus } from "@/registry/nelumbo/ui/ld-heatmap"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BLOCKS, DPRIME, R2, VARIANTS } from "./data"

export default function LDHeatmapPage() {
  const [focus, setFocus] = React.useState<LDFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 102" title="LD Heatmap">
        Linkage disequilibrium between every pair of variants in a region, as Haploview draws it: a triangle of
        diamonds under the region&apos;s span, the dark triangles along its edge being the haplotype blocks that are
        inherited together.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/ld-heatmap`}</Code>
      </Section>

      <Section
        title="r²"
        description="Simulated: 36 variants over 160 kb in 1,000 phased haplotypes, computed with ldFromHaplotypes. The three called blocks are outlined; each variant is tied to its real position on the line above. Point at a diamond, or focus the triangle and use the arrows."
      >
        <Preview className="block">
          <LDHeatmap variants={VARIANTS} values={R2} blocks={BLOCKS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.a.id} and ${focus.b.id}, r² ${focus.value.toFixed(2)}, ${(focus.distance / 1000).toFixed(1)} kb apart` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="D′" description="The same haplotypes as D′ in blue: it stays high across blocks where r² is low, because it measures recombination and not how well one allele predicts the other.">
        <Preview className="block">
          <LDHeatmap variants={VARIANTS} values={DPRIME} metric="D′" color="blue" numbers={false} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["variants", "{ id, pos }[]", "", "In order along the region."],
            ["values", "number[][]", "", "n × n, symmetric, 0 to 1."],
            ["metric", "string", "\"r²\"", "What the values are, for the legend and the pill."],
            ["blocks", "[first, last][]", "", "Called blocks, outlined."],
            ["color", "Color", "\"red\"", "The ramp's hue."],
            ["numbers", "boolean", "true", "Values ×100 in the diamonds, when they are wide enough."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Keyboard focus and the pair in focus: a, b, value, distance."],
            ["Helpers", "ldFromHaplotypes", "", "r² and D′ from phased 0/1 haplotypes."],
          ]}
        />
      </Section>
    </>
  )
}
