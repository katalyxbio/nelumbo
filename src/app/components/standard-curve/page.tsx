"use client"

import * as React from "react"
import { StandardCurve, type StandardFocus } from "@/registry/nelumbo/ui/standard-curve"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { RUNS } from "./data"

// run 1's sixteen wells are the standards; run 2's wells are read off them as if unknown, so each has a true value
const unknowns = RUNS["2"].map(([c, s], i) => ({ name: `Run 2 ${String.fromCharCode(65 + Math.floor(i / 2))}${(i % 2) + 1}`, signal: s, known: c }))

export default function StandardCurvePage() {
  const [focus, setFocus] = React.useState<StandardFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 147" title="Standard Curve">
        An assay&apos;s calibration and the samples read off it: the standards with a four-parameter curve through them, the range that may be
        read, and each sample carried across to the curve and down to its concentration.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/standard-curve`}</Code>
      </Section>

      <Section
        title="DNase ELISA"
        description="Real: R's DNase data (Davidian and Giltinan 1995), an ELISA for DNase in rat serum. Run 1's duplicate standards make the curve; run 2's wells are read off it as samples, and since their true concentrations are known the chips give the recovery. Point at a sample, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <StandardCurve standards={RUNS["1"]} unknowns={unknowns} xLabel="DNase (ng/ml)" yLabel="Optical density" unit="ng/ml" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus
              ? `${focus.name}: OD ${focus.signal} reads ${focus.concentration != null ? `${focus.concentration.toFixed(3)} ng/ml` : "off the curve"}${focus.known != null ? ` (true ${focus.known})` : ""}${focus.inRange ? "" : ", out of range"}`
              : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<StandardCurve standards={[[0.05, 0.05], [0.2, 0.16], [0.8, 0.44]]} unknowns={[{ name: "S1", signal: 0.3 }]} unit="ng/ml" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">readConcentration(signal, fit) inverts the curve; the fit is fitLogLogistic from the Dose-Response Plot.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["standards", "[concentration, signal][]", "", "Every standard well."],
            ["unknowns", "{ name, signal, known? }[]", "[]", "Samples to read; with known, a recovery."],
            ["range", "[low, high]", "lowest and highest standard", "Concentrations that may be read; outside, a sample is hollow."],
            ["fit", "{ b, c, d, e }", "fitted", "A curve fitted elsewhere."],
            ["color / unknownColor / xLabel / yLabel / unit", "Color, Color, string, string, string", "blue, orange", ""],
            ["height / legend", "number, boolean", "360, true", ""],
            ["selectable / onActiveChange", "boolean, (well | null) => void", "false", "Arrows walk the samples."],
          ]}
        />
      </Section>
    </>
  )
}
