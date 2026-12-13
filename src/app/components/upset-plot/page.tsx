"use client"

import * as React from "react"
import { UpsetPlot, type UpsetFocus } from "@/registry/nelumbo/ui/upset-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { METHOD_SETS, PEAK_SETS } from "./data"

export default function UpsetPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 97" title="Upset Plot">
        How several sets overlap, past where a Venn diagram is readable: a pill bar per intersection over a matrix of
        joined dots, set sizes growing to the left on pale tracks, sorting and a limit for the long tail, and focus on
        an intersection or a set.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/upset-plot`}</Code>
      </Section>

      <Section
        title="Five methods, one experiment"
        description="The genes five differential expression methods call (simulated, illustrative). Each column counts the genes found by exactly those methods; the three bulk methods agree on a large core, the single-cell tests on their own share. Pointing at a method lights every column that includes it."
      >
        <Preview className="block">
          <UpsetPlot sets={METHOD_SETS} unit="genes" limit={16} />
        </Preview>
      </Section>

      <Section
        title="By degree"
        description={`sort="degree" orders the columns by how many sets they join, so the marks found alone come first and the regions every assay agrees on last. Peaks from four assays; color sets the bars' hue.`}
      >
        <Preview className="block">
          <div className="max-w-2xl">
            <UpsetPlot sets={PEAK_SETS} unit="peaks" sort="degree" color="purple" height={140} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the intersections, Escape clears, a click keeps one. The readout follows the pointer."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["sets", "{ name, items }[]", "", "Sets of items; the intersections are computed from them."],
            ["intersections / setSizes", "{ sets, size }[], Record<name, number>", "", "Or counts you already have."],
            ["sort / limit / minSize", '"size" | "degree", number, number', '"size", 20, 1', "Column order, at most this many, none smaller."],
            ["color / unit", "accent role, string", 'blue, "items"', "The bars' hue; what the items are."],
            ["height", "number", "180", "Height of the intersection bars in px."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on an intersection: its sets, size and share."],
            ["Helpers", "upsetIntersections", "", "Exclusive intersections of sets of items."],
          ]}
        />
      </Section>
    </>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<UpsetFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={focus.size.toLocaleString("en-US")}
          unit="genes"
          label={focus.sets.length === 1 ? `${focus.sets[0]} only` : focus.sets.join(", ")}
          detail={<span className="type-body-sm text-muted-foreground">{Math.round(focus.share * 1000) / 10}% of all genes called</span>}
        />
      ) : (
        <ChartReadout value="5" unit="methods" label="Point at an intersection" />
      )}
      <UpsetPlot sets={METHOD_SETS} unit="genes" limit={12} selectable onActiveChange={setFocus} height={140} aria-label="Genes called by five methods" />
    </div>
  )
}
