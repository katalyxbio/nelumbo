"use client"

import * as React from "react"
import { ItcPlot, type ItcFocus } from "@/registry/nelumbo/ui/itc-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { YDAT_INJECTIONS, YDAT_TRACE } from "./data"

export default function ItcPlotPage() {
  const [focus, setFocus] = React.useState<ItcFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 157" title="ITC Plot">
        An isothermal titration calorimetry run: the raw thermogram with each injection&apos;s baseline above, and the integrated heats against molar ratio
        below with a one-set-of-sites fit for the stoichiometry, affinity and enthalpy.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/itc-plot`}</Code>
      </Section>

      <Section
        title="A repressor on its operator"
        description="Real: the raw MicroCal VP-ITC file of YdaT, a phage repressor from E. coli O157:H7, titrated against its OM operator DNA at 25 °C (Prolic-Kalinsek et al. 2023, on Zenodo, CC BY 4.0). Integrated here over straight baselines and fitted with one set of sites: n 0.37, KD 430 nM, ΔH −73.7 kcal/mol. The first, 2 µL injection is hollow and left out of the fit. Point at a peak or a heat; focus the plot and use the arrows."
      >
        <Preview className="block">
          <ItcPlot trace={YDAT_TRACE} injections={YDAT_INJECTIONS} cell={5} syringe={25} cellVolume={1.3862} temperature={25} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Injection ${focus.injection} at ${focus.ratio.toFixed(2)} : 1: ${focus.heat.toFixed(2)} kcal/mol measured, ${focus.fitted.toFixed(2)} fitted` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ItcPlot trace={trace} injections={[{ time: 3004, volume: 2 }, { time: 3604, volume: 14.5 }]} cell={5} syringe={25} cellVolume={1.3862} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          integrateInjections(trace, injections, window) returns each injection&apos;s heat in µcal and its baseline; fitOneSite(heats, injections, run, skip) returns n, K
          and ΔH; oneSiteHeats(fit, injections, run) gives the model&apos;s heat per injection.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["trace", "[time (s), power (µcal/s)][]", "", "The raw differential power."],
            ["injections", "{ time, volume (µL) }[]", "", "When each starts and how much."],
            ["cell / syringe / cellVolume", "µM, µM, mL", "", "Concentrations and the cell's volume."],
            ["temperature", "number (°C)", "25", "For ΔG and −TΔS."],
            ["window", "number (s)", "40", "Seconds averaged for each baseline point."],
            ["skip", "number", "1", "Injections left out of the fit."],
            ["fit", "{ n, K, dH }", "", "Computed unless given."],
            ["color / height / legend", "Color, number, boolean", "\"blue\", 560, true", ""],
            ["selectable / onActiveChange", "boolean, (injection | null) => void", "false", "Arrows walk the injections."],
            ["Helpers", "integrateInjections, fitOneSite, oneSiteHeats", "", "MicroCal's one-set-of-sites model."],
          ]}
        />
      </Section>
    </>
  )
}
