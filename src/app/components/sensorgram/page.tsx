"use client"

import * as React from "react"
import { Sensorgram, type SensorgramFocus } from "@/registry/nelumbo/ui/sensorgram"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { SCFV_SPR, SCFV_SPR_2 } from "./data"

export default function SensorgramPage() {
  const [focus, setFocus] = React.useState<SensorgramFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 155" title="Sensorgram">
        SPR or BLI binding curves, one per analyte concentration, on a pale band where the analyte flows, with a global 1:1 fit drawn over them and its
        rate constants and affinity named.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/sensorgram`}</Code>
      </Section>

      <Section
        title="A designed antibody"
        description="Real: SPR of a de novo designed scFv against IL-3, five concentrations from 10 nM to 1 µM, from the Germinal data package (Zenodo, CC BY 4.0). The global 1:1 fit here gives ka 1.12e5 per molar per second, kd 0.024 per second and KD 213 nM; the authors report 248 nM from theirs. The fast rise in the first seconds at high concentration is more than a 1:1 model holds, which the fit's misses there show. Point at a curve or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <Sensorgram cycles={SCFV_SPR} association={[0, 303]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.concentration} nM at ${focus.time} s: ${focus.response} RU measured, ${focus.fitted.toFixed(1)} fitted` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Without the fit" description="Replicate 2 of the same design, in green, with fitted off: the curves alone, and the chips still giving the fit.">
        <Preview className="block">
          <Sensorgram cycles={SCFV_SPR_2} association={[0, 303]} fitted={false} color="green" height={300} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<Sensorgram cycles={[{ concentration: 100, points: [[0, 1.5], [4.6, 15.3]] }]} association={[0, 303]} unit="nM" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          fitLangmuir(cycles, association, unit) returns ka, kd, rmax and the root mean square residual; langmuir(t, molar, association, fit) evaluates the model.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["cycles", "{ concentration, points: [time, response][] }[]", "", "One per analyte concentration."],
            ["association", "[start, end]", "", "When the analyte flows, in seconds."],
            ["unit / responseUnit", "string", "\"nM\", \"RU\"", "Concentration and response units."],
            ["fit", "{ ka, kd, rmax }", "", "Computed unless given."],
            ["fitted", "boolean", "true", "Draw the fitted curves."],
            ["color", "Color", "\"blue\"", "The hue the concentrations ramp in."],
            ["height / legend", "number, boolean", "360, true", ""],
            ["selectable / onActiveChange", "boolean, (point | null) => void", "false", "Up and down pick a cycle, left and right walk it."],
            ["Helpers", "fitLangmuir, langmuir", "", "Global 1:1 binding model."],
          ]}
        />
      </Section>
    </>
  )
}
