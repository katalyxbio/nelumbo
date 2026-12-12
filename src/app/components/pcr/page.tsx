"use client"

import * as React from "react"
import { PcrProfile, PCR_PROGRAMS, pcrSummary, type PcrProgram } from "@/registry/nelumbo/ui/pcr"
import { SegmentedButton, SegmentedButtonItem } from "@/registry/nelumbo/ui/segmented-button"
import { Button } from "@/registry/nelumbo/ui/button"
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
        A thermal cycler program, drawn the way cyclers show it: each step a plateau at its temperature, joined by ramps,
        cycled stages on a tile with their count. The same drawing is the editor, and the run can be unrolled against the
        clock.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pcr`}</Code>
      </Section>

      <Section
        title="A program"
        description="Each step is colored by what it does, read from its temperature and place unless given: denaturation, annealing, extension and the hold. The first ramp, dashed, climbs from room temperature. The line under it counts the cycles and times the run, ramps included."
      >
        <Preview className="block">
          <PcrProfile program={PCR_PROGRAMS.q5} />
        </Preview>
      </Section>

      <Section
        title="Editing"
        description="With onProgramChange the drawing becomes the editor. Temperatures, times, names and cycle counts are fields where they are shown: type 62.5, 1:30, 2 min or ∞, and Up and Down nudge them (Shift for more). Drag a plateau to change its temperature, snapping to 0.5 °C, or 0.1 with Alt. The + on a stage adds a step, the × under a step removes it, and the last column adds a stage before the hold. A repeat count on a stage run once makes it a cycle."
      >
        <Preview className="block">
          <EditorDemo />
        </Preview>
      </Section>

      <Section
        title="The run"
        description='variant="run" unrolls the program against the clock: every cycle and every ramp at the block&apos;s rate, the hold trailing off at the end. Hover, or focus it and use the arrow keys (Page Up and Page Down for a cycle at a time), for the temperature at any moment. A touchdown shows here as the anneal stepping down a degree a cycle.'
      >
        <Preview className="block">
          <PcrProfile program={PCR_PROGRAMS.touchdown} variant="run" />
        </Preview>
      </Section>

      <Section
        title="Touchdowns, gradients and plate reads"
        description="touchdown changes a step by so many degrees a cycle; gradient spreads it across the block, low to high, to find an annealing temperature; read marks the step after which a qPCR instrument reads the plate. Steps can carry a name of their own, as the lysis of a colony PCR does."
      >
        <Preview className="grid gap-10">
          <PcrProfile program={PCR_PROGRAMS.touchdown} height={280} />
          <PcrProfile program={PCR_PROGRAMS.gradient} height={280} />
          <PcrProfile program={PCR_PROGRAMS.qpcr} height={280} />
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
            ["height", "number", "300, run 240", "The drawing's height in px. Columns widen to fill the width, and scroll past it."],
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
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedButton type="single" size="sm" value={preset} onValueChange={(v) => v && load(v as PresetId)} aria-label="Start from">
          {PRESETS.map(([id, name]) => (
            <SegmentedButtonItem key={id} value={id}>
              {name}
            </SegmentedButtonItem>
          ))}
        </SegmentedButton>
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
