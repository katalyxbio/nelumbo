"use client"

import * as React from "react"
import { ManhattanPlot, formatP, type ManhattanFocus } from "@/registry/nelumbo/ui/manhattan-plot"
import { ChartReadout } from "@/registry/nelumbo/ui/chart"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { VARIANTS } from "./data"

const CHR10 = VARIANTS.filter((v) => v.chr === "10" || v.chr === "11")

export default function ManhattanPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 99" title="Manhattan Plot">
        A genome-wide association study along the genome: every variant&apos;s −log10 p on a canvas, chromosomes in two
        tones on alternating bands, the genome-wide line named, each locus past it named once at its lead variant, and
        focus on a variant.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/manhattan-plot`}</Code>
      </Section>

      <Section
        title="Type 2 diabetes"
        description="120,000 variants on GRCh38 (simulated, illustrative) with loci near genes real studies report. leadVariants keeps the most significant variant within 500 kb, and each is named by its gene; MC4R stays between the suggestive and genome-wide lines, so it is not. Pointing at a variant rings and names it."
      >
        <Preview className="block">
          <ManhattanPlot variants={VARIANTS} />
        </Preview>
      </Section>

      <Section
        title="A few chromosomes"
        description="Only the chromosomes with variants are drawn, so a region or a subset fills the width. labels can name chosen loci by gene or ID, color sets the hue, and suggestive={null} hides the dotted line."
      >
        <Preview className="block">
          <div className="max-w-xl">
            <ManhattanPlot variants={CHR10} labels={["TCF7L2", "rs5219"]} color="purple" suggestive={null} height={240} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Selection"
        description="selectable makes the plot one keyboard stop: Left and Right walk the loci along the genome, Escape clears, a click keeps a variant. The readout follows the pointer."
      >
        <Preview className="block">
          <SelectionDemo />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["variants", "GWASVariant[]", "", "chr, pos, p, and an id (rsID) and gene for naming."],
            ["lengths", "Record<chr, bp>", "GRCH38", "Chromosome lengths; only those with variants are drawn, in this order."],
            ["threshold / suggestive", "number, number | null", "5e-8, 1e-5", "The genome-wide line (solid, named) and the suggestive one (dotted)."],
            ["labels / window", "boolean | string[], number", "true, 500 kb", "Name each locus past the line at its lead, or the loci given; the clumping distance."],
            ["yMax / color", "number, accent role", "from the data, blue", "The axis's top (past it, triangles); the hue of both tones."],
            ["height / pointSize", "number, number", "320, from the count", "Height in px; point radius."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "", "Focus on a variant, with its −log10 p."],
            ["Helpers", "leadVariants, formatP, GRCH38", "", "Lead variants clumped by distance; 5 × 10⁻⁸ as text; chromosome lengths."],
          ]}
        />
      </Section>
    </>
  )
}

function SelectionDemo() {
  const [focus, setFocus] = React.useState<ManhattanFocus>(null)
  return (
    <div className="grid gap-6">
      {focus ? (
        <ChartReadout
          value={formatP(focus.p)}
          label={
            <>
              {focus.gene ? <i>{focus.gene}</i> : (focus.id ?? "Variant")}, chromosome {focus.chr}
            </>
          }
          detail={<span className="type-body-sm text-muted-foreground">{focus.id ? `${focus.id} at ` : "At "}{focus.pos.toLocaleString("en-US")}, −log10 p {focus.logp.toFixed(1)}</span>}
        />
      ) : (
        <ChartReadout value="9" unit="loci" label="Past 5 × 10⁻⁸" />
      )}
      <ManhattanPlot variants={VARIANTS} selectable onActiveChange={setFocus} height={260} aria-label="Type 2 diabetes GWAS" />
    </div>
  )
}
