"use client"

import * as React from "react"
import { BaseQualityPlot, type QualityFocus } from "@/registry/nelumbo/ui/base-quality-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { READ1, READ2 } from "./data"

const toPositions = (rows: [number, number, number, number, number, number][]) => rows.map(([mean, p10, q1, median, q3, p90]) => ({ mean, p10, q1, median, q3, p90 }))
const BOTH = [
  { name: "Read 1", positions: toPositions(READ1) },
  { name: "Read 2", positions: toPositions(READ2), color: "orange" as const },
]
const ONLY2 = [{ name: "Read 2", positions: toPositions(READ2), color: "orange" as const }]

export default function BaseQualityPlotPage() {
  const [focus, setFocus] = React.useState<QualityFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 181" title="Base Quality Plot">
        Phred quality along the read, as FastQC&apos;s per-base quality: each read&apos;s spread as soft bands, its median and mean as lines, over the good,
        reasonable and poor zones.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/base-quality-plot`}</Code>
      </Section>

      <Section
        title="A 2 × 301 bp MiSeq run"
        description="Real: SRR1770413, Escherichia coli K-12 on an Illumina MiSeq, all 643,253 read pairs read here (the percentiles match FastQC 0.12 wherever it does not bin positions). Both start at Q34 and hold Q38 for most of the read, then fall away: read 1's median drops below Q28 at 286 bp, read 2's at 213 bp, which is why long MiSeq reads are usually trimmed. Point at the plot; focus it and use the arrows (Shift for ten)."
      >
        <Preview className="block">
          <BaseQualityPlot reads={BOTH} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Position ${focus.position}: ${focus.values.map((v) => `${v.name} median Q${v.stats.median}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One read" description="Real: read 2 alone, shorter.">
        <Preview className="block">
          <BaseQualityPlot reads={ONLY2} height={180} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<BaseQualityPlot reads={[{ name: "Read 1", positions: qualityStats(counts) }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          qualityStats(counts) takes, for each position, how many reads have each quality score, and gives the mean and the 10th, 25th, 50th, 75th and 90th
          percentiles the way FastQC does.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["reads", "{ name, positions, color? }[]", "", "positions: { mean, p10, q1, median, q3, p90 } for each base."],
            ["zones", "[number, number]", "[20, 28]", "Where reasonable and good begin."],
            ["max", "number", "41", "Top of the quality axis."],
            ["height", "number", "260", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per read with where its median first falls out of the good zone."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the positions."],
            ["onActiveChange", "(focus) => void", "", "The position in focus with each read's values, or null."],
          ]}
        />
      </Section>
    </>
  )
}
