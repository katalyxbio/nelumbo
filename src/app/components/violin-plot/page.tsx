"use client"

import * as React from "react"
import { ViolinPlot, formatP, mannWhitney, type ViolinFocus } from "@/registry/nelumbo/ui/violin-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/registry/nelumbo/ui/toggle-group"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { EXPRESSION, GENES, ISG15, VEGFA } from "./data"

const vs = (a: number, b: number) => ({ from: VEGFA[a].name, to: VEGFA[b].name, label: formatP(mannWhitney(VEGFA[a].values, VEGFA[b].values).p) })
const COMPARISONS = [vs(0, 1), vs(0, 2), vs(2, 3)]

export default function ViolinPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 93" title="Violin Plot">
        A value&apos;s distribution in each group, the way expression is compared across cell types or conditions:
        smooth violins with the middle half and median inside, or boxes with whiskers, replicates as jittered points,
        two conditions side by side or as the halves of one violin, brackets with p-values, and focus on a group.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/violin-plot`}</Code>
      </Section>

      <Section
        title="Expression by cell type"
        description="A marker gene across seven blood cell types (simulated, illustrative). Most cells that do not express a gene read zero, which is the flat base of a violin; the slim pill inside is the middle half, the dot its median. Pointing at a cell type names its median."
      >
        <Preview className="block">
          <ExpressionDemo />
        </Preview>
      </Section>

      <Section
        title="Box plot with replicates"
        description={`kind="box" for a handful of bulk replicates, each drawn as a point. comparisons draw brackets between groups with your label; mannWhitney gives a two-sided p-value and formatP writes it.`}
      >
        <Preview className="block">
          <div className="max-w-xl">
            <ViolinPlot groups={VEGFA} kind="box" valueLabel="VEGFA, normalized counts (k)" comparisons={COMPARISONS} colors={{ Normoxia: "cyan", "Hypoxia 6 h": "orange", "Hypoxia 24 h": "red", "24 h + HIF inhibitor": "purple" }} height={260} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Two conditions, split"
        description="Groups with a series sit side by side; with split and two series they are the two halves of one violin, so the shift between healthy donors and patients reads in each cell type. Pointing at a chip lights its condition everywhere."
      >
        <Preview className="block">
          <ViolinPlot groups={ISG15} split colors={{ Healthy: "cyan", "COVID-19": "red" }} valueLabel="ISG15, log1p" height={260} />
        </Preview>
      </Section>

      <Section title="Violin and box" description={`kind="both" puts a box in each violin, and kind="box" without points marks the values past the whiskers.`}>
        <Preview className="block">
          <div className="grid gap-10 lg:grid-cols-2">
            <ViolinPlot groups={EXPRESSION.LYZ.slice(4)} kind="both" valueLabel="LYZ, log1p" height={220} />
            <ViolinPlot groups={EXPRESSION.LYZ.slice(4)} kind="box" valueLabel="LYZ, log1p" height={220} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the groups, Escape clears, and a click keeps one lit. onActiveChange gets the group's summary."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["groups", "ViolinGroup[]", "", "name, values, and series for a second level within a group."],
            ["kind", '"violin" | "box" | "both"', '"violin"', "A density with the middle half inside, a box with whiskers to 1.5 × IQR, or both."],
            ["points", "boolean", "when every group has ≤ 60", "Values jittered inside the shape (400 a group at most)."],
            ["split", "boolean", "false", "With two series, draw them as the halves of one violin."],
            ["colors", "Record<series or group, accent role>", "the palette", "Colors by series, or by group when there are none."],
            ["valueLabel / domain / format", "string, [number, number], (v) => string", "", "The value axis: its name, its range (from zero when all values are positive), its numbers."],
            ["scale / smoothing", '"width" | "area" | "count", number', '"width", 1', "Violin widths: the same at their widest, equal areas, or by group size; the bandwidth multiplier."],
            ["counts / legend", "boolean, boolean", "true, with series", "n under each group; chips for the series."],
            ["comparisons", "{ from, to, label }[]", "", "Brackets between groups, stacked so none overlap."],
            ["height", "number", "300", "Height of the plot area in px."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on a group: group, series, n, mean, quartiles, whiskers, share above zero."],
            ["defaultSelected", "string", "", 'The group, or "group|series", lit at first.'],
            ["Helpers", "summarize, kde, mannWhitney, formatP", "", "A summary, a Gaussian density, a two-sided rank-sum test, a p-value as text or stars."],
          ]}
        />
      </Section>
    </>
  )
}

function ExpressionDemo() {
  const [gene, setGene] = React.useState("NKG7")
  return (
    <div className="grid gap-6">
      <ToggleGroup type="single" value={gene} onValueChange={(v) => v && setGene(v)} aria-label="Gene" className="w-fit">
        {GENES.map((g) => (
          <ToggleGroupItem key={g} value={g}>
            <i>{g}</i>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ViolinPlot groups={EXPRESSION[gene]} valueLabel={`${gene}, log1p`} />
    </div>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<ViolinFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={focus.median.toFixed(2)}
          unit="median"
          label={focus.group}
          detail={
            <span className="type-body-sm text-muted-foreground">
              {Math.round(focus.above * 100)}% of {focus.n.toLocaleString("en-US")} cells express it, middle half {focus.q1.toFixed(2)} to {focus.q3.toFixed(2)}
            </span>
          }
        />
      ) : (
        <ChartReadout value="NKG7" label="7 cell types" />
      )}
      <ViolinPlot groups={EXPRESSION.NKG7} selectable defaultSelected="NK" onActiveChange={setFocus} valueLabel="NKG7, log1p" aria-label="NKG7 expression in seven blood cell types" />
    </div>
  )
}
