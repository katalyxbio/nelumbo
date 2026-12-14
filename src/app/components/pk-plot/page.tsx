"use client"

import * as React from "react"
import { PkPlot, type PkFocus } from "@/registry/nelumbo/ui/pk-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { DOSES, INDOMETHACIN, THEOPH } from "./data"

const group = (rows: [number, number, number][], dose?: Record<number, number>) => {
  const by = new Map<number, [number, number][]>()
  for (const [s, t, c] of rows) by.set(s, [...(by.get(s) ?? []), [t, c]])
  return [...by].map(([s, points]) => ({ name: String(s), points, dose: dose?.[s] }))
}
const ORAL = group(THEOPH, DOSES)
const IV = group(INDOMETHACIN)

export default function PkPlotPage() {
  const [focus, setFocus] = React.useState<PkFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 189" title="PK Plot">
        Concentration against time for every subject, with the non-compartmental analysis of the one in focus on its curve: Cmax and Tmax, the area under it, and
        the terminal phase the half-life comes from.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pk-plot`}</Code>
      </Section>

      <Section
        title="Oral theophylline, twelve subjects"
        description="Real: R's Theoph data (Boeckmann, Sheiner and Beal 1994), one oral dose of theophylline (4.02 to 5.86 mg/kg) and serum concentrations over 24 hours. The median terminal half-life is 7.9 h; subject 1 stands out at 14.3 h, with a late tail. AUC is trapezoids up and log trapezoids down, and the half-life is taken from the last three or more points whose log-linear fit has the best adjusted R², as WinNonlin and PKNCA do; I checked AUClast against a separate implementation. Point at a curve; focus the plot and use the arrows."
      >
        <Preview className="block">
          <PkPlot subjects={ORAL} doseUnit="mg/kg" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Subject ${focus.subject}: Cmax ${focus.nca.cmax} mg/L at ${focus.nca.tmax} h, AUClast ${focus.nca.auclast.toFixed(1)}${focus.nca.halfLife ? `, half-life ${focus.nca.halfLife.toFixed(1)} h` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Intravenous indomethacin, log axis" description="Real: R's Indometh data (Kwan et al. 1976), six subjects given 0.2 mg/kg intravenously. On a log axis the terminal phase is a straight line; the median half-life is 2.3 h.">
        <Preview className="block">
          <PkPlot subjects={IV} scale="log" height={260} color="green" />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PkPlot subjects={[{ name: "1", points: [[0, 0.7], [0.25, 2.8], [1.12, 10.5]] }]} unit="mg/L" timeUnit="h" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          nca(points) gives cmax, tmax, tlast, auclast, lambdaZ, halfLife, aucInf, extrapolated, r2 and the terminal fit for one subject.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["subjects", "{ name, points, dose? }[]", "", "points: [time, concentration] pairs."],
            ["unit", "string", '"mg/L"', "Concentration unit in the axis and the readout."],
            ["timeUnit", "string", '"h"', "Time unit."],
            ["doseUnit", "string", '""', "Unit of a subject's dose."],
            ["scale", "\"linear\" | \"log\"", "", "Fix the concentration axis; leave out for the Linear and Log chips."],
            ["color", "Color", '"blue"', "Hue of the curves."],
            ["height", "number", "300", "Plot height in pixels."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the subjects."],
            ["onActiveChange", "(focus) => void", "", "The subject in focus with its analysis, or null."],
          ]}
        />
      </Section>
    </>
  )
}
