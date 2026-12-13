"use client"

import * as React from "react"
import { GuidePlot, type GuideFocus } from "@/registry/nelumbo/ui/guide-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { GENES } from "./data"

const genes = GENES.map((g) => ({ gene: g.gene, fdr: g.fdr, guides: g.guides.map(([id, lfc]) => ({ id, lfc })) }))

export default function GuidePlotPage() {
  const [focus, setFocus] = React.useState<GuideFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 142" title="Guide Plot">
        The guides behind each gene of a CRISPR screen on one fold change axis: a gene whose guides agree is a hit worth chasing, one resting on a
        single guide is not.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/guide-plot`}</Code>
      </Section>

      <Section
        title="Four guides a gene"
        description="Real: the guide-level result in the test data of MAGeCKFlute, a Pmel-1 T cell against B16 melanoma screen: twelve enriched hits and three genes with no effect, every guide with its sequence and log2 fold change. Point at a guide, or focus the plot and use the arrows: left and right between a gene's guides, up and down between genes."
      >
        <Preview className="block">
          <GuidePlot genes={genes} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.gene} ${focus.guide}: ${focus.lfc > 0 ? "+" : ""}${focus.lfc.toFixed(2)} (gene mean ${focus.mean.toFixed(2)})` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<GuidePlot genes={[{ gene: "Jak1", fdr: 0.0003, guides: [{ id: "CGATGCCATTCGAATGACAG", lfc: 9.08 }, /* … */] }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["genes", "{ gene, fdr?, guides: { id?, lfc }[] }[]", "", "One row per gene, in the order given."],
            ["alpha", "number", "0.05", "FDR below which a gene is colored as a hit."],
            ["colors / label / rowHeight", "{ up?, down? }, string, number", "blue, orange, \"log2 fold change\", 34", ""],
            ["selectable / onActiveChange", "boolean, (guide | null) => void", "false", "Arrows walk the guides and genes."],
          ]}
        />
      </Section>
    </>
  )
}
