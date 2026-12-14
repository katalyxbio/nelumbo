"use client"

import * as React from "react"
import { GcContentPlot, type GcFocus } from "@/registry/nelumbo/ui/gc-content-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { GENOME_GC, READ1_GC, READ2_GC } from "./data"

const BOTH = [
  { name: "Read 1", counts: READ1_GC },
  { name: "Read 2", counts: READ2_GC, color: "orange" as const },
]

export default function GcContentPlotPage() {
  const [focus, setFocus] = React.useState<GcFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 182" title="GC Content Plot">
        How many reads have each GC content, against the normal curve a clean library of one genome would give, with how far each set strays from it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/gc-content-plot`}</Code>
      </Section>

      <Section
        title="E. coli on a MiSeq"
        description="Real: FastQC 0.12's per-sequence GC content of SRR1770413 (E. coli K-12, 2 × 301 bp), run here. The curves are fitted by gcModel the way FastQC fits them, and give the same verdicts: read 1 strays 33% from its curve (FastQC fails it, past 30%), read 2 27% (a warning). A bacterial genome is not one normal curve, so this is a check that often flags clean data. Point at the plot or a chip; focus it and use the arrows."
      >
        <Preview className="block">
          <GcContentPlot series={BOTH} reference={GENOME_GC} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.gc}% GC: ${focus.values.map((v) => `${v.name} ${Math.round(v.count).toLocaleString("en-US")} reads`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Without the fit" description="Real: read 1 alone, the distribution only.">
        <Preview className="block">
          <GcContentPlot series={[{ name: "Read 1", counts: READ1_GC }]} theory={false} height={180} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<GcContentPlot series={[{ name: "Read 1", counts }]} reference={50.8} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          gcModel(counts) fits the normal curve as FastQC does and gives its centre, spread, the expected count at each percentage and the deviation.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, counts, color? }[]", "", "counts: reads at each GC percent, 0 to 100."],
            ["reference", "number", "", "The genome's GC percent, drawn as a rule."],
            ["theory", "boolean", "true", "Draw each set's fitted normal and its deviation pill."],
            ["warn", "number", "0.15", "Deviation past which a set is a warning."],
            ["fail", "number", "0.3", "Deviation past which a set fails."],
            ["height", "number", "260", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per set with its centre and spread."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the percentages."],
            ["onActiveChange", "(focus) => void", "", "The GC percent in focus with each set's count and expected count, or null."],
          ]}
        />
      </Section>
    </>
  )
}
