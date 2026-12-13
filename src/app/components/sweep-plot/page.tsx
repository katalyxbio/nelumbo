"use client"

import * as React from "react"
import { SweepPlot, type SweepFocus } from "@/registry/nelumbo/ui/sweep-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { LONG_SQUARE, STEP } from "./data"

export default function SweepPlotPage() {
  const [focus, setFocus] = React.useState<SweepFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 164" title="Sweep Plot">
        Patch-clamp sweeps overlaid on one time axis, a hue ramp from the most negative step to the most positive, with the command steps beneath and the
        step&apos;s span shaded behind.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/sweep-plot`}</Code>
      </Section>

      <Section
        title="A current-step family"
        description="Real: whole-cell current clamp of one Sst interneuron from mouse visual cortex (Allen Cell Types Database, specimen 464212183), read from its NWB file: nine of its 1 s long square steps, from −110 to +230 pA, min-max decimated to 2.5 ms so every spike survives. Below rheobase the membrane charges and holds; above it the cell fires faster with every step. Point at a trace; focus the plot and use the arrows."
      >
        <Preview className="block">
          <SweepPlot sweeps={LONG_SQUARE} step={STEP} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name}${focus.value != null ? ` at ${Math.round((focus.time ?? 0) * 1000)} ms: ${focus.value.toFixed(1)} mV` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Subthreshold only, no command" description="The hyperpolarising and small depolarising steps alone, in blue, without the command panel.">
        <Preview className="block">
          <SweepPlot sweeps={LONG_SQUARE.filter((s) => s.current <= 50)} step={STEP} command={false} color="blue" height={240} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SweepPlot sweeps={[{ name: "-70 pA", current: -70, points: decimate(trace, 200000, 0.0025, -0.1) }]} step={{ start: 0, end: 1 }} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">decimate(values, rate, bin, t0) keeps each bin&apos;s minimum and maximum, so spikes are not lost to a plain stride.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["sweeps", "{ name, current, points: [t, value][] }[]", "", "Ordered by current for the hue ramp."],
            ["step", "{ start, end }", "", "Shaded behind the traces and drawn in the command."],
            ["unit / commandUnit", "string, string", "\"mV\", \"pA\"", "Use mV and pA the other way round for voltage clamp."],
            ["command", "boolean", "true", "The command panel beneath."],
            ["color / height / legend", "Color, number, boolean", "\"purple\", 340, true", ""],
            ["selectable / onActiveChange", "boolean, (sweep | null) => void", "false", "Arrows walk the sweeps."],
            ["Helpers", "decimate", "", "Min-max per bin."],
          ]}
        />
      </Section>
    </>
  )
}
