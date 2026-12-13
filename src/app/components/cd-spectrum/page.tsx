"use client"

import * as React from "react"
import { CdSpectrum, type CdFocus } from "@/registry/nelumbo/ui/cd-spectrum"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CASEIN, CONCANAVALIN_A, MYOGLOBIN } from "./data"

const three = [
  { ...MYOGLOBIN, color: "blue" as const },
  { ...CONCANAVALIN_A, color: "green" as const },
  { ...CASEIN, color: "orange" as const },
]

export default function CdSpectrumPage() {
  const [focus, setFocus] = React.useState<CdFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 158" title="CD Spectrum">
        Far-UV circular dichroism spectra overlaid against wavelength, with the bands that tell helix, sheet and disorder apart marked, and each
        sample&apos;s secondary structure in its chip.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/cd-spectrum`}</Code>
      </Section>

      <Section
        title="Helix, sheet and disorder"
        description="Real: synchrotron CD spectra from PCDDB's reference sets (SP175 and IDP175, shipped with DichroIDPs, MIT licence), in Δε per residue. Myoglobin is almost all helix: minima at 222 and 208 nm, a strong maximum at 193. Concanavalin A is β-sheet: one shallow minimum near 218 nm. Casein is largely disordered: a deep minimum near 198 nm. The secondary structure in the chips is each protein's DSSP assignment, as the set gives it. Point along the plot for every value at a wavelength; focus it and use the arrows."
      >
        <Preview className="block">
          <CdSpectrum series={three} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.wavelength} nm: ${focus.values.map((v) => `${v.name} ${v.value?.toFixed(2) ?? "none"}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One spectrum, no bands" description="Myoglobin alone with bands set to an empty list.">
        <Preview className="block">
          <CdSpectrum series={[MYOGLOBIN]} bands={[]} height={280} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<CdSpectrum series={[{ name: "Myoglobin", points: [[175, -2.1], [176, -1.2]], structure: { helix: 0.78, sheet: 0 } }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, points: [nm, value][], color?, structure? }[]", "", "structure: helix, sheet, turn, disorder as fractions."],
            ["unit", "string", "\"Δε (M⁻¹ cm⁻¹)\"", "The signal's caption, for mean residue ellipticity or mdeg."],
            ["bands", "{ nm, label }[]", "193, 198, 208, 222", "Dotted verticals named at the top."],
            ["height / legend", "number, boolean", "360, true", ""],
            ["selectable / onActiveChange", "boolean, (wavelength | null) => void", "false", "Arrows step 1 nm, Page Up and Down 10."],
          ]}
        />
      </Section>
    </>
  )
}
