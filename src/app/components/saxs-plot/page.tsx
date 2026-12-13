"use client"

import * as React from "react"
import { SaxsPlot, type SaxsFocus } from "@/registry/nelumbo/ui/saxs-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BSA, CTBP_CTD } from "./data"

const two = [
  { name: "BSA", points: BSA },
  { name: "CtBP3 C-terminal domain", points: CTBP_CTD },
]

export default function SaxsPlotPage() {
  const [focus, setFocus] = React.useState<SaxsFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 160" title="SAXS Plot">
        Small-angle scattering curves in the three views a SAXS analysis is read through, log intensity, Guinier and dimensionless Kratky, with the
        radius of gyration fitted from the Guinier range.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/saxs-plot`}</Code>
      </Section>

      <Section
        title="Folded and unfolded"
        description="Real: two SASBDB entries. SASDA32 is bovine serum albumin, a compact globular protein; SASDAE4 is the C-terminal domain of the corepressor CtBP3, shown to be intrinsically unstructured. The automatic Guinier range gives Rg 2.91 nm for BSA and 5.49 nm for the CtBP3 domain, against SASBDB's 2.92 and 5.5. Switch to Kratky: BSA peaks at 1.1 near q Rg = √3 and falls, as a globule does; the disordered domain keeps rising. Point at a point; focus the plot and use the arrows."
      >
        <Preview className="block">
          <SaxsPlot series={two} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name}: q ${focus.q} nm⁻¹, I ${focus.intensity} ± ${focus.error}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Kratky only" description="The same two curves held in the Kratky view without the pills.">
        <Preview className="block">
          <SaxsPlot series={two} view="kratky" switcher={false} height={300} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SaxsPlot series={[{ name: "BSA", points: [[0.087, 56.6, 3.8], [0.09, 56.4, 3.7]] }]} defaultView="guinier" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">autoGuinier(points) returns Rg, I₀ and the range used; guinierFit(points, first, last) fits a range you choose.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, points: [q, I, σ][], color?, guinier? }[]", "", "guinier: [first, last] point indices to fit."],
            ["view / defaultView / onViewChange", "\"log\" | \"guinier\" | \"kratky\"", "\"log\"", "Controlled or not."],
            ["switcher", "boolean", "true", "The view pills above the plot."],
            ["qUnit", "string", "\"nm⁻¹\"", "Rg is given in nm, or Å for Å⁻¹."],
            ["height / legend", "number, boolean", "380, true", ""],
            ["selectable / onActiveChange", "boolean, (point | null) => void", "false", "Up and down pick a curve, left and right walk it."],
            ["Helpers", "autoGuinier, guinierFit", "", "AUTORG-like range, weighted fit."],
          ]}
        />
      </Section>
    </>
  )
}
