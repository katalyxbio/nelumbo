"use client"

import * as React from "react"
import { ScreenRankPlot, type ScreenFocus } from "@/registry/nelumbo/ui/screen-rank-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { GENES, TOTAL } from "./data"

const genes = GENES.map(([gene, lfc, fdr, rank]) => ({ gene, lfc, fdr, rank }))

export default function ScreenRankPlotPage() {
  const [focus, setFocus] = React.useState<ScreenFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 140" title="Screen Rank Plot">
        A pooled CRISPR screen as one ranked line: every gene from the most depleted to the most enriched, its fold change on the right, and the
        few hits that matter named where they stand.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/screen-rank-plot`}</Code>
      </Section>

      <Section
        title="T cell killing screen"
        description="Real: MAGeCK's gene summary from the test data of MAGeCKFlute, a Pmel-1 T cell against B16 melanoma screen of 19,326 mouse genes. Loss of Jak1, Stat1, Ifngr1 and Ifngr2 protects the tumor cells (enriched); loss of Cd274 and Psmb8 sensitizes them (depleted). The file holds the hits and a sample of the rest, each with its true rank. Point at a gene, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <ScreenRankPlot genes={genes} total={TOTAL} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.gene}: rank ${focus.rank.toLocaleString("en-US")}, log2 fold change ${focus.lfc.toFixed(2)}, FDR ${focus.fdr != null ? focus.fdr.toPrecision(2) : "none"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ScreenRankPlot genes={[{ gene: "Jak1", lfc: 10.7, fdr: 0.0003 }, /* … */]} alpha={0.05} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">Without a rank, genes are ranked by their fold change. Give each its true rank and the total to show a thinned screen at full length.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["genes", "{ gene, lfc, fdr?, rank? }[]", "", "One entry per gene; fdr is the FDR on its own side."],
            ["alpha", "number", "0.05", "FDR below which a gene is a hit."],
            ["total", "number", "genes.length", "Genes in the whole screen, when genes is a thinned view."],
            ["labels", "number | string[]", "10", "Hits named: the strongest N split across both ends, or these names."],
            ["yLimit / colors / xLabel / yLabel", "number, { up?, down? }, string, string", "from data", "Axis reach, enriched and depleted hues, captions."],
            ["legend / pointSize / height", "boolean, number, number", "true, auto, 360", ""],
            ["selectable / onActiveChange / defaultSelected", "boolean, (gene | null) => void, string", "false", "Arrows walk the hits from the most depleted."],
          ]}
        />
      </Section>
    </>
  )
}
