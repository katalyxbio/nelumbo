"use client"

import * as React from "react"
import { PcrLegend, PcrProfile, PCR_PROGRAMS, pcrSummary, type PcrProgram } from "@/registry/nelumbo/ui/pcr"
import { SegmentedButton, SegmentedButtonItem } from "@/registry/nelumbo/ui/segmented-button"
import { Button } from "@/registry/nelumbo/ui/button"
import { ChipGroup, FilterChip } from "@/registry/nelumbo/ui/chip"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

type PresetId = keyof typeof PCR_PROGRAMS

const PRESETS: [PresetId, string][] = [
  ["q5", "Q5"],
  ["taq", "Taq"],
  ["twoStep", "Two-step"],
  ["touchdown", "Touchdown"],
  ["colony", "Colony"],
  ["qpcr", "qPCR"],
]

export default function PcrPage() {
  return (
    <>
      <PageHeader eyebrow="Component 89" title="PCR">
        A thermal cycler program, drawn the way cyclers show it: each step a plateau at its temperature, joined by
        ramps, cycled stages on a tile with their count, one step in focus with its readout. The same chart is the editor, and the run can be unrolled
        against the clock.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pcr`}</Code>
      </Section>

      <Section
        title="A program"
        description="Each step is a plateau colored by what it does, read from its temperature and place unless given: denaturation, annealing, extension and the hold. Ramps join them, the first one dotted from room temperature, and the area under each fades down in its color. One step is always in focus: the readout above says it, a line and a ring mark it, its temperature pill turns inverse. Click a step, or focus the chart and use the arrow keys. The line under it counts the cycles and times the run, ramps included; PcrLegend is the key."
      >
        <Preview className="grid gap-6">
          <PcrProfile program={PCR_PROGRAMS.q5} />
          <PcrLegend program={PCR_PROGRAMS.q5} />
        </Preview>
      </Section>

      <Section
        title="Editing"
        description="With onProgramChange the chart becomes the editor. The step in focus is edited under it: temperature, time, name and its stage's cycles (type 62.5, 1:30, 2 min or ∞; Up and Down nudge, Shift for more), and chips for a hold, a plate read, a touchdown or a gradient. On the chart, drag the ring to change the temperature (0.5 °C steps, 0.1 with Alt), Up and Down nudge it, Delete removes the step. Add a step after the one in focus, or a stage after its stage; more than one cycle makes a stage a cycle."
      >
        <Preview className="block">
          <EditorDemo />
        </Preview>
      </Section>

      <Section
        title="The run"
        description='variant="run" unrolls the program against the clock: every cycle and every ramp at the block&apos;s rate, the hold trailing off at the end. At rest the readout says how long the run takes; hover, or focus it and use the arrow keys (Page Up and Page Down for a cycle at a time), and it follows the temperature, with a line and a ring on the moment. A touchdown shows here as the anneal stepping down a degree a cycle.'
      >
        <Preview className="block">
          <PcrProfile program={PCR_PROGRAMS.touchdown} variant="run" />
        </Preview>
      </Section>

      <Section
        title="Touchdowns, gradients and plate reads"
        description="touchdown changes a step by so many degrees a cycle (an arrow in its pill); gradient spreads it across the block, low to high, to find an annealing temperature (a tonal band from low to high); read marks the step after which a qPCR instrument reads the plate (a camera by its time). readout={false} leaves the chart alone."
      >
        <Preview className="grid gap-10">
          <PcrProfile program={PCR_PROGRAMS.touchdown} readout={false} />
          <PcrProfile program={PCR_PROGRAMS.gradient} readout={false} />
          <PcrProfile program={PCR_PROGRAMS.qpcr} readout={false} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`import { PcrProfile, PCR_PROGRAMS, pcrSummary, type PcrProgram } from "@/components/ui/pcr"

const [program, setProgram] = React.useState<PcrProgram>(PCR_PROGRAMS.q5)

<PcrProfile program={program} onProgramChange={setProgram} />
<PcrProfile program={program} variant="run" ramp={4.4} />

pcrSummary(program) // "30 cycles, about 39 min, then 4 °C until stopped"

// a program is plain data, ready to store
const custom: PcrProgram = {
  name: "Phusion, 2 kb",
  lid: 105,
  stages: [
    { cycles: 1, steps: [{ temperature: 98, seconds: 30 }] },
    { cycles: 32, steps: [
      { temperature: 98, seconds: 10 },
      { temperature: 63, seconds: 20 },
      { temperature: 72, seconds: 60 },
    ] },
    { cycles: 1, steps: [{ temperature: 72, seconds: 300 }] },
    { cycles: 1, steps: [{ temperature: 4, seconds: 0, hold: true }] },
  ],
}`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["program", "PcrProgram", "", "stages, each with cycles and steps; name, lid (°C), ramp (°C/s), volume (µL)."],
            ["onProgramChange", "(program) => void", "", "Makes the drawing an editor. Every change comes back as a new program."],
            ["variant", '"program" | "run"', '"program"', "A column per step, or the whole run against time."],
            ["height", "number", "260, run 220", "The chart's height in px. Columns widen to fill the width, and scroll past it."],
            ["readout", "boolean", "true", "The big number over the chart: the step in focus, or the run's length."],
            ["summary", "boolean", "true", "The line under the drawing: cycles, how long, the hold, the lid."],
            ["ramp", "number", "program.ramp, else 3", "The block's ramp rate in °C a second, for the run and the times."],
          ]}
        />
        <PropsTable
          note="PcrStep"
          rows={[
            ["temperature", "number", "", "°C, 0 to 100. With a gradient, the block's middle."],
            ["seconds", "number", "", "How long the step lasts."],
            ["hold", "boolean", "false", "Stay here until stopped. Shown as ∞; it ends the run."],
            ["name / kind", 'string, "denature" | "anneal" | "extend" | "hold" | "other"', "read", "A name of your own, and what the step does (its color). Both are read from the program when left out."],
            ["touchdown", "number", "", "°C added each cycle, -1 for a classic touchdown."],
            ["gradient", "[number, number]", "", "Low and high °C across the block."],
            ["read", "boolean", "false", "The plate is read after this step (qPCR)."],
          ]}
        />
        <p className="max-w-2xl type-body-sm text-muted-foreground">
          Helpers: pcrTrace (the run as segments in time), pcrDuration, pcrSummary, stepKind, stepName, stepTemperature,
          parseTime, parseTemperature, formatTime, formatDuration, and the editing functions updatePcrStep, addPcrStep,
          removePcrStep, addPcrStage and updatePcrStage, each returning a new program.
        </p>
      </Section>
    </>
  )
}

function EditorDemo() {
  const [preset, setPreset] = React.useState<PresetId>("q5")
  const [program, setProgram] = React.useState<PcrProgram>(PCR_PROGRAMS.q5)
  const [view, setView] = React.useState<"run" | "data">("run")
  const load = (id: PresetId) => {
    setPreset(id)
    setProgram(PCR_PROGRAMS[id])
  }
  const changed = program !== PCR_PROGRAMS[preset]
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-3">
        <ChipGroup scroll aria-label="Start from" className="min-w-0 flex-1">
          {PRESETS.map(([id, name]) => (
            <FilterChip key={id} selected={preset === id} onSelectedChange={() => load(id)}>
              {name}
            </FilterChip>
          ))}
        </ChipGroup>
        <Button variant="ghost" size="sm" disabled={!changed} onClick={() => load(preset)}>
          Reset
        </Button>
      </div>
      <PcrProfile program={program} onProgramChange={setProgram} aria-label={`PCR program editor, ${pcrSummary(program)}`} />
      <div className="grid gap-3">
        <SegmentedButton type="single" size="sm" value={view} onValueChange={(v) => v && setView(v as "run" | "data")} aria-label="Below the editor">
          <SegmentedButtonItem value="run">The run</SegmentedButtonItem>
          <SegmentedButtonItem value="data">As data</SegmentedButtonItem>
        </SegmentedButton>
        {view === "run" ? (
          <PcrProfile program={program} variant="run" height={200} summary={false} />
        ) : (
          <Code language="json">{JSON.stringify(program, null, 2)}</Code>
        )}
      </div>
    </div>
  )
}
