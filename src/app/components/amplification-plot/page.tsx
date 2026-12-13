"use client"

import * as React from "react"
import { AmplificationPlot, type AmplificationFocus } from "@/registry/nelumbo/ui/amplification-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CURVES, CYCLES } from "./data"

// X1 is the most concentrated of six ten-fold dilutions
const wells = Object.entries(CURVES).map(([name, values]) => ({ name: `${name.slice(0, 2)} rep ${name.slice(-1)}`, group: `Dilution ${name[1]}`, values }))
const HUE = ["blue", "cyan", "green", "amber", "pink", "purple"] as const
const groups = [1, 2, 3, 4, 5, 6].map((d) => ({ name: `Dilution ${d}`, quantity: 10 ** (6 - d), color: HUE[d - 1] }))

export default function AmplificationPlotPage() {
  const [focus, setFocus] = React.useState<AmplificationFocus>(null)
  const [scale, setScale] = React.useState<"linear" | "log">("linear")
  return (
    <>
      <PageHeader eyebrow="Component 150" title="Amplification Plot">
        qPCR fluorescence over the cycles, a curve per well, with the threshold and each well&apos;s Cq, and the efficiency of a dilution series
        read straight off it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/amplification-plot`}</Code>
      </Section>

      <Section
        title="A dilution series"
        description="Real: Rutledge (2004), from the qpcR R package: six ten-fold dilutions, four wells each, run 1. Each dilution comes about 3.7 cycles later; the slope of Cq against log quantity gives the efficiency. Switch the axis to log to see the exponential phase as straight lines. Point at a curve or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <div className="mb-4 flex gap-1.5">
            {(["linear", "log"] as const).map((s) => (
              <button key={s} type="button" onClick={() => setScale(s)} className={`h-7 rounded-full px-3 text-[0.75rem] font-[600] ${scale === s ? "bg-inverse-surface text-inverse-foreground" : "bg-surface-container text-foreground hover:bg-surface-container-high"}`}>
                {s === "linear" ? "Linear" : "Log"}
              </button>
            ))}
          </div>
          <AmplificationPlot cycles={CYCLES} wells={wells} groups={groups} scale={scale} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{focus ? `${focus.name} (${focus.group}): Cq ${focus.cq != null ? focus.cq.toFixed(2) : "none"}` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<AmplificationPlot cycles={cycles} wells={[{ name: "A1", group: "1:10", values }]} groups={[{ name: "1:10", quantity: 1e5 }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">quantificationCycle(cycles, values, threshold) and efficiency([quantity, cq][]) are exported.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["cycles / wells", "number[], { name, group?, values }[]", "", "Fluorescence of each well per cycle, baseline taken off."],
            ["threshold", "number", "a tenth of the median plateau", "Where Cq is read."],
            ["scale", "\"linear\" | \"log\"", "\"linear\"", "The fluorescence axis."],
            ["groups", "{ name, color?, quantity? }[]", "groups found", "With quantities, the efficiency chip."],
            ["yLabel / height / legend", "string, number, boolean", "\"Fluorescence\", 360, true", ""],
            ["selectable / onActiveChange", "boolean, (well | null) => void", "false", "Arrows walk the wells."],
          ]}
        />
      </Section>
    </>
  )
}
