"use client"

import * as React from "react"
import { Isobologram, type IsoFocus, type Ray } from "@/registry/nelumbo/ui/isobologram"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ACIDIQ } from "./data"

const CONTROL = ACIDIQ.filter((r) => r[1] === 999).map((r) => r[2])
const MEAN = CONTROL.reduce((a, b) => a + b, 0) / CONTROL.length
const RAYS: Ray[] = [...new Set(ACIDIQ.filter((r) => r[1] !== 999).map((r) => r[1]))]
  .sort((a, b) => b - a)
  .map((p) => ({
    fraction: p / 100,
    name: p === 100 ? "Acifluorfen alone" : p === 0 ? "Diquat alone" : `${p}% acifluorfen`,
    points: [...CONTROL.map((c) => [0, (c / MEAN) * 100] as [number, number]), ...ACIDIQ.filter((r) => r[1] === p).map((r) => [r[0], (r[2] / MEAN) * 100] as [number, number])],
  }))

export default function IsobologramPage() {
  const [focus, setFocus] = React.useState<IsoFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 191" title="Isobologram">
        Whether two drugs in a fixed-ratio mixture act together, apart or alike: the doses that give one effect, against the straight line of additivity.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/isobologram`}</Code>
      </Section>

      <Section
        title="Acifluorfen with diquat"
        description="Real: R's acidiq data (drc package, Streibig's herbicide mixtures), two herbicides on the duckweed Lemna minor in seven rays from one drug alone to the other, each ray in a dose series of three plants per dose. Each ray is fitted with a four-parameter log-logistic and the total dose for ED50 read off it. Alone, acifluorfen needs 409 and diquat 390 (the data set records no unit). Four of the five mixtures fall well over the line (combination indices 1.15 to 1.49, the highest at the 50% mix) and the fifth is near it (1.07): the pair is antagonistic, not synergistic. Point at a point; focus the plot and use the arrows."
      >
        <Preview className="block">
          <Isobologram rays={RAYS} drugA="Acifluorfen" drugB="Diquat" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{focus ? `${focus.name}: index ${focus.ci.toFixed(2)}` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="A higher effect" description="Real: the same rays read at ED75, in green and purple.">
        <Preview className="block">
          <Isobologram rays={RAYS} level={75} drugA="Acifluorfen" drugB="Diquat" colors={["green", "purple"]} height={320} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<Isobologram drugA="A" drugB="B" rays={[{ fraction: 1, points: [[0, 100], [10, 70], [100, 20]] }, { fraction: 0, points: [[0, 100], [5, 60], [50, 15]] }, { fraction: 0.5, points: [[0, 100], [4, 60], [40, 10]] }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          isobole(rays, level) gives each mixture&apos;s two doses, its normalized position and its combination index, and the doses of A and B alone. Responses are
          percent of untreated, with the untreated wells at dose 0 in every ray.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["rays", "{ fraction, points, name? }[]", "", "fraction is the share of drug A (1 for A alone, 0 for B alone); both ends are needed. points: [total dose, response % of untreated]."],
            ["level", "number", "50", "Percent effect the doses are read at."],
            ["drugA", "string", '"Drug A"', "Name on the x axis."],
            ["drugB", "string", '"Drug B"', "Name on the y axis."],
            ["unit", "string", '""', "Dose unit."],
            ["colors", "[Color, Color]", '["blue", "orange"]', "Synergy and antagonism."],
            ["height", "number", "380", "Plot height in pixels."],
            ["selectable", "boolean", "false", "Focusable, with the arrows walking the mixtures."],
            ["onActiveChange", "(focus) => void", "", "The mixture in focus with its doses and index, or null."],
          ]}
        />
      </Section>
    </>
  )
}
