"use client"

import * as React from "react"
import { IvCurve, type IvFocus } from "@/registry/nelumbo/ui/iv-curve"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { IV_SWEEPS } from "./data"

export default function IvCurvePage() {
  const [focus, setFocus] = React.useState<IvFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 165" title="I–V Curve">
        The potential each current step settles at, against the current: steady state and early peak per sweep, a line through the subthreshold ones, and
        the input resistance and resting potential read off it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/iv-curve`}</Code>
      </Section>

      <Section
        title="One interneuron"
        description="Real: the 21 long square sweeps of the same Allen Cell Types recording, each one's steady state (last 100 ms of the step) and peak (first 300 ms) measured here from the trace. A line through the hyperpolarising steady states gives 190 MΩ and a resting potential of −66.1 mV (the Allen Institute reports −65.8 mV at rest and 223 MΩ from the peaks). The gap between hollow and filled below zero is the sag. Sweeps that fired are left out. Point at a sweep; focus the plot and use the arrows."
      >
        <Preview className="block">
          <IvCurve sweeps={IV_SWEEPS} fitRange={[-90, -10]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.current} pA: steady ${focus.steady.toFixed(1)} mV${focus.peak != null ? `, peak ${focus.peak.toFixed(1)} mV` : ""}${focus.fitted ? ", in the fit" : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Steady state only" description="Peaks hidden, the fit over every subthreshold sweep from −110 to +50 pA.">
        <Preview className="block">
          <IvCurve sweeps={IV_SWEEPS} fitRange={[-110, 50]} showPeak={false} color="green" height={260} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<IvCurve sweeps={[{ current: -50, steady: -76.1, peak: -77.4 }, { current: -10, steady: -67.7 }]} fitRange={[-90, -10]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">inputResistance(pairs) gives MΩ from [pA, mV] pairs; fitLine(pairs) the slope and intercept.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["sweeps", "{ current, steady, peak?, baseline?, spikes? }[]", "", "pA and mV; sweeps with spikes are left out of the fit."],
            ["fitRange", "[from, to] (pA)", "at or below 0", "Which subthreshold sweeps the line goes through."],
            ["showPeak", "boolean", "true", "The early peak, hollow, with the sag between."],
            ["color / height / legend", "Color, number, boolean", "\"blue\", 340, true", ""],
            ["selectable / onActiveChange", "boolean, (sweep | null) => void", "false", "Arrows walk the sweeps."],
            ["Helpers", "fitLine, inputResistance", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
