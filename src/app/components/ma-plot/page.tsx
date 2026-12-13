"use client"

import * as React from "react"
import { MAPlot, type MAFocus } from "@/registry/nelumbo/ui/ma-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { RESULTS } from "./data"

export default function MAPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 95" title="MA Plot">
        A differential expression result as DESeq2 and edgeR draw it: each gene&apos;s fold change against its mean
        expression on a canvas, significant genes up and down in full color over the rest, the most significant named
        in pills that never overlap, and focus on a gene.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/ma-plot`}</Code>
      </Section>

      <Section
        title="Hypoxia against normoxia"
        description="12,000 genes (simulated, illustrative). Genes with an adjusted p below alpha are colored, up in red and down in blue, the most significant drawn on top; low counts fan out, as they do in every MA plot, and the most significant are named. Pointing at a gene rings and names it."
      >
        <Preview className="block">
          <MAPlot genes={RESULTS} />
        </Preview>
      </Section>

      <Section
        title="Fold change threshold"
        description="lfcThreshold draws dotted lines at that log2 fold change, which a gene must also pass to be colored; yLimit fixes the axis, and a gene past it is a triangle at the edge. labels can also name the genes you choose."
      >
        <Preview className="block">
          <MAPlot genes={RESULTS} lfcThreshold={1} yLimit={3} labels={["VEGFA", "CA9", "BNIP3", "MKI67", "TOP2A", "E2F1"]} height={300} />
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the significant genes by mean expression, Escape clears, a click keeps one. The readout follows the pointer."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["genes", "MAGene[]", "", "gene, mean (baseMean), lfc (log2 fold change), padj."],
            ["alpha / lfcThreshold", "number, number", "0.05, 0", "What is significant; the threshold also draws dotted lines."],
            ["labels", "number | string[]", "8", "Name the most significant N genes, or these."],
            ["yLimit", "number", "from the data, ≥ 2", "The fold change axis; genes past it are triangles at the edge."],
            ["colors", "{ up, down }", "red, blue", "Accent roles for each direction."],
            ["xLabel / yLabel", "string, string", '"Mean of normalized counts", "log2 fold change"', "Axis names."],
            ["legend / pointSize / height", "boolean, number, number", "true, from the count, 360", "Chips counting up, down and the rest; point radius; height."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on a gene, with its call: up, down or none."],
            ["defaultSelected", "string", "", "The gene lit at first."],
            ["Helpers", "maCall", "", "Up, down or not significant, for one gene."],
          ]}
        />
      </Section>
    </>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<MAFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={`${focus.lfc > 0 ? "+" : ""}${focus.lfc.toFixed(2)}`}
          unit="log2 FC"
          label={<i>{focus.gene}</i>}
          detail={
            <span className="type-body-sm text-muted-foreground">
              {(2 ** Math.abs(focus.lfc)).toFixed(1)}× {focus.lfc > 0 ? "higher" : "lower"} in hypoxia, mean {Math.round(focus.mean).toLocaleString("en-US")} counts,{" "}
              {focus.padj != null && focus.padj < 0.001 ? "adjusted p < 0.001" : `adjusted p ${focus.padj?.toFixed(3)}`}
            </span>
          }
        />
      ) : (
        <ChartReadout value="12,000" unit="genes" label="Hypoxia against normoxia" />
      )}
      <MAPlot genes={RESULTS} selectable defaultSelected="CA9" onActiveChange={setFocus} labels={4} legend={false} height={300} aria-label="MA plot, hypoxia against normoxia" />
    </div>
  )
}
