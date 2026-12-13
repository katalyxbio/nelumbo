"use client"

import * as React from "react"
import { SashimiPlot, mergeSashimiSamples, type SashimiFocus } from "@/registry/nelumbo/ui/sashimi-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/registry/nelumbo/ui/toggle-group"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { SMN2_203, SMN2_EXON7, SMN2_SAMPLES } from "./data"

const MERGED = [
  mergeSashimiSamples(SMN2_SAMPLES.slice(0, 2), { id: "untreated", name: "Untreated, mean of 2", mode: "mean" }),
  mergeSashimiSamples(SMN2_SAMPLES.slice(2), { id: "treated", name: "Splicing modifier, mean of 2", mode: "mean" }),
]

export default function SashimiPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 90" title="Sashimi Plot">
        RNA-seq reads over a gene: coverage as fading areas per sample, splice junctions as arcs as thick as their
        reads with counts on pills, conditions in color, the gene model underneath on the same scale, compressed
        introns, a read-count filter and keyboard focus on junctions.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/sashimi-plot`}</Code>
      </Section>

      <Section
        title="A splicing event"
        description="SMN2 skips its exon 7 in most transcripts, which is why it cannot stand in for SMN1. Ensembl splits exon 2 in two, so the classic exon 7 is number 8 here. Untreated cells (simulated reads, illustrative) mostly jump from exon 7 straight to 9; the arc below the baseline is the skip. Junctions take turns above and below, the same side in every track."
      >
        <Preview className="block">
          <SashimiPlot samples={SMN2_SAMPLES.slice(0, 1)} transcripts={[SMN2_203]} introns="compressed" />
        </Preview>
      </Section>

      <Section
        title="Conditions"
        description="Samples of one group share a color, and one depth scale is shared by every track so they compare. With a splicing modifier, exon 7 comes back: the inclusion arcs thicken and the skip thins."
      >
        <Preview className="block">
          <SashimiPlot samples={SMN2_SAMPLES} transcripts={[SMN2_203]} introns="compressed" />
        </Preview>
      </Section>

      <Section
        title="Replicates merged"
        description='mergeSashimiSamples sums or averages replicates into one track, coverage and counts alike. scale="own" lets each track fill its height when depths differ.'
      >
        <Preview className="block">
          <SashimiPlot samples={MERGED} transcripts={[SMN2_203]} introns="compressed" scale="own" />
        </Preview>
      </Section>

      <Section
        title="True scale"
        description="At scaled introns, the default, distances are genomic and a ruler can run along the top. SMN2's first intron takes most of the width, which is what compressing is for."
      >
        <Preview className="block">
          <SashimiPlot samples={SMN2_SAMPLES.slice(0, 1)} transcripts={[SMN2_203]} ruler counts={false} />
        </Preview>
      </Section>

      <Section
        title="Filtering"
        description="minCount hides junctions with fewer reads: here a rare skip of exon 6 with a handful of reads. Arcs are as thick as the square root of their share of the busiest junction."
      >
        <Preview className="block">
          <FilterDemo />
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the junctions, Up and Down the samples, Escape clears. The same junction is marked in every track, with its ends drawn through the plot, and the readout says what share of the reads leaving the donor take it."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "SashimiSample[]", "", "id, name, group, color, coverage (runs: start, end, value), junctions (intron start, end, count). 1-based, inclusive."],
            ["transcripts", "GeneModelTranscript[]", "", "The gene model under the tracks, on the same scale."],
            ["introns", '"scaled" | "compressed"', '"scaled"', "Compressed shrinks introns in the tracks and the model alike."],
            ["intronShare", "number", "0.14", "With compressed introns, the most an intron takes, as a share of all exons' length."],
            ["minCount", "number", "1", "Junctions with fewer reads are hidden."],
            ["scale", '"shared" | "own"', '"shared"', "One depth for every track, or each its own."],
            ["trackHeight", "number", "64", "The coverage's height in px."],
            ["smooth", "boolean", "true", "Coverage as a curve, a few pixels of smoothing; false draws it base by base."],
            ["counts", "boolean", "true", "Read counts on pills at the top of each arc."],
            ["ruler / exonNumbers", "boolean, boolean", "false, true", "Coordinates along the top (scaled only); numbers on the gene model."],
            ["region", "{ start, end }", "the transcripts' span", "The stretch shown."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on junctions: sample, junction, fromDonor, toAcceptor, the exons it joins and skips."],
            ["defaultSelected", "{ sample, junction }", "", "The junction in focus at first."],
            ["Helpers", "coverageFromDepths, mergeSashimiSamples, junctionExons", "", "Depths to runs; replicates to one track; the exons a junction joins on a transcript."],
          ]}
        />
      </Section>
    </>
  )
}

function FilterDemo() {
  const [min, setMin] = React.useState("1")
  return (
    <div className="grid gap-6">
      <ToggleGroup type="single" value={min} onValueChange={(v) => v && setMin(v)} aria-label="Fewest reads" className="w-fit">
        <ToggleGroupItem value="1">All junctions</ToggleGroupItem>
        <ToggleGroupItem value="10">10 reads or more</ToggleGroupItem>
      </ToggleGroup>
      <SashimiPlot samples={SMN2_SAMPLES.slice(2, 3)} transcripts={[SMN2_203]} introns="compressed" minCount={Number(min)} />
    </div>
  )
}

const SKIP = { start: SMN2_203.exons[6].end + 1, end: SMN2_203.exons[8].start - 1 }

function SelectionDemo() {
  const [focus, setFocus] = React.useState<SashimiFocus | null>(null)
  const pct = (v: number) => `${Math.round(v * 100)}%`
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={focus.junction.count.toLocaleString("en-US")}
          unit="reads"
          label={`${focus.sample.name}, ${
            focus.exons
              ? `exon ${focus.exons.from} to ${focus.exons.to}${focus.exons.skipped.length ? `, skipping ${focus.exons.skipped.join(" and ")}` : ""}`
              : "junction"
          }`}
          detail={
            <span className="type-body-sm text-muted-foreground">
              {pct(focus.fromDonor)} of the reads leaving the donor, {pct(focus.toAcceptor)} of those reaching the acceptor; intron chr5:
              {focus.junction.start.toLocaleString("en-US")}–{focus.junction.end.toLocaleString("en-US")}
            </span>
          }
        />
      ) : (
        <ChartReadout value={SMN2_SAMPLES.length} unit="samples" label={`SMN2, exon 7 at chr5:${SMN2_EXON7.start.toLocaleString("en-US")}`} />
      )}
      <SashimiPlot
        samples={SMN2_SAMPLES}
        transcripts={[SMN2_203]}
        introns="compressed"
        selectable
        defaultSelected={{ sample: "u1", junction: SKIP }}
        onActiveChange={setFocus}
        aria-label="SMN2 sashimi plot, four samples"
      />
    </div>
  )
}
