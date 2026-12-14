"use client"

import * as React from "react"
import { SwimmerPlot, type SwimmerFocus, type SwimmerPatient } from "@/registry/nelumbo/ui/swimmer-plot"
import { lesionResponse } from "@/registry/nelumbo/ui/waterfall-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { FIR, IMVIGOR, MONTH, patientId } from "./data"

const toPatients = (series: [number, number][][]): SwimmerPatient[] =>
  series.map((s, i) => {
    const r = lesionResponse(s)
    const m = (d: number) => d / MONTH
    const events = [
      ...(r.responseAt != null && r.responseAt !== r.goneAt ? [{ time: m(r.responseAt), kind: "response" }] : []),
      ...(r.goneAt != null ? [{ time: m(r.goneAt), kind: "gone" }] : []),
      ...(r.progressionAt != null ? [{ time: m(r.progressionAt), kind: "progression" }] : []),
    ]
    return {
      id: patientId(i),
      end: m(r.end),
      response: r.response,
      span: r.responseAt != null ? { from: m(r.responseAt), to: m(r.progressionAt ?? r.end) } : undefined,
      events,
    }
  })
// the 30 followed longest
const BLADDER = toPatients(IMVIGOR)
  .sort((a, b) => b.end - a.end)
  .slice(0, 30)
const LUNG_RESPONDERS = toPatients(FIR).filter((p) => p.span)

export default function SwimmerPlotPage() {
  const [focus, setFocus] = React.useState<SwimmerFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 180" title="Swimmer Plot">
        Each patient&apos;s time on study as a lane, the stretch they were responding in full colour, and what happened along it as marks.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/swimmer-plot`}</Code>
      </Section>

      <Section
        title="The longest followed in IMvigor210"
        description="Real: the 30 patients of IMvigor210 (Laleh et al. 2022, CC BY 4.0) with the longest run of scans, each lane ending at their last scan of the target lesion. The marks are read from that lesion by RECIST 1.1's thresholds: a triangle where it first measured 30% below baseline, a ring where it was gone (in place of the triangle when that happened at the same scan), a diamond where it first grew 20% (and 5 mm) over its smallest. Survival is not in the release, so no lane is marked as ongoing. Point at a lane or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <SwimmerPlot patients={BLADDER} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id}: ${focus.end.toFixed(1)} months, ${focus.events?.length ?? 0} ${focus.events?.length === 1 ? "event" : "events"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Responders in lung cancer" description="Real: the FIR patients whose lesion shrank by 30% or more, in tighter lanes.">
        <Preview className="block">
          <SwimmerPlot patients={LUNG_RESPONDERS} lane={18} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SwimmerPlot patients={[{ id: "P001", end: 14.2, response: "partial", span: { from: 2.1, to: 9.8 }, events: [{ time: 2.1, kind: "response" }] }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          SWIMMER_EVENTS holds the default kinds (response, progression, gone); pass eventKinds to add your own, each with a label, a shape (triangle, diamond,
          ring, circle, square, cross) and a colour.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["patients", "{ id, end, response?, ongoing?, span?, events? }[]", "", "Time from 0; span is drawn in full colour; events are { time, kind }."],
            ["eventKinds", "Record<string, { label, shape, color? }>", "SWIMMER_EVENTS", "How each kind of event is drawn."],
            ["timeLabel", "string", '"Months on study"', "Title of the time axis."],
            ["timeUnit", "string", '"mo"', "Unit after a time in the tooltip."],
            ["lane", "number", "22", "Pixels per patient."],
            ["labelWidth", "number", "64", "Room for the names at the left."],
            ["color", "Color", '"blue"', "Every lane's colour when no responses are given."],
            ["sort", "boolean", "true", "Longest lane first."],
            ["legend", "boolean", "true", "A chip per response and per event kind."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the lanes."],
            ["onActiveChange", "(focus) => void", "", "The patient in focus, or null."],
          ]}
        />
      </Section>
    </>
  )
}
