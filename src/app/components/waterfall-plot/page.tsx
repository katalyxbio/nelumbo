"use client"

import * as React from "react"
import { WaterfallPlot, lesionResponse, type WaterfallFocus } from "@/registry/nelumbo/ui/waterfall-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { FIR, IMVIGOR, patientId } from "./data"

const toPatients = (series: [number, number][][]) =>
  series.map((s, i) => {
    const r = lesionResponse(s)
    return { id: patientId(i), change: r.best, response: r.response, note: `${r.baseline} mm at baseline, ${s.length - 1} scans` }
  })
const BLADDER = toPatients(IMVIGOR)
const LUNG = toPatients(FIR)

export default function WaterfallPlotPage() {
  const [focus, setFocus] = React.useState<WaterfallFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 178" title="Waterfall Plot">
        Each patient&apos;s best change in tumour size from baseline, one bar each from the most growth to the most shrinkage, coloured by response, with the
        RECIST thresholds marked.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/waterfall-plot`}</Code>
      </Section>

      <Section
        title="Atezolizumab in bladder cancer"
        description="Real: 142 patients of IMvigor210, atezolizumab in advanced bladder cancer, from the anonymised subset Laleh et al. released with their 2022 PLOS Computational Biology paper (CC BY 4.0). It holds one target lesion's longest diameter per scan, so each bar is that lesion's best change, and the categories apply RECIST 1.1's thresholds to it alone, not the trial's own reading of every lesion. Point at a bar or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <WaterfallPlot patients={BLADDER} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id}, rank ${focus.rank}: ${Math.round(focus.change * 100)}%` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Lung cancer, shorter" description="Real: 76 patients of FIR, atezolizumab in non-small cell lung cancer, from the same release.">
        <Preview className="block">
          <WaterfallPlot patients={LUNG} height={200} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<WaterfallPlot patients={[{ id: "P001", change: -0.42, response: "partial" }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          lesionResponse(series) reads [time, size][] with the baseline first and gives the best and last change, when the patient first responded or progressed,
          and the RECIST-style category. RESPONSES holds each category&apos;s label and colour, shared with Spider Plot and Swimmer Plot.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["patients", "{ id, change, response?, note? }[]", "", "Change as a fraction of baseline: −0.3 is 30% smaller."],
            ["thresholds", "number[]", "[0.2, -0.3]", "Dashed lines with a pill each."],
            ["cap", "number", "1", "Growth past this is cut and marked with an arrow."],
            ["color", "Color", '"blue"', "Every bar's colour when no responses are given."],
            ["height", "number", "280", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per response with its count and share."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the bars."],
            ["onActiveChange", "(focus) => void", "", "The patient in focus with their rank, or null."],
          ]}
        />
      </Section>
    </>
  )
}
