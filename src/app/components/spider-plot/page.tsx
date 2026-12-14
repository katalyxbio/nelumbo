"use client"

import * as React from "react"
import { SpiderPlot, type SpiderFocus } from "@/registry/nelumbo/ui/spider-plot"
import { lesionResponse } from "@/registry/nelumbo/ui/waterfall-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { FIR, IMVIGOR, MONTH, patientId } from "./data"

const toPatients = (series: [number, number][][]) =>
  series.map((s, i) => {
    const b = s[0][1]
    return {
      id: patientId(i),
      points: s.map(([d, v]) => [d / MONTH, (v - b) / b] as [number, number]),
      response: lesionResponse(s).response,
    }
  })
const BLADDER = toPatients(IMVIGOR)
const LUNG_RESPONDERS = toPatients(FIR).filter((p) => p.response === "partial" || p.response === "complete")

export default function SpiderPlotPage() {
  const [focus, setFocus] = React.useState<SpiderFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 179" title="Spider Plot">
        Every patient&apos;s change in tumour size from baseline over time, one line each, coloured by response, with the RECIST thresholds marked.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/spider-plot`}</Code>
      </Section>

      <Section
        title="Atezolizumab in bladder cancer"
        description="Real: the same 142 patients of IMvigor210 as the waterfall (Laleh et al. 2022, CC BY 4.0), one target lesion each, scans by month from the start of treatment. The responders' lines keep falling for months and mostly stay down; most of those that grow do so by the first or second scan. Point at a line or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <SpiderPlot patients={BLADDER} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id}: best ${Math.round(focus.best * 100)}%, last ${Math.round(focus.last * 100)}%` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Responders only" description="Real: the FIR patients in lung cancer whose lesion shrank by 30% or more.">
        <Preview className="block">
          <SpiderPlot patients={LUNG_RESPONDERS} height={220} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SpiderPlot patients={[{ id: "P001", points: [[0, 0], [2, -0.25], [4, -0.4]], response: "partial" }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["patients", "{ id, points, response? }[]", "", "points: [time, change as a fraction], the baseline [0, 0] first."],
            ["thresholds", "number[]", "[0.2, -0.3]", "Dashed lines with a pill each."],
            ["cap", "number", "1", "Lines past this are drawn along it."],
            ["timeLabel", "string", '"Months on treatment"', "Title of the time axis."],
            ["timeUnit", "string", '"mo"', "Unit after a time in the tooltip."],
            ["color", "Color", '"blue"', "Every line's colour when no responses are given."],
            ["height", "number", "300", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per response."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the patients from most shrinkage to most growth."],
            ["onActiveChange", "(focus) => void", "", "The patient in focus with their best and last change, or null."],
          ]}
        />
      </Section>
    </>
  )
}
