"use client"

import * as React from "react"
import { CoveragePlot, type CoverageFocus } from "@/registry/nelumbo/ui/coverage-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { DEPTH, HISTOGRAM, LENGTH, WINDOW } from "./data"

export default function CoveragePlotPage() {
  const [focus, setFocus] = React.useState<CoverageFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 184" title="Coverage Plot">
        Read depth along a genome, with gaps marked, and beside it how much of the genome is covered at least each depth.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/coverage-plot`}</Code>
      </Section>

      <Section
        title="A K-12 strain against MG1655"
        description="Real: SRR1770413 (E. coli K-12, MiSeq, 643,253 pairs) aligned here with minimap2 to the MG1655 reference and counted with samtools depth. Depth sits near its 58× mean all the way round, and 99.3% of bases have 10× or more. The two red stretches, 10.7 kb near 0.28 Mb and 18.3 kb near 2.11 Mb, have no reads at all: DNA the reference has and this strain apparently lacks. Point at the track; focus it and use the arrows (Shift for ten)."
      >
        <Preview className="block">
          <CoveragePlot length={LENGTH} window={WINDOW} depth={DEPTH} histogram={HISTOGRAM} name="MG1655" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${(focus.start / 1e6).toFixed(3)} to ${(focus.end / 1e6).toFixed(3)} Mb: ${focus.depth.toFixed(1)}×` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="The track alone" description="Real: the same depth without the breadth curve, in green.">
        <Preview className="block">
          <CoveragePlot length={LENGTH} window={WINDOW} depth={DEPTH} color="green" height={140} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<CoveragePlot length={4641652} window={4000} depth={means} histogram={bases} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">breadth(histogram, depth) gives the share of bases at that depth or more.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["length", "number", "", "Length of the sequence in bases."],
            ["window", "number", "", "Bases per window."],
            ["depth", "number[]", "", "Mean depth of each window, in order."],
            ["histogram", "number[]", "", "Bases at each depth; adds the breadth curve beside the track."],
            ["thresholds", "number[]", "[10, 30]", "Depths marked on the breadth curve."],
            ["low", "number", "5", "Windows below this depth are marked in red."],
            ["name", "string", "", "Name of the sequence, for the axis."],
            ["color", "Color", '"blue"', "The track's colour."],
            ["height", "number", "220", "Plot height in pixels."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the windows."],
            ["onActiveChange", "(focus) => void", "", "The window in focus with its start, end and depth, or null."],
          ]}
        />
      </Section>
    </>
  )
}
