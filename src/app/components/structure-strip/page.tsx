"use client"

import * as React from "react"
import { StructureStrip, type StrandFocus } from "@/registry/nelumbo/ui/structure-strip"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { SECONDARY, SEQUENCE } from "./data"

export default function StructureStripPage() {
  const [focus, setFocus] = React.useState<StrandFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 143" title="Structure Strip">
        A sequence with its secondary structure under it: helices as pills, strands as arrows along the chain, loops as a line, wrapped to the
        width like a sequence viewer.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/structure-strip`}</Code>
      </Section>

      <Section
        title="Adenylate kinase"
        description="Real: E. coli adenylate kinase, chain A of 4AKE (Muller et al. 1996), the entry's own HELIX and SHEET records. Point at a residue and its element lights; focus the strip and use Left and Right for residues, Up and Down for elements."
      >
        <Preview className="block">
          <StructureStrip sequence={SEQUENCE} secondary={SECONDARY} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.letter}${focus.number}: ${focus.kind}${focus.kind === "loop" ? "" : `, residues ${focus.element[0] + 1} to ${focus.element[1] + 1}`}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<StructureStrip sequence="MRIILLGAPGAG" secondary={[["E", 0, 5], ["H", 11, 22]]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">Indices count from 0. From a structure file, read the HELIX and SHEET records (or DSSP) into [kind, first, last].</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["sequence", "string", "", "One letter per residue."],
            ["secondary", "[\"H\" | \"E\", first, last][]", "", "Helices and strands; the rest is loop."],
            ["firstNumber / numbers", "number, number[]", "1", "Residue numbering, when it does not start at 1 or has gaps."],
            ["colors / perLine / legend", "{ helix?, strand? }, number, boolean", "red, blue, fit, true", ""],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows walk residues and elements."],
          ]}
        />
      </Section>
    </>
  )
}
