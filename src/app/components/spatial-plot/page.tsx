"use client"

import * as React from "react"
import { SpatialPlot, type SpatialFocus } from "@/registry/nelumbo/ui/spatial-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { DOMAINS, MBP } from "./data"

export default function SpatialPlotPage() {
  const [focus, setFocus] = React.useState<SpatialFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 116" title="Spatial Plot">
        Spots or cells where they sit in a tissue section, coloured by domain or by a gene&apos;s expression, over the tissue image when there is one.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/spatial-plot`}</Code>
      </Section>

      <Section
        title="Domains"
        description="Simulated: a hexagonal array of spots 100 µm apart over a section of cortex, each assigned a layer. Point at a spot or a layer's pill, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <SpatialPlot spots={DOMAINS} scaleBar={{ length: 1000, label: "1 mm" }} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? [focus.spot?.id, focus.group].filter(Boolean).join(", ") : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="A gene's expression" description="The same spots coloured by MBP (log-normalised), highest in the white matter, drawn on top.">
        <Preview className="block">
          <SpatialPlot spots={MBP} valueLabel="MBP" color="purple" height={380} scaleBar={{ length: 1000, label: "1 mm" }} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["spots", "{ x, y, group?, value?, id? }[]", "", "Coordinates in the image's units, y running down."],
            ["by", "\"group\" | \"value\"", "group when spots have one", ""],
            ["valueLabel / color", "string, Color", "\"Value\", \"red\"", "The ramp for values runs from pale to full colour."],
            ["groupColors", "Record<string, Color>", "the family's hues in turn", ""],
            ["image", "{ src, bounds: [x0, y0, x1, y1], opacity? }", "", "A tissue image beneath, faded."],
            ["spotSize / scaleBar", "number, { length, label }", "from the spacing", "In coordinate units."],
            ["height", "number", "440", ""],
            ["selectable / onActiveChange", "boolean, ({ group, spot } | null) => void", "false", "Arrows walk the groups."],
          ]}
        />
      </Section>
    </>
  )
}
