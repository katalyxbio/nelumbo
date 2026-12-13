"use client"

import * as React from "react"
import { AdmixturePlot, type AdmixtureFocus } from "@/registry/nelumbo/ui/admixture-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ADMIXTURE_SAMPLES, K2, K3, K4 } from "./data"

const runs = [
  { k: 2, q: K2 },
  { k: 3, q: K3 },
  { k: 4, q: K4 },
]
const clusters = ["YRI-like", "CEU-like", "PEL-like", "CHB-like"]

export default function AdmixturePlotPage() {
  const [focus, setFocus] = React.useState<AdmixtureFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 161" title="Admixture Plot">
        Ancestry proportions from ADMIXTURE or STRUCTURE: a thin bar per individual, its shares of K ancestral clusters stacked to one, populations side by
        side, and several values of K as rows with their clusters matched so a colour keeps its meaning.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/admixture-plot`}</Code>
      </Section>

      <Section
        title="Nine populations, K = 2 to 4"
        description="Real: 180 people, 20 from each of nine 1000 Genomes populations, from the NYGC 30x call set. ADMIXTURE 1.3 was run here at K = 2, 3 and 4 on 50,492 SNPs from 66 regions across the autosomes. Clusters are named here after the reference population each one is highest in, which is all a model like this reports: nothing in the data names a cluster. Point at an individual; focus the plot and use the arrows."
      >
        <Preview className="block">
          <AdmixturePlot samples={ADMIXTURE_SAMPLES} runs={runs} clusters={clusters} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.sample} (${focus.group}) at K = ${focus.k}: ${focus.shares.map((v, c) => `${clusters[c]} ${Math.round(v * 100)}%`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One run" description="K = 4 alone, in a taller row, with the individuals left in their given order.">
        <Preview className="block">
          <AdmixturePlot samples={ADMIXTURE_SAMPLES} runs={[{ k: 4, q: K4 }]} clusters={clusters} sort={false} rowHeight={140} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<AdmixturePlot samples={[{ name: "NA19238", group: "YRI" }]} runs={[{ k: 2, q: parseQ(text) }]} clusters={["African", "Non-African"]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">parseQ(text) reads an ADMIXTURE .Q file; alignClusters(ref, q) reorders one run&apos;s clusters to match another&apos;s.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "{ name, group? }[]", "", "In the order of the rows of each run."],
            ["runs", "{ k, q: number[][], label? }[]", "", "Drawn top down; q is samples by K."],
            ["clusters", "string[]", "Cluster 1, 2, …", "Names for the chips, after alignment."],
            ["align", "boolean", "true", "Match each run's clusters to the run with the next smaller K."],
            ["sort", "boolean", "true", "Within a population, by its main cluster."],
            ["colors / rowHeight", "Color[], number", "family hues, 96", ""],
            ["selectable / onActiveChange", "boolean, (individual | null) => void", "false", "Arrows walk the individuals, Page Up and Down by 10."],
            ["Helpers", "parseQ, alignClusters", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
