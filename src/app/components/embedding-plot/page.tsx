"use client"

import * as React from "react"
import { EmbeddingPlot, type EmbeddingFocus } from "@/registry/nelumbo/ui/embedding-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/registry/nelumbo/ui/toggle-group"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CELLS, EXPRESSION, GENES, PCA_SAMPLES } from "./data"

export default function EmbeddingPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 92" title="Embedding Plot">
        Cells or samples in two dimensions, a UMAP, t-SNE or PCA: thousands of points on a canvas, colored by
        cluster with pills at their centres and chips that hide and show them, or by a gene&apos;s expression with the
        highest on top, axes as named arrows, and focus on a group.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/embedding-plot`}</Code>
      </Section>

      <Section
        title="Clusters"
        description="2,700 blood cells (simulated, illustrative), laid out as a UMAP of PBMCs usually falls. Each cell type is named at its centre; the chips under the plot count them and hide or show them. Points are drawn in a shuffled order, so no cluster hides another, and pointing at a cell lights its cluster."
      >
        <Preview className="block">
          <EmbeddingPlot points={CELLS} />
        </Preview>
      </Section>

      <Section
        title="Expression"
        description="values colors each cell by a gene instead, on a ramp from the surface up one hue, with the highest drawn last so a marker's cells are never buried under the rest."
      >
        <Preview className="block">
          <ExpressionDemo />
        </Preview>
      </Section>

      <Section
        title="PCA"
        description="variance adds what each component explains to its axis. Twelve bulk samples, three treatments of four replicates; a larger pointSize suits a handful of points."
      >
        <Preview className="block">
          <div className="max-w-lg">
            <EmbeddingPlot points={PCA_SAMPLES} axes={["PC1", "PC2"]} variance={[0.48, 0.21]} pointSize={6} labels={false} colors={{ Control: "cyan", "Drug A": "orange", "Drug B": "purple" }} height={320} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the clusters, Escape clears, and a click keeps one lit. The readout follows the pointer."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["points", "EmbeddingPoint[]", "", "x, y, group, id."],
            ["values / valueLabel", "ArrayLike<number>, string", "", "One per point: color by these, highest on top, with a ramp in the legend."],
            ["color / colors", "accent role, Record<group, accent role>", "purple, the palette", "The ramp's hue; colors by group."],
            ["axes / variance", "[string, string], [number, number]", '["UMAP 1", "UMAP 2"]', "Axis names; the share each explains, for a PCA."],
            ["labels / legend", "boolean, boolean", "true by group, true", "Pills at each group's centre; chips with counts that hide and show groups, or the ramp."],
            ["pointSize / height", "number, number", "from the count (1.6 to 4.5), the width (≤ 520)", "Point radius and plot height in px."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on groups: group, count, share, and with values the mean and share expressing."],
            ["defaultSelected", "string", "", "The group lit at first."],
            ["Helpers", "groupCentroids", "", "Each group's median point and count."],
          ]}
        />
      </Section>
    </>
  )
}

function ExpressionDemo() {
  const [gene, setGene] = React.useState("CD3E")
  return (
    <div className="grid gap-6">
      <ToggleGroup type="single" value={gene} onValueChange={(v) => v && setGene(v)} aria-label="Gene" className="w-fit">
        {GENES.map((g) => (
          <ToggleGroupItem key={g} value={g}>
            <i>{g}</i>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <EmbeddingPlot points={CELLS} values={EXPRESSION[gene]} valueLabel={`${gene}, log1p`} />
    </div>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<EmbeddingFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={focus.count.toLocaleString("en-US")}
          unit="cells"
          label={focus.group}
          detail={<span className="type-body-sm text-muted-foreground">{Math.round(focus.share * 1000) / 10}% of all cells</span>}
        />
      ) : (
        <ChartReadout value={CELLS.length.toLocaleString("en-US")} unit="cells" label="9 cell types" />
      )}
      <EmbeddingPlot points={CELLS} selectable defaultSelected="NK" onActiveChange={setFocus} aria-label="UMAP of 2,700 blood cells" />
    </div>
  )
}
