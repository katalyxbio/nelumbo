"use client"

import * as React from "react"
import { PeptideCoverage, type CoverageFocus } from "@/registry/nelumbo/ui/peptide-coverage"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { GFP, GFP_PEPTIDES, UBIQUITIN, UBQ_PEPTIDES } from "./data"

export default function PeptideCoveragePage() {
  const [focus, setFocus] = React.useState<CoverageFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 114" title="Peptide Coverage">
        A protein&apos;s sequence with the peptides found under it: what was covered and what was missed, each peptide&apos;s span and intensity, and
        the modified residues.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/peptide-coverage`}</Code>
      </Section>

      <Section
        title="A tryptic digest"
        description="Simulated: GFP's tryptic peptides from digest (one missed cleavage, 5 to 30 residues), some left unseen, with made-up intensities; cysteines carbamidomethylated and some methionines oxidised. Point at a bar or a residue, or focus the chart and use the arrows."
      >
        <Preview className="block">
          <PeptideCoverage sequence={GFP} peptides={GFP_PEPTIDES} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.sequence} (${focus.start}–${focus.end}), intensity ${focus.intensity?.toExponential(2) ?? "unknown"}${focus.mods?.length ? `, ${focus.mods.map((m) => `${m.label} ${m.pos}`).join(", ")}` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Another enzyme" description="Ubiquitin cut with Glu-C, in rows of thirty.">
        <Preview className="block">
          <PeptideCoverage sequence={UBIQUITIN} peptides={UBQ_PEPTIDES} color="purple" perRow={30} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["sequence", "string", "", "The protein, one letter a residue."],
            ["peptides", "{ sequence?, start?, end?, intensity?, mods?, label? }[]", "", "Found in the sequence when start is not given; 1-based, inclusive."],
            ["color", "Color", "\"blue\"", "Bars run from pale to full colour with intensity."],
            ["perRow", "number", "as many tens as fit", ""],
            ["summary", "boolean", "true", "The share covered and the count, above."],
            ["selectable / onActiveChange", "boolean, (peptide | null) => void", "false", "Arrows walk the peptides by start."],
            ["Helpers", "digest, coverage", "", "Trypsin, Lys-C, Glu-C or Asp-N with missed cleavages; the residues covered and the share."],
          ]}
        />
      </Section>
    </>
  )
}
