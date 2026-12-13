"use client"

import * as React from "react"
import { FstScan, type FstFocus } from "@/registry/nelumbo/ui/fst-scan"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CEU_CHB, CEU_YRI, LCT_GENES, YRI_CHB } from "./data"

const windows = (w: [number, number][]) => w.map(([start, fst]) => ({ start, end: start + 100000, fst }))
const two = [
  { name: "CEU vs CHB", windows: windows(CEU_CHB) },
  { name: "YRI vs CHB", windows: windows(YRI_CHB) },
]

export default function FstScanPage() {
  const [focus, setFocus] = React.useState<FstFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 162" title="Fst Scan">
        Differentiation between populations in windows along the genome, the scan that finds where selection pulled one population away from the others,
        with the windows in each pair&apos;s top tail marked and named genes under the axis.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/fst-scan`}</Code>
      </Section>

      <Section
        title="The lactase region"
        description="Real: Hudson's Fst in 100 kb windows over 8 Mb of chromosome 2 around LCT, computed here from the NYGC 30x 1000 Genomes calls for 99 CEU, 108 YRI and 103 CHB. Between Europeans and Han Chinese the highest window, 0.38, sits at 135.6 to 135.7 Mb, just upstream of LCT, inside the long haplotype that the lactase persistence sweep carried through Europe; between Yoruba and Han Chinese the same stretch is low. Windows in each pair's top 5% are dotted. Point along the scan; focus it and use the arrows."
      >
        <Preview className="block">
          <FstScan chr="2" series={two} genes={LCT_GENES} quantile={0.95} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus
              ? `${(focus.start / 1e6).toFixed(2)} to ${(focus.end / 1e6).toFixed(2)} Mb: ${focus.values.map((v) => `${v.name} ${v.fst?.toFixed(3) ?? "none"}`).join(", ")}`
              : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One pair" description="Europeans against Yoruba alone, without genes, at the default top 1%.">
        <Preview className="block">
          <FstScan chr="2" series={[{ name: "CEU vs YRI", windows: windows(CEU_YRI), color: "purple" }]} height={220} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<FstScan chr="2" series={[{ name: "CEU vs CHB", windows: windowFst(sites, 100000, 50000) }]} genes={[{ name: "LCT", start: 135788000, end: 135837000 }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">hudsonFst(p1, n1, p2, n2) gives one site&apos;s numerator and denominator; windowFst(sites, size, step) sums them into windows.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, windows: { start, end, fst }[], color? }[]", "", "One per pair of populations."],
            ["chr / region", "string, [from, to] (bp)", "", "Region defaults to the windows' extent."],
            ["genes", "{ name, start, end }[]", "", "Drawn in lanes under the axis."],
            ["quantile", "number", "0.99", "Windows above it, per pair, are dotted."],
            ["height / legend", "number, boolean", "300, true", ""],
            ["selectable / onActiveChange", "boolean, (window | null) => void", "false", "Arrows walk the windows, Page Up and Down by 20."],
            ["Helpers", "hudsonFst, windowFst", "", "Bhatia et al. 2013: a ratio of sums."],
          ]}
        />
      </Section>
    </>
  )
}
