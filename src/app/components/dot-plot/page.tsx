"use client"

import * as React from "react"
import { DotPlot, dotStats, type DotFocus } from "@/registry/nelumbo/ui/dot-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CELL_GROUPS, CELL_TYPES, EXPRESSION, GENE_SETS, MARKERS } from "./data"

const GROUPS = CELL_TYPES.map(([t]) => t)
const STATS = dotStats(CELL_GROUPS, EXPRESSION)

export default function DotPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 94" title="Dot Plot">
        Marker genes across cell types, the way single-cell clusters are named: each dot&apos;s size is the share of
        cells expressing a gene and its color the mean expression, rows on pale tracks, sets of genes named over the
        columns, and focus on a dot.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/dot-plot`}</Code>
      </Section>

      <Section
        title="Markers by cell type"
        description="Fourteen marker genes in 2,700 blood cells of nine types (simulated, illustrative). dotStats turns per-cell values into each type's share expressing and mean; each gene's ramp runs to its own highest type, so a weak marker still reads. Pointing at a dot names both."
      >
        <Preview className="block">
          <DotPlot groups={GROUPS} genes={MARKERS} stats={STATS} geneGroups={GENE_SETS} valueLabel="Mean expression, log1p" />
        </Preview>
      </Section>

      <Section
        title="One scale"
        description={`scale="none" shares one ramp across genes, so the most expressed genes stand out over the rest, and color picks the ramp's hue.`}
      >
        <Preview className="block">
          <div className="max-w-xl">
            <DotPlot groups={GROUPS.slice(4)} genes={["MS4A1", "CD79A", "LYZ", "CD14", "FCGR3A", "FCER1A", "PPBP"]} stats={STATS} scale="none" color="purple" valueLabel="Mean expression, log1p" />
          </div>
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: the arrows move a dot, Home and End go along the row, Escape clears. onActiveChange gets the share, the mean and the scaled value."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["groups / genes", "string[], string[]", "", "Rows and columns, in order."],
            ["stats", "DotStat[]", "", "group, gene, pct (share above zero, 0 to 1) and mean; dotStats makes them from per-cell values."],
            ["geneGroups", "{ label, genes }[]", "", "Sets of genes named over the columns with rounded brackets."],
            ["scale", '"gene" | "none"', '"gene"', "Each gene's ramp to its own highest group, or one ramp for all."],
            ["color / valueLabel", "accent role, string", 'blue, "Mean expression"', "The ramp's hue and the legend's name for it."],
            ["minPct", "number", "0.01", "Dots below this share are not drawn."],
            ["cellSize / italic / legend", "number, boolean, boolean", "from the width (22 to 40), true, true", "Cell side in px; gene names in italics; the size and color legend."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on a dot: group, gene, pct, mean and the scaled value."],
            ["defaultSelected", "[group, gene]", "", "The dot lit at first."],
            ["Helpers", "dotStats", "", "Share above zero and mean per group and gene, from one label per cell and values per gene."],
          ]}
        />
      </Section>
    </>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<DotFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={`${Math.round(focus.pct * 100)}%`}
          unit="of cells"
          label={
            <>
              {focus.group}, <i>{focus.gene}</i>
            </>
          }
          detail={<span className="type-body-sm text-muted-foreground">Mean {focus.mean.toFixed(2)}, {Math.round(focus.scaled * 100)}% of the gene&apos;s highest type</span>}
        />
      ) : (
        <ChartReadout value="14" unit="markers" label="9 cell types" />
      )}
      <DotPlot groups={GROUPS} genes={MARKERS} stats={STATS} geneGroups={GENE_SETS} selectable defaultSelected={["NK", "GNLY"]} onActiveChange={setFocus} legend={false} aria-label="Marker genes in nine blood cell types" />
    </div>
  )
}
