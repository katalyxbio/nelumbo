"use client"

import * as React from "react"
import { ReadPileup, type PileupFocus } from "@/registry/nelumbo/ui/read-pileup"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CHR, READS, REFERENCE, SAM, START } from "./data"

export default function ReadPileupPage() {
  const [focus, setFocus] = React.useState<PileupFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 108" title="Read Pileup">
        Aligned reads over a stretch of reference, stacked as a genome browser does: coverage split by base where the
        reads disagree, and on each read only what differs, mismatches, deletions, insertions and clipped ends.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/read-pileup`}</Code>
      </Section>

      <Section
        title="BRAF V600E"
        description="Simulated reads around chr7:140,753,336 in a tumour: the A>T in about 40% of reads, a germline SNP in half, a subclonal 2 bp deletion, an insertion in two reads only (too few to mark) and the odd sequencing error. Point at a position, or focus the pileup and use Left and Right, or Up and Down to jump between variants."
      >
        <Preview className="block">
          <ReadPileup chr={CHR} start={START} reference={REFERENCE} reads={READS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.pos.toLocaleString("en-US")}: depth ${focus.depth}${focus.alt ? `, ${Math.round(focus.altShare * 100)}% ${focus.alt}` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Narrow" description="With less room per base the letters give way to colour and rows get thinner; reads past the height are counted.">
        <Preview className="block">
          <div className="max-w-md">
            <ReadPileup chr={CHR} start={START} reference={REFERENCE} reads={READS} height={110} strand={false} legend={false} />
          </div>
        </Preview>
      </Section>

      <Section title="From SAM" description="parseSam reads the alignment lines (unmapped, secondary and supplementary ones are left out).">
        <Code>{SAM.split("\n").slice(0, 6).join("\n") + "\n…"}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["chr / start / reference", "string, number, string", "", "The stretch shown: its first position and its bases."],
            ["reads", "{ start, cigar, seq, strand?, name?, mapq? }[]", "", "start is the first aligned base, as SAM's POS."],
            ["minShare", "number", "0.2", "Share of reads that must differ (and at least 2) to mark a variant."],
            ["strand", "boolean", "true", "Tint reads by strand."],
            ["height / legend", "number, boolean", "300, true", "The reads' area; rows past it are counted."],
            ["selectable / onActiveChange", "boolean, (column | null) => void", "false", "The position in focus: depth, base counts, alt and its share."],
            ["Helpers", "parseSam, pileupColumns", "", "SAM lines to reads; depth and base counts per position."],
          ]}
        />
      </Section>
    </>
  )
}
