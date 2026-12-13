"use client"

import * as React from "react"
import { SignaturePlot, type SignatureFocus } from "@/registry/nelumbo/ui/signature-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BREAST, BREAST_FIT, LUNG } from "./data"

export default function SignaturePlotPage() {
  const [focus, setFocus] = React.useState<SignatureFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 120" title="Signature Plot">
        A tumour&apos;s single-base substitutions in the 96 contexts mutational signatures are read in: six substitutions, each in its hue, and the
        bases either side of it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/signature-plot`}</Code>
      </Section>

      <Section
        title="A tobacco-like spectrum"
        description="Illustrative: 3,000 substitutions sampled from a mix shaped like the tobacco signature (C>A throughout) with clock-like ones. Point at a bar, or focus the chart and use the arrows to walk the six substitutions."
      >
        <Preview className="block">
          <SignaturePlot counts={LUNG} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.context ?? focus.substitution}: ${(focus.share * 100).toFixed(1)}% of substitutions` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Against its reconstruction" description="compare hangs a second spectrum below, here the fitted mix of clock-like, flat and APOBEC-like signatures for an illustrative breast tumour, with the two spectra's cosine similarity.">
        <Preview className="block">
          <SignaturePlot counts={BREAST} compare={BREAST_FIT} names={["Observed", "Reconstructed"]} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["counts", "Record<context, number> | number[]", "", "Counts or shares by context (A[C>T]G), or 96 numbers in SBS96 order."],
            ["compare / names", "the same, [string, string]", "", "A second spectrum hanging below, with the cosine similarity."],
            ["height", "number", "from the layout", "Contexts are written under the bars when each is at least 9px wide."],
            ["selectable / onActiveChange", "boolean, ({ context, substitution, share, compare? } | null) => void", "false", "Arrows walk the six substitutions."],
            ["Helpers", "SBS96, contextOf, spectrumFromCounts, cosineSimilarity", "", "The contexts in order, a substitution to its pyrimidine context, shares, similarity."],
          ]}
        />
      </Section>
    </>
  )
}
