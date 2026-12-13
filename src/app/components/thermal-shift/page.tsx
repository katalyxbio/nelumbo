"use client"

import * as React from "react"
import { ThermalShift, type ThermalFocus } from "@/registry/nelumbo/ui/thermal-shift"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ADPR_DSF } from "./data"

export default function ThermalShiftPage() {
  const [focus, setFocus] = React.useState<ThermalFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 159" title="Thermal Shift">
        A differential scanning fluorimetry run: dye fluorescence against temperature for each condition, its first derivative beneath, and the melting
        temperature read off the derivative&apos;s peak.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/thermal-shift`}</Code>
      </Section>

      <Section
        title="A ligand stabilising its target"
        description="Real: the SARS-CoV-2 Nsp3 macrodomain with ADP-ribose from 18.75 to 300 µM (Schuller et al. 2021, Sci. Adv., on Zenodo, CC BY 4.0), SYPRO Orange, each curve the mean of three wells. Tm rises with the ligand, from 51.2 to 54.0 °C for the first transition read off the derivative of each mean curve; the authors, fitting each well, report 51.7 to 52.9 and a shift of up to 2.1 °C over the protein alone. Point at a chip to see its Tm, or at a curve; focus the plot and use the arrows."
      >
        <Preview className="block">
          <ThermalShift curves={ADPR_DSF} reference="18.75 µM" range={[40, 58]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name} at ${focus.temperature} °C: ${focus.value} RFU, Tm ${focus.tm.toFixed(1)} °C` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Raw fluorescence" description="The same run in raw RFU, without the derivative panel.">
        <Preview className="block">
          <ThermalShift curves={ADPR_DSF} normalize={false} showDerivative={false} range={[40, 58]} color="blue" height={300} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ThermalShift curves={[{ name: "Apo", points: [[25, 2388], [26, 2377]] }]} reference="Apo" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">meltingTemperature(points, range) returns Tm; derivative(points, window) the smoothed first derivative.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["curves", "{ name, points: [°C, fluorescence][] }[]", "", "In order; the hue ramps along them."],
            ["normalize", "boolean", "true", "Each curve to its own range."],
            ["showDerivative", "boolean", "true", "The dF/dT panel beneath."],
            ["range", "[from, to] (°C)", "", "Where to look for Tm."],
            ["reference", "string", "", "A condition's name; chips give ΔTm from it."],
            ["color / height / legend", "Color, number, boolean", "\"orange\", 440, true", ""],
            ["selectable / onActiveChange", "boolean, (point | null) => void", "false", "Up and down pick a curve, left and right walk it."],
            ["Helpers", "meltingTemperature, derivative", "", "Derivative peak with a parabola."],
          ]}
        />
      </Section>
    </>
  )
}
