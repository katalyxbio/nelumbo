"use client"

import * as React from "react"
import { TitvPlot, type TitvFocus } from "@/registry/nelumbo/ui/titv-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { AF_BINS } from "./data"

const fmtAf = (f: number) => (f < 0.01 ? `${+(f * 100).toFixed(2)}%` : `${+(f * 100).toFixed(1)}%`)
const PANEL = AF_BINS.map(([f, , ti, tv]) => ({ label: fmtAf(f), ti, tv }))
const COMMON = PANEL.slice(4)

export default function TitvPlotPage() {
  const [focus, setFocus] = React.useState<TitvFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 187" title="Ti/Tv Plot">
        The transition to transversion ratio of a call set by allele frequency, over the range a clean human call set stays inside, with how many SNVs each bin
        holds.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/titv-plot`}</Code>
      </Section>

      <Section
        title="Rare to common in the 1000 Genomes panel"
        description="Real: the 876,432 SNVs of the chr21 slice of the 1000 Genomes high-coverage panel (3,202 samples), counted here with bcftools stats in bins of non-reference allele frequency. The ratio stays between 2.03 and 2.13 from the rarest variants to the commonest, inside the 2.0 to 2.1 a human genome should give; a call set with many false rare variants dips toward 0.5, the ratio random errors give. Point at a bin; focus the plot and use the arrows."
      >
        <Preview className="block">
          <TitvPlot series={[{ name: "1000 Genomes chr21", bins: PANEL }]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.label}: ${focus.values.map((v) => `${v.ratio.toFixed(2)} from ${(v.ti + v.tv).toLocaleString("en-US")} SNVs`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Common variants, shorter" description="Real: only the four commonest bins, with a tighter band.">
        <Preview className="block">
          <TitvPlot series={[{ name: "1000 Genomes chr21", bins: COMMON, color: "green" }]} expected={[2.05, 2.15]} height={200} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<TitvPlot series={[{ name: "Panel", bins: [{ label: "0.1%", ti: 306337, tv: 147645 }] }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, bins, color? }[]", "", "bins: { label, ti, tv } per frequency bin; series share the bins."],
            ["expected", "[number, number]", "[2.0, 2.1]", "The band a clean call set stays inside; a point more than 0.1 outside it turns red."],
            ["binLabel", "string", '"Non-reference allele frequency"', "Title of the bins."],
            ["height", "number", "260", "Plot height in pixels."],
            ["legend", "boolean", "true", "A chip per series when there are several."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the bins."],
            ["onActiveChange", "(focus) => void", "", "The bin in focus with each series' counts and ratio, or null."],
          ]}
        />
      </Section>
    </>
  )
}
