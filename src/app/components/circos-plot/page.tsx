"use client"

import * as React from "react"
import { CircosPlot, type CircosFocus } from "@/registry/nelumbo/ui/circos-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { KINDS, LINKS, TRACKS } from "./data"

export default function CircosPlotPage() {
  const [focus, setFocus] = React.useState<CircosFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 107" title="Circos Plot">
        A genome around a circle: chromosomes as rounded arcs, tracks as rings inside them, and the structural
        variants that join distant parts drawn as curves across the middle.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/circos-plot`}</Code>
      </Section>

      <Section
        title="A tumour genome"
        description="Simulated: copy number in the outer ring (gains red, losses blue), mutations per Mb in the inner one, and structural variants across the middle, some named fusions; the insertion from 8q is a span, drawn as a ribbon. Point at a link, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <CircosPlot links={LINKS} tracks={TRACKS} kinds={KINDS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-center text-sm text-muted-foreground">{focus ? `${focus.label ?? focus.kind}: chr${focus.a.chr} to chr${focus.b.chr}` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="Links only" description="Without tracks the links reach the ideogram.">
        <Preview className="block">
          <CircosPlot links={LINKS.filter((l) => l.label)} size={380} legend={false} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["links", "{ a, b, label?, kind?, color? }[]", "", "Each end a { chr, pos, end? }; an end with a span makes a ribbon."],
            ["tracks", "{ name, kind, data, domain?, color?, negative? }[]", "", "Rings inward: bars (signed in two colours) or points, data as { chr, pos, value }."],
            ["kinds", "{ name, color }[]", "from the links", "Colours of the kinds of link, in legend order."],
            ["lengths", "Record<string, number>", "GRCh38", "Chromosomes in order around the circle."],
            ["size / legend", "number, boolean", "560, true", "The diameter at most."],
            ["selectable / onActiveChange", "boolean, (link | null) => void", "false", "Arrows walk the links."],
          ]}
        />
      </Section>
    </>
  )
}
