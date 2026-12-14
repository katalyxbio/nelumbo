"use client"

import * as React from "react"
import { DuplicationPlot, type DuplicationFocus } from "@/registry/nelumbo/ui/duplication-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { READ1_DUP, READ2_DUP } from "./data"

const BOTH = [
  { name: "Read 1", ...READ1_DUP },
  { name: "Read 2", ...READ2_DUP, color: "orange" as const },
]

export default function DuplicationPlotPage() {
  const [focus, setFocus] = React.useState<DuplicationFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 183" title="Duplication Plot">
        How often the reads&apos; sequences recur, as FastQC&apos;s duplication levels: a bar per level and read set, and what would be left after
        deduplication.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/duplication-plot`}</Code>
      </Section>

      <Section
        title="A clean library with one jackpot"
        description="Real: FastQC 0.12's duplication levels for SRR1770413 (E. coli K-12, MiSeq), run here. Three quarters of the reads are unique and 85 to 86% would be left after deduplication, which passes. The 0.6% seen over a thousand times is a single sequence, an adapter dimer FastQC names as TruSeq adapter, index 2. Point at a level or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <DuplicationPlot series={BOTH} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Seen ${focus.level} times: ${focus.values.map((v) => `${v.name} ${v.percent.toFixed(2)}%`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One read set" description="Real: read 1 alone, shorter.">
        <Preview className="block">
          <DuplicationPlot series={[{ name: "Read 1", ...READ1_DUP }]} height={160} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<DuplicationPlot series={[{ name: "Read 1", percent, remaining: 0.85 }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          duplicationLevels(copies) takes how many times each distinct sequence was seen and gives each level&apos;s share of reads and the share left after
          deduplication. DUPLICATION_LEVELS holds FastQC&apos;s sixteen levels.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, percent, remaining?, color? }[]", "", "percent: share of all reads at each level; remaining: 0 to 1."],
            ["levels", "string[]", "DUPLICATION_LEVELS", "The levels' labels, in order."],
            ["warn", "number", "0.7", "Left after deduplication below this is a warning."],
            ["fail", "number", "0.5", "Below this it fails."],
            ["height", "number", "240", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per set with its share seen once."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the levels."],
            ["onActiveChange", "(focus) => void", "", "The level in focus with each set's share, or null."],
          ]}
        />
      </Section>
    </>
  )
}
