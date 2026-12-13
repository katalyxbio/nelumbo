"use client"

import * as React from "react"
import { MassSpectrum, ionName, type SpectrumFocus } from "@/registry/nelumbo/ui/mass-spectrum"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CYS, CYS_PEPTIDE, OBSERVED, PEPTIDE, PREDICTED } from "./data"

export default function MassSpectrumPage() {
  const [focus, setFocus] = React.useState<SpectrumFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 113" title="Mass Spectrum">
        A peptide&apos;s fragment spectrum: sticks matched to b and y ions in colour, the strongest named, and the peptide written across the top with the
        breaks its fragments cover.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/mass-spectrum`}</Code>
      </Section>

      <Section
        title="An annotated spectrum"
        description="Simulated: ubiquitin's TITLEVEPSDTIENVK at its true fragment masses, intensities and noise made up, matched with fragmentIons and annotate within 0.02 Da. The break before proline is the strongest, as it usually is. Point at a stick, or focus the chart and use the arrows."
      >
        <Preview className="block">
          <MassSpectrum peptide={PEPTIDE} peaks={OBSERVED} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.ion ? `${ionName(focus.ion)}: ` : "Unmatched: "}m/z ${focus.mz.toFixed(3)}, ${Math.round(focus.relative * 100)}% of the base peak` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Against a library" description="The same spectrum over a predicted one drawn downward, head to tail.">
        <Preview className="block">
          <MassSpectrum peptide={PEPTIDE} peaks={OBSERVED} mirror={PREDICTED} names={["Observed", "Predicted"]} height={380} labels={10} />
        </Preview>
      </Section>

      <Section title="A modified residue" description="A modification is written after its residue as a mass shift, and marked with a dot on the ladder: carbamidomethyl cysteine in GFP's FICTTGK.">
        <Preview className="block">
          <MassSpectrum peptide={CYS_PEPTIDE} peaks={CYS} height={260} colors={{ b: "purple", y: "green" }} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["peaks", "{ mz, intensity, ion? }[]", "", "ion from annotate; unmatched peaks are drawn pale."],
            ["peptide", "string", "", "For the ladder; modifications as C[+57.021]."],
            ["mirror / names", "peaks, [string, string]", "", "A second spectrum drawn downward, and what to call the two."],
            ["domain", "[number, number]", "from the peaks", "The m/z range."],
            ["labels", "number", "14", "How many matched peaks are named without pointing, strongest first."],
            ["colors", "{ b?, y?, other? }", "blue, red, amber", ""],
            ["height", "number", "320", ""],
            ["selectable / onActiveChange", "boolean, (peak | null) => void", "false", "Arrows walk the matched peaks."],
            ["Helpers", "fragmentIons, annotate, peptideMass, precursorMz, ionName", "", "Monoisotopic b, y (and a) ions at any charge; matching within Da or ppm."],
          ]}
        />
      </Section>
    </>
  )
}
