"use client"

import * as React from "react"
import { SynergyPlot, type SynergyFocus } from "@/registry/nelumbo/ui/synergy-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { COLUMNS, RESPONSES, ROWS } from "./data"

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const CONTROL = mean(RESPONSES[0][0])
const EFFECT = RESPONSES.map((r) => r.map((w) => 100 - (mean(w) / CONTROL) * 100))

export default function SynergyPlotPage() {
  const [focus, setFocus] = React.useState<SynergyFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 190" title="Synergy Plot">
        A two-drug dose matrix as the response and as its distance from what the single drugs predict, with the reference model one chip away.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/synergy-plot`}</Code>
      </Section>

      <Section
        title="Ispinesib with ibrutinib"
        description="Real: the screen of Mathews Griner et al. (PNAS 2014) on TMD8 lymphoma cells, as shipped with the synergyfinder package: a 6 by 6 matrix, two wells per cell, readings divided by the untreated corner. Ispinesib alone already takes the effect to about 67% from its lowest dose, so the gain is in the ibrutinib columns: the score is highest at 0.8 to 3 nM ibrutinib (up to +12 points against Bliss), and the mean over the combination cells is +4.8. Against the highest single agent the same matrix scores +17, which is the question the model asks, not a disagreement. Expected effects come from log-logistic curves fitted to each drug alone, as synergyfinder does. Point at a tile; focus it and use the arrows."
      >
        <Preview className="block">
          <SynergyPlot rows={ROWS} columns={COLUMNS} effect={EFFECT} rowName="Ispinesib" columnName="Ibrutinib" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${+focus.rowDose.toPrecision(3)} + ${+focus.columnDose.toPrecision(3)} nM: observed ${focus.observed.toFixed(0)}%, expected ${focus.expected.toFixed(0)}%, score ${focus.score.toFixed(1)}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Highest single agent" description="Real: the same matrix against the better of the two single drugs, in green and purple.">
        <Preview className="block">
          <SynergyPlot rows={ROWS} columns={COLUMNS} effect={EFFECT} rowName="Ispinesib" columnName="Ibrutinib" model="hsa" colors={["green", "purple"]} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SynergyPlot rows={[0, 10, 100]} columns={[0, 1, 10]} effect={[[0, 10, 40], [20, 35, 70], [55, 70, 90]]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          synergyMatrix(rows, columns, effect, model) gives the expected effects and scores; synergyScore(rows, columns, scores) the mean and the best 3 by 3
          area; doseFor(fit, effect) the dose of a fitted drug that gives an effect.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["rows", "number[]", "", "Doses of the row drug, zero first."],
            ["columns", "number[]", "", "Doses of the column drug, zero first."],
            ["effect", "number[][]", "", "Percent effect per cell, effect[row][column]; 0 untreated."],
            ["rowName", "string", '"Drug A"', "Name of the row drug."],
            ["columnName", "string", '"Drug B"', "Name of the column drug."],
            ["unit", "string", '"nM"', "Dose unit."],
            ["model", "\"bliss\" | \"hsa\"", "", "Fix the reference model; leave out for the chips."],
            ["colors", "[Color, Color]", '["blue", "orange"]', "Synergy and antagonism."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the tiles."],
            ["onActiveChange", "(focus) => void", "", "The tile in focus with its doses, observed, expected and score, or null."],
          ]}
        />
      </Section>
    </>
  )
}
