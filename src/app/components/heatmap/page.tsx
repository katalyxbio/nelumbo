"use client"

import * as React from "react"
import { Heatmap, zScoreRows, type HeatmapAnnotation, type HeatmapFocus } from "@/registry/nelumbo/ui/heatmap"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CONDITION, EXPRESSION, GENE_NAMES, SAMPLES, SEX, sampleCorrelation } from "./data"

const ANNOTATIONS: HeatmapAnnotation[] = [
  { name: "Condition", values: CONDITION, colors: { Normoxia: "cyan", Hypoxia: "purple" } },
  { name: "Sex", values: SEX, colors: { Female: "amber", Male: "green" } },
]
const CORRELATION = sampleCorrelation(zScoreRows(EXPRESSION))

export default function HeatmapPage() {
  return (
    <>
      <PageHeader eyebrow="Component 91" title="Heatmap">
        A matrix as rounded tiles: expression as row z-scores on a blue to red scale through the surface, hierarchical
        clustering with dendrograms in rounded elbows, clusters split apart with colored bars, annotation bands over
        the columns, a legend, and keyboard focus on cells.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/heatmap`}</Code>
      </Section>

      <Section
        title="Expression"
        description="24 genes in eight samples (simulated, illustrative): four in normoxia, four after a day at 1% oxygen, from donors of both sexes. Each row is z-scored, so a gene's pattern shows whatever its level; clustering on correlation pulls the hypoxia genes, the proliferation genes and the sex-linked genes into blocks of their own. Zero is the surface, so the scale reads the same in both themes."
      >
        <Preview className="block">
          <Heatmap rows={GENE_NAMES} columns={SAMPLES} values={EXPRESSION} cluster annotations={ANNOTATIONS} italicRows />
        </Preview>
      </Section>

      <Section
        title="Clusters"
        description="rowSplit and columnSplit cut the dendrograms into that many clusters and open a gap between them, each named by a colored bar. Here the samples split by condition, and the genes into what hypoxia raises, what it lowers, and what follows sex."
      >
        <Preview className="block">
          <Heatmap rows={GENE_NAMES} columns={SAMPLES} values={EXPRESSION} cluster rowSplit={4} columnSplit={2} annotations={ANNOTATIONS} italicRows />
        </Preview>
      </Section>

      <Section
        title="Values as given"
        description='palette="sequential" runs from the surface up one hue, for values that start at zero, here log2 counts per million without scaling. Without clustering, rows and columns keep their order.'
      >
        <Preview className="block">
          <Heatmap rows={GENE_NAMES} columns={SAMPLES} values={EXPRESSION} palette="sequential" color="purple" legend="log2 CPM" annotations={ANNOTATIONS.slice(0, 1)} italicRows cellHeight={14} />
        </Preview>
      </Section>

      <Section
        title="Correlation matrix"
        description='The samples against each other: Pearson correlation of their z-scored profiles, scale="none" with limit 1, clustered both ways. Hypoxia and normoxia form the two blocks.'
      >
        <Preview className="block">
          <div className="max-w-md">
            <Heatmap rows={SAMPLES} columns={SAMPLES} values={CORRELATION} scale="none" limit={1} cluster legend="Pearson's r" cellHeight={28} annotations={ANNOTATIONS} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the matrix one keyboard stop: arrows move a cell, Home and End go along the row, Escape clears. The row and column of the cell light up, and the readout follows the pointer."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["rows / columns / values", "string[], string[], number[][]", "", "values[row][column]."],
            ["scale", '"row" | "none"', '"row" when diverging', "Row z-scores, as expression heatmaps are drawn."],
            ["palette", '"diverging" | "sequential"', '"diverging"', "Blue to red through the surface, or the surface up one hue."],
            ["color / center / limit", "accent role, number, number", "purple, 0, the data's", "The sequential hue; where the diverging scale is the surface; the value that is full color."],
            ["cluster", "boolean | { rows, columns }", "false", "Order by hierarchical clustering and draw the dendrograms."],
            ["distance / linkage", '"correlation" | "euclidean", "average" | "complete" | "single"', '"correlation", "average"', "How clusters are joined."],
            ["rowSplit / columnSplit", "number", "", "Cut a dendrogram into that many clusters, with gaps and colored bars."],
            ["annotations", "HeatmapAnnotation[]", "", "name, values (one per column), colors: bands of tiles over the columns, with a key."],
            ["legend", "string", '"Row z-score" when scaled', "What the scale means."],
            ["cellHeight / italicRows", "number, boolean", "16, false", "A tile's height; row names in italic, as gene symbols are written."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on cells: row, column, value, raw, clusters."],
            ["Helpers", "hclust, cutTree, zScoreRows, pearson, euclidean, HeatmapLegend", "", "Clustering and scaling for your own use."],
          ]}
        />
      </Section>
    </>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<HeatmapFocus | null>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={focus.raw.toFixed(1)}
          unit="log2 CPM"
          label={
            <>
              <i>{focus.rowName}</i> in {focus.columnName}, {CONDITION[focus.column].toLowerCase()}
            </>
          }
          detail={
            <span className="type-body-sm text-muted-foreground">
              z-score {focus.value >= 0 ? "+" : ""}
              {focus.value.toFixed(2)} for this gene{focus.rowCluster ? `, cluster ${focus.rowCluster}` : ""}
            </span>
          }
        />
      ) : (
        <ChartReadout value={GENE_NAMES.length} unit="genes" label={`in ${SAMPLES.length} samples`} />
      )}
      <Heatmap
        rows={GENE_NAMES}
        columns={SAMPLES}
        values={EXPRESSION}
        cluster
        rowSplit={4}
        columnSplit={2}
        annotations={ANNOTATIONS}
        italicRows
        selectable
        defaultSelected={{ row: "CA9", column: "H2" }}
        onActiveChange={setFocus}
        aria-label="Expression heatmap, 24 genes in 8 samples"
      />
    </div>
  )
}
