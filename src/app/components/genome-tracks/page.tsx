"use client"

import * as React from "react"
import { GenomeTracks, type TracksFocus } from "@/registry/nelumbo/ui/genome-tracks"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ATAC, CHR, CPG, GENES, H3K27AC, H3K4ME3, HIGHLIGHTS, PEAKS, REGION } from "./data"

export default function GenomeTracksPage() {
  const [focus, setFocus] = React.useState<TracksFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 111" title="Genome Tracks">
        A stretch of genome with its data stacked as a browser does: signals as solid areas on their own scales, called
        peaks as pills, CpG methylation as dots by β value, and genes with their exons, under spans you highlight.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/genome-tracks`}</Code>
      </Section>

      <Section
        title="The MYC locus"
        description="Simulated: chromatin around MYC in a cell line. The promoter is open, marked by H3K27ac and H3K4me3 and unmethylated; the enhancers upstream are open and acetylated but carry no H3K4me3. Point anywhere for every track's value there, or focus the tracks and use the arrows (Shift for bigger steps)."
      >
        <Preview className="block">
          <GenomeTracks
            chr={CHR}
            region={REGION}
            highlights={HIGHLIGHTS}
            tracks={[
              { kind: "signal", name: "ATAC", data: ATAC, color: "cyan" },
              { kind: "peaks", name: "ATAC peaks", data: PEAKS, color: "cyan" },
              { kind: "signal", name: "H3K27ac", data: H3K27AC, color: "orange" },
              { kind: "signal", name: "H3K4me3", data: H3K4ME3, color: "green", height: 44 },
              { kind: "methylation", name: "CpG methylation", data: CPG },
              { kind: "genes", name: "Genes", data: GENES },
            ]}
            selectable
            onActiveChange={setFocus}
          />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{focus ? `${focus.pos.toLocaleString("en-US")}: ${focus.values.map((v) => `${v.name} ${v.value}`).join(", ")}` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="A shared scale" description="max fixes a signal's scale, so two samples compare; values above it are marked along the top.">
        <Preview className="block">
          <GenomeTracks
            chr={CHR}
            region={[127_720_000, 127_760_000]}
            tracks={[
              { kind: "signal", name: "H3K27ac", data: H3K27AC, color: "orange", max: 30, height: 40 },
              { kind: "signal", name: "H3K4me3", data: H3K4ME3, color: "green", max: 30, height: 40 },
              { kind: "genes", name: "Genes", data: GENES },
            ]}
          />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["chr / region", "string, [number, number]", "", "The stretch shown, in bp."],
            ["tracks", "GenomeTrack[]", "", "In order down the page; each has a kind, a name and data."],
            ["signal", "data: { start, end, value }[]; color?, max?, height?", "", "A solid area on its own scale (or max)."],
            ["peaks", "data: { start, end, score?, name? }[]; color?", "", "Pills, darker with score."],
            ["methylation", "data: { pos, beta }[]; height?", "", "A dot per CpG, blue to red with β."],
            ["genes", "data: { name, start, end, strand?, exons? }[]", "", "Lanes, exons thick, chevrons for strand."],
            ["highlights", "{ start, end, label? }[]", "", "Spans tinted through every track."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "The position in focus and each track's value."],
          ]}
        />
      </Section>
    </>
  )
}
