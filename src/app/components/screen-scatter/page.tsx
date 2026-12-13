"use client"

import * as React from "react"
import { ScreenScatter, type ScatterFocus } from "@/registry/nelumbo/ui/screen-scatter"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { GENES } from "./data"

const genes = GENES.map(([gene, x, y, fdr]) => ({ gene, x, y, fdr }))

export default function ScreenScatterPage() {
  const [focus, setFocus] = React.useState<ScatterFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 141" title="Screen Scatter">
        One screen in two conditions, gene by gene: what drops out without pressure on the horizontal axis, what drops out under it on the vertical,
        and the genes that matter only under treatment standing off the diagonal.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/screen-scatter`}</Code>
      </Section>

      <Section
        title="Control and T cells"
        description="Real: the MAGeCK-MLE result in the test data of MAGeCKFlute, a Pmel-1 T cell against B16 melanoma screen, beta in the control and under T cell pressure for 19,675 genes. Almost every gene sits on the diagonal; Jak1, Stat1 and the interferon receptors are enriched only under treatment, Cd274 and Psmb8 depleted. The file holds the hits and a sample of the rest."
      >
        <Preview className="block">
          <ScreenScatter genes={genes} xLabel="Control beta" yLabel="T cell beta" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.gene}: control ${focus.x.toFixed(2)}, T cell ${focus.y.toFixed(2)}, FDR ${focus.fdr != null ? focus.fdr.toPrecision(2) : "none"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ScreenScatter genes={[{ gene: "Jak1", x: 0.15, y: 6.7, fdr: 0 }, /* … */]} delta={0.5} xLabel="Control" yLabel="Treatment" />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["genes", "{ gene, x, y, fdr? }[]", "", "Selection score in each condition, and the FDR."],
            ["alpha / delta", "number, number", "0.05, 0.5", "A hit has FDR under alpha and sits at least delta from the diagonal."],
            ["labels", "number | string[]", "8", "Hits named: the strongest N, or these names."],
            ["colors / xLabel / yLabel", "{ up?, down? }, string, string", "blue, orange", "Hues for more and less selected under treatment, and the axis captions."],
            ["legend / pointSize / height", "boolean, number, number", "true, auto, 360", ""],
            ["selectable / onActiveChange / defaultSelected", "boolean, (gene | null) => void, string", "false", "Arrows walk the hits from the most depleted."],
          ]}
        />
      </Section>
    </>
  )
}
