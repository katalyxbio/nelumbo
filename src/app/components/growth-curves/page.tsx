"use client"

import * as React from "react"
import { GrowthCurves, type GrowthFocus } from "@/registry/nelumbo/ui/growth-curves"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { TIME, WELLS } from "./data"

const COLUMN = Object.fromEntries(["A1", "B1", "C1", "D1", "E1", "F1", "G1", "H1"].map((w) => [w, WELLS[w]]))

export default function GrowthCurvesPage() {
  const [focus, setFocus] = React.useState<GrowthFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 149" title="Growth Curves">
        Cultures over time, a curve per well, each read out by its logistic fit: how high it got, how fast it grew, and its doubling time.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/growth-curves`}</Code>
      </Section>

      <Section
        title="One column of a plate"
        description="The example plate of the growthcurver R package (Sprouffske and Wagner 2016), optical density every 20 minutes for 24 hours, column 1. Each well's lowest reading is taken off before the fit, as growthcurver does; the dot marks its time of fastest growth. Point along a curve or at a chip; focus the plot and use the arrows (Up and Down choose the well)."
      >
        <Preview className="block">
          <GrowthCurves time={TIME} wells={COLUMN} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.well} at ${focus.time.toFixed(1)} h: OD ${focus.od.toFixed(3)}; K ${focus.fit.k.toFixed(3)}, r ${focus.fit.r.toFixed(3)} per h, doubling ${(focus.fit.doubling * 60).toFixed(0)} min` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<GrowthCurves time={hours} wells={{ A1: odA1, B1: odB1 }} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">fitLogistic(time, od) returns K, N0, r, the time of fastest growth and the doubling time.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["time / wells", "number[], Record<string, number[]>", "", "Readings of each well at each time."],
            ["background", "\"min\" | \"none\" | number", "\"min\"", "Taken off each well before fitting."],
            ["colors / unit / yLabel", "Record<string, Color>, string, string", "hues in order, \"h\", \"Optical density\"", ""],
            ["height / legend", "number, boolean", "340, true", ""],
            ["selectable / onActiveChange", "boolean, (reading | null) => void", "false", "Up and Down choose the well, Left and Right the time."],
          ]}
        />
      </Section>
    </>
  )
}
