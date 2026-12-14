"use client"

import * as React from "react"
import { MsdPlot, type MsdFocus } from "@/registry/nelumbo/ui/msd-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ENSEMBLE, FIT, PARTICLES } from "./data"

export default function MsdPlotPage() {
  const [focus, setFocus] = React.useState<MsdFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 175" title="MSD Plot">
        Mean squared displacement against lag time on log axes: each particle pale, the ensemble in full with its power-law fit, and the diffusion
        coefficient and exponent that say how things move.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/msd-plot`}</Code>
      </Section>

      <Section
        title="Free diffusion in water"
        description="Real: the 1,059 tracks trackpy found in its walkthrough movie, drift subtracted. The ensemble MSD computed here matches trackpy's emsd to within 1.5% at every lag, and the fit agrees with its fit_powerlaw (A 1.61 against 1.60, α 1.08 for both). α near 1 is free diffusion, and D = 0.40 µm²/s is close to the 0.43 the Stokes–Einstein relation gives a 1 µm sphere in water at room temperature. The pale lines are 30 particles followed the whole movie: single tracks scatter widely, more so at long lags. Point at the plot; focus it and use the arrows."
      >
        <Preview className="block">
          <MsdPlot ensemble={ENSEMBLE} particles={PARTICLES} fit={FIT} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{focus ? `${focus.lag.toFixed(2)} s: ${focus.msd.toPrecision(3)} µm²` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="Ensemble only" description="Real: the same ensemble and fit without the single particles, in green.">
        <Preview className="block">
          <MsdPlot ensemble={ENSEMBLE} fit={FIT} color="green" height={220} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<MsdPlot ensemble={ensembleMsd(tracks, 100, 0.35, 24)} fit={fitPowerLaw(lags, values)} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          msd(points, maxLag, scale, fps) gives one track&apos;s MSD; ensembleMsd pools every displacement of every track, as trackpy&apos;s emsd does; fitPowerLaw(lag, msd,
          dims) fits A τ^α and gives D = A / 2·dims.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["ensemble", "{ lag, msd }", "", "Lags in seconds."],
            ["particles", "{ lag, msd }[]", "[]", "Single tracks, drawn pale."],
            ["fit", "{ A, alpha, D }", "", "From fitPowerLaw."],
            ["color / height / unit", "Color, number, string", "\"blue\", 300, \"µm\"", ""],
            ["legend", "boolean", "true", ""],
            ["selectable / onActiveChange", "boolean, (lag | null) => void", "false", "Arrows walk the lags."],
            ["Helpers", "msd, ensembleMsd, fitPowerLaw", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
