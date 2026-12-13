"use client"

import * as React from "react"
import { SampleQC } from "@/registry/nelumbo/ui/sample-qc"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { METRICS, SAMPLES } from "./data"

export default function SampleQCPage() {
  return (
    <>
      <PageHeader eyebrow="Component 98" title="Sample QC">
        Quality metrics for every sample of a sequencing run in one table: each value a pill bar on its column&apos;s
        scale beside its number, warn and fail thresholds as ticks, values past them in amber or red and said in
        words, each sample marked by its worst metric, and headers that sort.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/sample-qc`}</Code>
      </Section>

      <Section
        title="An RNA-seq run"
        description="Twelve libraries in three conditions (simulated, illustrative). Each metric has a floor or a ceiling: too few reads, too little mapped, too much duplication or rRNA, too few genes, a low RIN. H3 fails on most of them; N4 and R2 are worth a second look. The tick on each track is the threshold."
      >
        <Preview className="block">
          <SampleQC samples={SAMPLES} metrics={METRICS} colors={{ Normoxia: "cyan", Hypoxia: "red", Reoxygenated: "purple" }} />
        </Preview>
      </Section>

      <Section title="Sorted by status" description="defaultSort orders the table at first; the headers sort it after, and a second click on the same one reverses it, a third clears it.">
        <Preview className="block">
          <SampleQC samples={SAMPLES} metrics={METRICS.slice(0, 4)} defaultSort={{ key: "status", descending: true }} summary={false} color="green" />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "{ id, group, values }[]", "", "One row per sample; values by metric key."],
            ["metrics", "QCMetric[]", "", "key, label, unit, direction (min or max), warn, fail, max (the column's scale), format."],
            ["colors / color", "Record<group, accent role>, accent role", "the palette, blue", "Group dots; the bars' color for values that pass."],
            ["summary", "boolean", "true", "Counts of samples, failures and warnings, and the groups, over the table."],
            ["defaultSort", "{ key, descending }", "", 'A metric key or "status".'],
            ["onActiveChange", "(sample | null) => void", "", "The row under the pointer, with its worst status."],
            ["Helpers", "qcStatus", "", "Pass, warn or fail for one value against a metric."],
          ]}
        />
      </Section>
    </>
  )
}
