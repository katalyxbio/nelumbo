"use client"

import * as React from "react"
import { PLDDTPlot, type PLDDTFocus } from "@/registry/nelumbo/ui/plddt-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BINDER, BINDER_ALONE, BINDER_SS, CALMODULIN, CAM, CAM_SS } from "./data"

export default function PLDDTPlotPage() {
  const [focus, setFocus] = React.useState<PLDDTFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 128" title="pLDDT Plot">
        A structure prediction&apos;s confidence in each residue, along the chain, in AlphaFold&apos;s bands: where a model can be read closely and
        where it is a guess.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/plddt-plot`}</Code>
      </Section>

      <Section
        title="Calmodulin"
        description="Simulated scores on calmodulin's real sequence, with its helices and strands from PDB 1CLL beneath: confident lobes, a softer linker and loose ends. Point at a residue, or focus the plot and use the arrows (Page Up and Down move by ten)."
      >
        <Preview className="block">
          <PLDDTPlot values={CAM.plddt} sequence={CALMODULIN} ss={CAM_SS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.residue}: ${focus.value.toFixed(1)} (${focus.band.replace("-", " ")})` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Two chains, two checks" description="Simulated: a binder (B) on its target (A), chains with a gap between; compare draws a second check of the same design in grey.">
        <Preview className="block">
          <PLDDTPlot values={BINDER.plddt} chains={BINDER.chains} ss={BINDER_SS} compare={[{ label: "ESMFold", values: BINDER_ALONE }]} height={160} />
        </Preview>
      </Section>

      <Section title="From a predicted PDB" description="AlphaFold, ColabFold, ESMFold, Boltz and OpenFold write pLDDT into the B-factor column.">
        <Code>{`import { PLDDTPlot, plddtFromBFactors } from "@/components/ui/plddt-plot"

<PLDDTPlot values={plddtFromBFactors(pdbText)} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["values", "number[]", "", "0 to 100, one per residue."],
            ["sequence", "string", "", "One letter per residue, named in the pill."],
            ["chains", "{ id, length, start? }[]", "one chain", "Parted with a gap and named in pills."],
            ["ss", "string", "", "H helix, E strand, anything else a coil."],
            ["compare", "{ label, values }[]", "[]", "Further lines in grey, named at their ends."],
            ["legend / height", "boolean, number", "true, 180", "Chips with the mean and each band's share."],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows walk the residues."],
            ["Helpers", "plddtBand, plddtFromBFactors", "", "A score's band; scores from a predicted PDB."],
          ]}
        />
      </Section>
    </>
  )
}
