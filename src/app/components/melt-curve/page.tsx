"use client"

import * as React from "react"
import { MeltCurve, type MeltFocus } from "@/registry/nelumbo/ui/melt-curve"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { MELTS } from "./data"

const series = Object.entries(MELTS).map(([name, points]) => ({ name: name.replace(".", " "), points }))

export default function MeltCurvePage() {
  const [focus, setFocus] = React.useState<MeltFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 151" title="Melt Curve">
        The melting of a PCR product as an instrument shows it: fluorescence falling with temperature, and below it the derivative, where each
        product is a peak and its Tm the top.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/melt-curve`}</Code>
      </Section>

      <Section
        title="One product, three dyes"
        description="Real: the dyemelt set of the qpcR R package, one PCR product melted in EvaGreen, SYBR Green I and Syto-13. All three put the main peak near 84.6 °C; EvaGreen and Syto-13 also show earlier domains melting, which SYBR Green I hides. Point along the plot or at a chip; focus the plot and use the arrows (Shift for whole degrees)."
      >
        <Preview className="block">
          <MeltCurve series={series} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.temperature.toFixed(1)} °C: ${focus.values.map((v) => `${v.name} −dF/dT ${v.derivative.toFixed(3)}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<MeltCurve series={[{ name: "SYBR Green I", points: [[72.6, 0.52], [72.8, 0.51]] }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">meltPeaks(points) returns the derivative and its peaks.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, points: [temperature, fluorescence][], color? }[]", "", "One melt per series."],
            ["smoothing / minPeak", "number, number", "4, 0.5", "Moving-average half width; peaks under this share of the tallest are left out."],
            ["height / legend", "number, boolean", "420, true", ""],
            ["selectable / onActiveChange", "boolean, (temperature | null) => void", "false", "Arrows walk the temperature."],
          ]}
        />
      </Section>
    </>
  )
}
