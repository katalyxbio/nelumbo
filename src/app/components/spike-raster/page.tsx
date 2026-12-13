"use client"

import * as React from "react"
import { SpikeRaster, type RasterFocus } from "@/registry/nelumbo/ui/spike-raster"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { RASTER } from "./data"

export default function SpikeRasterPage() {
  const [focus, setFocus] = React.useState<RasterFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 166" title="Spike Raster">
        When a cell fired, row by row, with each row&apos;s firing rate beside it (the f–I curve on its side), rheobase marked, and a PSTH of every spike
        beneath.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/spike-raster`}</Code>
      </Section>

      <Section
        title="Firing as the current grows"
        description="Real: the spike times the Allen pipeline detected in the same recording's 21 long square sweeps, from −110 to +230 pA. The cell first fires at 70 pA, the rheobase the Allen Institute reports, and its rate climbs to 61 Hz at 230 pA, about 0.37 Hz per pA above 90 pA (Allen: 0.39). The PSTH beneath pools every sweep: the rate is highest in the first 200 ms and eases off after, a mild adaptation. Point at a row; focus the plot and use the arrows."
      >
        <Preview className="block">
          <SpikeRaster rows={RASTER} window={{ start: 0, end: 1 }} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.current} pA: ${focus.count} spikes, ${focus.rate.toFixed(0)} Hz${focus.latency != null ? `, first at ${(focus.latency * 1000).toFixed(0)} ms` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Firing sweeps only, no PSTH" description="The rows that fired, without the histogram, in purple.">
        <Preview className="block">
          <SpikeRaster rows={RASTER.filter((r) => r.spikes.length > 0)} window={{ start: 0, end: 1 }} bin={0} color="purple" rowHeight={22} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SpikeRaster rows={[{ name: "Sweep 30", current: 110, spikes: [0.031, 0.072] }]} window={{ start: 0, end: 1 }} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">firingRate(spikes, start, end) counts per second; psth(rows, start, end, bin) bins them.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["rows", "{ name, current?, spikes: number[] }[]", "", "Spike times in seconds; ordered by current, highest on top."],
            ["window", "{ start, end }", "", "The stimulus: shaded, and where rates are counted."],
            ["range", "[from, to] (s)", "a tenth around the window", ""],
            ["unit", "string", "\"pA\"", "For row labels."],
            ["bin", "number (s)", "0.025", "PSTH bin; 0 hides it."],
            ["color / rowHeight", "Color, number", "\"green\", 18", ""],
            ["selectable / onActiveChange", "boolean, (row | null) => void", "false", "Arrows walk the rows."],
            ["Helpers", "firingRate, psth", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
