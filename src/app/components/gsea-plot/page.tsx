"use client"

import * as React from "react"
import { GSEAPlot, enrichmentScore, type GSEAFocus } from "@/registry/nelumbo/ui/gsea-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { HYPOXIA_SET, RANKED } from "./data"

const PROLIFERATION = ["MKI67", "TOP2A", "CCNB1", "E2F1", "MCM2", "CDC20", "PLK1", "AURKA", "BUB1", "CDK1", "MCM10", "RRM2", "TYMS", "HIST1H4C", "CENPF", "KIF11", ...RANKED.slice(4000, 12000).filter((_, i) => i % 130 === 0).map((g) => g.gene)]

export default function GSEAPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 96" title="GSEA Plot">
        A gene set enrichment result as it is read: the running enrichment score over a ranked list with its peak
        named, the set&apos;s genes as a barcode with the leading edge in color, the ranking metric beneath, and a
        focus line through all three.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/gsea-plot`}</Code>
      </Section>

      <Section
        title="Hypoxia hallmark"
        description="12,000 genes ranked by their statistic for hypoxia against normoxia (simulated, illustrative), and the 200 genes of a hypoxia set. enrichmentScore computes the running score as GSEA does; the normalized score and FDR come from your own run, shown beside the name."
      >
        <Preview className="block">
          <GSEAPlot ranked={RANKED} set={HYPOXIA_SET} name="Hallmark hypoxia" nes={2.38} padj={0.0002} ends={["Up in hypoxia", "Up in normoxia"]} />
        </Preview>
      </Section>

      <Section
        title="Negative enrichment"
        description="A set enriched at the bottom of the list peaks below zero, and its leading edge runs from the peak to the end. color sets the running score's hue."
      >
        <Preview className="block">
          <GSEAPlot ranked={RANKED} set={PROLIFERATION} name="G2/M checkpoint" nes={-1.86} padj={0.004} color="purple" height={160} />
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the set's genes in rank order, Escape clears. The readout follows the pointer."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["ranked", "{ gene, score }[]", "", "Every gene with its ranking metric; sorted here, highest first."],
            ["set", "Iterable<string>", "", "The gene set."],
            ["name / nes / padj", "string, number, number", "", "Shown over the plot, from your GSEA run."],
            ["weight", "number", "1", "The score's weight: 1 is GSEA's default, 0 the classic Kolmogorov–Smirnov."],
            ["color / colors", "accent role, { positive, negative }", "green, red and blue", "The running score's hue; the metric's."],
            ["ends", "[string, string]", "", "Names for the top and bottom of the list."],
            ["height", "number", "200", "Height of the running score panel in px."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on a rank: gene, metric, running score, in the set, in the leading edge."],
            ["Helpers", "enrichmentScore", "", "The running score, its peak, the hits and the leading edge."],
          ]}
        />
      </Section>
    </>
  )
}

const RESULT = enrichmentScore(RANKED, HYPOXIA_SET)

function SelectionDemo() {
  const [focus, setFocus] = React.useState<GSEAFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={focus.running.toFixed(2)}
          unit="running score"
          label={
            <>
              Rank {focus.rank.toLocaleString("en-US")}, <i>{focus.gene}</i>
            </>
          }
          detail={
            <span className="type-body-sm text-muted-foreground">
              Statistic {focus.score.toFixed(2)}, {focus.leadingEdge ? "in the leading edge" : focus.inSet ? "in the set" : "not in the set"}
            </span>
          }
        />
      ) : (
        <ChartReadout value={RESULT.es.toFixed(2)} unit="ES" label={`${RESULT.leadingEdge.length} leading edge genes`} />
      )}
      <GSEAPlot ranked={RANKED} set={HYPOXIA_SET} selectable onActiveChange={setFocus} height={160} aria-label="Hallmark hypoxia enrichment" />
    </div>
  )
}
