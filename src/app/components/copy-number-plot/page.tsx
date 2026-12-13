"use client"

import * as React from "react"
import { CopyNumberPlot, type CNFocus } from "@/registry/nelumbo/ui/copy-number-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { POINTS, PURITY, SEGMENTS } from "./data"

export default function CopyNumberPlotPage() {
  const [focus, setFocus] = React.useState<CNFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 106" title="Copy Number Plot">
        Copy number along the genome: the log₂ ratio of each bin above, the B-allele frequency of each SNP below,
        segments as bars coloured by their call, with copy-neutral loss of heterozygosity tinted where only the
        B-allele frequency shows it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/copy-number-plot`}</Code>
      </Section>

      <Section
        title="A tumour genome"
        description="Simulated, at 70% purity: a gain of 1q, a loss of chromosome 4, an amplification of MYC on 8q, a homozygous deletion of CDKN2A on 9p21, copy-neutral LOH of 13q (flat in log₂, split in BAF) and a loss of 17p. Point at a segment, or focus the plot and use the arrows to walk the called ones."
      >
        <Preview className="block">
          <CopyNumberPlot points={POINTS} segments={SEGMENTS} purity={PURITY} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `chr${focus.chr}, ${(focus.start / 1e6).toFixed(1)} to ${(focus.end / 1e6).toFixed(1)} Mb: about ${Math.round(focus.cn)} ${Math.round(focus.cn) === 1 ? "copy" : "copies"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One chromosome" description="chr picks one, with ticks in Mb: 8q's gain with the MYC amplification inside it.">
        <Preview className="block">
          <CopyNumberPlot points={POINTS} segments={SEGMENTS} purity={PURITY} chr="8" height={160} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["points", "{ chr, pos, log2, baf? }[]", "", "Bins or probes; baf for SNPs, null otherwise."],
            ["segments", "{ chr, start, end, log2, call?, cn?, baf? }[]", "", "Called from log₂ and mirrored BAF when call is left out."],
            ["purity / ploidy", "number, number", "1, 2", "Turn log₂ into copy number (copyNumber)."],
            ["chr", "string", "", "One chromosome, with ticks in Mb."],
            ["lengths", "Record<string, number>", "GRCh38", "Chromosome lengths in order."],
            ["range / height", "number, number", "2, 200", "The log₂ axis either side of 0; the log₂ panel's height (BAF is 0.6 of it)."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Arrows walk the called segments."],
            ["Helpers", "copyNumber, callSegment, GRCH38_LENGTHS", "", "Absolute copy number for a purity; a call from log₂ and BAF."],
          ]}
        />
      </Section>
    </>
  )
}
