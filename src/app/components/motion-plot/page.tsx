"use client"

import * as React from "react"
import { MotionPlot, type MotionFocus } from "@/registry/nelumbo/ui/motion-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { B_CLOSED, B_OPEN, DISPLACEMENT, SECONDARY, SEQUENCE } from "./data"

const series = [
  { name: "Open (4AKE)", values: B_OPEN },
  { name: "Closed (1AKE)", values: B_CLOSED },
]
const regions = [
  { name: "NMP", start: 30, end: 59 },
  { name: "LID", start: 122, end: 159 },
]

export default function MotionPlotPage() {
  const [focus, setFocus] = React.useState<MotionFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 144" title="Motion Plot">
        What moves between two structures of one protein, residue by residue, over its secondary structure and the B-factors of each form: where
        the hinge is, which domains swing, and how loose they were to begin with.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/motion-plot`}</Code>
      </Section>

      <Section
        title="Adenylate kinase, open and closed"
        description="Real: E. coli adenylate kinase in the open apo form (4AKE) and closed on the inhibitor Ap5A (1AKE), both chain A from RCSB. The closed form is fitted on the stable CORE domain (1.98 Å over 1 to 29, 60 to 121 and 160 to 214); the NMP and LID domains swing by up to 24 Å, and they are the loose parts of the open form. Point along the chain, or focus the plot and use the arrows (Shift for ten residues)."
      >
        <Preview className="block">
          <MotionPlot displacement={DISPLACEMENT} secondary={SECONDARY} series={series} regions={regions} sequence={SEQUENCE} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.letter}${focus.number}: moves ${focus.displacement.toFixed(1)} Å, B ${focus.values.map((v) => `${v.name} ${Math.round(v.value)}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<MotionPlot displacement={caDistances} secondary={ss} series={[{ name: "Open", values: bOpen }]} regions={[{ name: "LID", start: 122, end: 159 }]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["displacement", "number[]", "", "C-alpha distance per residue between the two forms, after fitting."],
            ["secondary", "[\"H\" | \"E\", first, last][]", "[]", "Strip under the displacement."],
            ["series / seriesLabel", "{ name, values, color? }[], string", "[], \"B-factor\"", "Lines in the lower panel."],
            ["regions", "{ name, start, end }[]", "[]", "Bands named at the top, by residue number."],
            ["sequence / firstNumber", "string, number", "1", "Residue letters for the focus pill; numbering."],
            ["threshold / unit", "number, string", "4, \"Å\"", "Residues at or over the threshold are marked."],
            ["colors / height", "{ moving?, helix?, strand? }, number", "orange, red, blue; 440", ""],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows walk the residues, Shift moves by ten."],
          ]}
        />
      </Section>
    </>
  )
}
