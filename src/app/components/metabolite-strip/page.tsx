"use client"

import * as React from "react"
import { MetaboliteStrip, type MetaboliteFocus } from "@/registry/nelumbo/ui/metabolite-strip"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { METABOLITES } from "./data"

export default function MetaboliteStripPage() {
  const [focus, setFocus] = React.useState<MetaboliteFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 153" title="Metabolite Strip">
        Metabolites compared between groups, a panel each: every sample a dot, each group&apos;s median a bar, so the overlap behind a p value stays in sight.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/metabolite-strip`}</Code>
      </Section>

      <Section
        title="Diabetes in urine"
        description="Real: MetaboLights MTBLS1, urine NMR of 84 controls and 48 people with type 2 diabetes, normalised intensity of the bin each metabolite has to itself; p from a Mann–Whitney U test. Hippurate, histidine and fumarate are lower with diabetes. Point at a panel; focus the grid and use the arrows."
      >
        <Preview className="block">
          <MetaboliteStrip metabolites={METABOLITES} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus
              ? `${focus.name}: median ${Object.entries(focus.medians)
                  .map(([g, v]) => `${g} ${v.toPrecision(3)}`)
                  .join(", ")}`
              : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<MetaboliteStrip metabolites={[{ name: "Citrate", p: 0.002, groups: { Control: control, Case: cases } }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["metabolites", "{ name, p?, groups: Record<string, number[]> }[]", "", "A panel each; groups in the order of the first."],
            ["colors", "Color[]", '["blue", "orange", "green", "purple"]', "One per group."],
            ["clip", "number", "0.98", "The quantile a panel's scale stops at; samples above sit hollow on the top edge."],
            ["panelHeight / minPanelWidth", "number, number", "220, 190", ""],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Arrows walk the panels."],
          ]}
        />
      </Section>
    </>
  )
}
