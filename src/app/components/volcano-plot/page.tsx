"use client"

import * as React from "react"
import { VolcanoPlot, type VolcanoFocus } from "@/registry/nelumbo/ui/volcano-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { RESULTS } from "./data"

export default function VolcanoPlotPage() {
  const [focus, setFocus] = React.useState<VolcanoFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 117" title="Volcano Plot">
        A differential expression result with fold change across and the strength of the evidence up: genes past both thresholds in colour, the
        strongest named.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/volcano-plot`}</Code>
      </Section>

      <Section
        title="Hypoxia against normoxia"
        description="Simulated: a DESeq2-style result for 12,000 genes, adjusted p below 0.05 and at least a twofold change counted. Point at a gene, or focus the plot and use the arrows to walk the significant genes by fold change."
      >
        <Preview className="block">
          <VolcanoPlot genes={RESULTS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.gene}: log2 fold change ${focus.lfc.toFixed(2)}, adjusted p ${focus.padj?.toExponential(2)} (${focus.call === "none" ? "not significant" : focus.call})` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Raw p-values, chosen genes" description="by=&quot;pvalue&quot; draws and tests the raw p-value; labels names the genes given, here the glycolysis ones, with a stricter fold change.">
        <Preview className="block">
          <VolcanoPlot genes={RESULTS} by="pvalue" alpha={0.001} lfcThreshold={1.5} labels={["LDHA", "PGK1", "ENO1", "ALDOA", "HK2", "PFKFB3", "SLC2A1", "MKI67"]} colors={{ up: "orange", down: "cyan" }} height={320} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["genes", "{ gene, lfc, pvalue?, padj? }[]", "", "A DESeq2, edgeR or limma table."],
            ["alpha / lfcThreshold", "number, number", "0.05, 1", "Dotted lines at both; a gene must pass both."],
            ["by", "\"padj\" | \"pvalue\"", "\"padj\"", "Which p-value is drawn and tested."],
            ["labels", "number | string[]", "8", "The most significant N, or these genes."],
            ["xLimit / yLimit", "number", "from the data", "Genes past the top sit on the edge as triangles."],
            ["colors", "{ up?, down? }", "red, blue", ""],
            ["xLabel / yLabel / legend / pointSize / height", "", "", "As MA Plot."],
            ["selectable / onActiveChange / defaultSelected", "boolean, (gene | null) => void, string", "false", "Arrows walk the significant genes by fold change."],
            ["Helpers", "volcanoCall", "", "Up, down or not significant, for one gene."],
          ]}
        />
      </Section>
    </>
  )
}
