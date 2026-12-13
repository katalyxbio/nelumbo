"use client"

import * as React from "react"
import { ColocalizationPlot, type ColocalizationFocus } from "@/registry/nelumbo/ui/colocalization-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CELLS, KIDNEY } from "./data"

export default function ColocalizationPlotPage() {
  const [focus, setFocus] = React.useState<ColocalizationFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 168" title="Colocalization Plot">
        Every pixel of two fluorescence channels, one against the other, with the regression line, the Costes thresholds and the Pearson and
        thresholded Manders coefficients read from them.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/colocalization-plot`}</Code>
      </Section>

      <Section
        title="Two channels of kidney tissue"
        description="Real: one confocal plane of mouse kidney (scikit-image's kidney, 512 × 512, 12-bit), the 515 nm channel against the 605 nm one, computed by the helper in this file. Pearson's r over every pixel is 0.36; the Costes search finds the intensities below which the two stop correlating (82 and 280), and above both, nearly all of each channel's signal is shared (tM1 0.95, tM2 1.00). Point at a bin; focus the plot and use the arrows."
      >
        <Preview className="block">
          <ColocalizationPlot result={KIDNEY} channels={["515 nm", "605 nm"]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `515 nm ${focus.a[0].toFixed(0)} to ${focus.a[1].toFixed(0)}, 605 nm ${focus.b[0].toFixed(0)} to ${focus.b[1].toFixed(0)}: ${focus.count.toLocaleString()} pixels` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section
        title="Channels that avoid each other"
        description="Real: cells3d's nuclei against its membranes. The pixels hug the two axes, r is −0.37, and with no positive correlation there are no Costes thresholds to find, so the plot shows none."
      >
        <Preview className="block">
          <ColocalizationPlot result={CELLS} channels={["Nuclei", "Membranes"]} colors={["pink", "green"]} color="blue" size={300} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ColocalizationPlot result={colocalization(green, red)} channels={["Actin", "WGA"]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          colocalization(a, b, bins) takes two channels&apos; pixels and returns Pearson&apos;s r, the Costes thresholds, tM1 and tM2 and the histogram;
          pearson(a, b, keep) is the coefficient alone.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["result", "ColocalizationResult", "", "From colocalization()."],
            ["channels", "[string, string]", "[\"Channel A\", \"Channel B\"]", "A runs along the bottom, B up the side."],
            ["colors", "[Color, Color]", "[\"green\", \"pink\"]", "For the pills and axis names."],
            ["color", "Color", "\"purple\"", "The density squares."],
            ["size", "number", "440", "Side of the square field, at most."],
            ["showThresholds", "boolean", "true", "The Costes lines and the above-both quadrant."],
            ["legend", "boolean", "true", ""],
            ["selectable / onActiveChange", "boolean, (bin | null) => void", "false", "Arrows walk the bins."],
            ["Helpers", "colocalization, pearson", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
