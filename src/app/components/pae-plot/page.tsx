"use client"

import * as React from "react"
import { PAEPlot, type PAEFocus } from "@/registry/nelumbo/ui/pae-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BINDER, CAM, CAM_DOMAINS } from "./data"

export default function PAEPlotPage() {
  const [focus, setFocus] = React.useState<PAEFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 127" title="PAE Plot">
        A structure prediction&apos;s predicted aligned error: which parts of a model are placed confidently relative to which others, so two
        well-folded domains that float apart read as two blocks.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pae-plot`}</Code>
      </Section>

      <Section
        title="Calmodulin"
        description="Simulated, shaped like AlphaFold's output for calmodulin: each lobe confident within itself, and the two placed loosely against each other across the linker. Point at a cell, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <PAEPlot pae={CAM.pae} domains={CAM_DOMAINS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Aligned on residue ${focus.aligned}, residue ${focus.scored} is expected within ${focus.error.toFixed(1)} Å` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section
        title="A binder on its target"
        description="Simulated: a designed binder (chain B) on a target domain (chain A). chains parts the matrix into blocks; the chip gives the interaction PAE, the mean of both off-diagonal blocks, which binder screens keep under about 10 Å."
      >
        <Preview className="block">
          <PAEPlot pae={BINDER.pae} chains={BINDER.chains} color="blue" size={420} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["pae", "number[][]", "", "n × n in Å: row aligned on, column scored, as AlphaFold's predicted_aligned_error."],
            ["chains", "{ id, length, start? }[]", "one chain", "Blocks per pair of chains, named above."],
            ["domains", "{ start, end, label? }[]", "", "Index ranges outlined along the diagonal."],
            ["max", "number", "30", "The top of the ramp, in Å."],
            ["color", "Color", "\"green\"", "The confident end of the ramp."],
            ["interactions", "boolean", "several chains", "Chips with each pair's interaction PAE."],
            ["size", "number", "460", "The matrix's side at most."],
            ["selectable / onActiveChange", "boolean, (cell | null) => void", "false", "Arrows move along rows and columns."],
            ["Helpers", "paeInteraction, paeBlock", "", "Mean error between two chains, or of any block."],
          ]}
        />
      </Section>
    </>
  )
}
