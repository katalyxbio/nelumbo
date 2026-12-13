"use client"

import * as React from "react"
import { KinshipMatrix, type KinshipFocus } from "@/registry/nelumbo/ui/kinship-matrix"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { IBS0, KINSHIP, KINSHIP_SAMPLES } from "./data"

export default function KinshipMatrixPage() {
  const [focus, setFocus] = React.useState<KinshipFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 163" title="Kinship Matrix">
        How closely every pair of samples is related, estimated from their genotypes: one rounded cell per pair, coloured by degree of relationship, with
        IBS0 telling parent and child from siblings.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/kinship-matrix`}</Code>
      </Section>

      <Section
        title="Six linked families"
        description="Real: 18 people from six related families of the 1000 Genomes collection, KING-robust kinship and IBS0 computed here from 323,169 SNPs of the NYGC 30x call set. Parents and children sit near 0.25 with IBS0 at zero, siblings near 0.25 with IBS0 above 0.005, and grandparents and grandchildren, who span the families that share a member, near 0.1 to 0.17. The pedigree in the 1000 Genomes sample list agrees with all of it. Kinship between unrelated Mexican-ancestry people comes out slightly positive, up to 0.1: the estimator assumes one population, and these are admixed. Point at a cell; focus the matrix and use the arrows."
      >
        <Preview className="block">
          <KinshipMatrix samples={KINSHIP_SAMPLES} kinship={KINSHIP} ibs0={IBS0} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.a} and ${focus.b}: kinship ${focus.kinship.toFixed(3)}${focus.ibs0 != null ? `, IBS0 ${focus.ibs0.toFixed(4)}` : ""}, ${focus.relationship}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Without IBS0" description="The same kinship alone: first-degree pairs are not told apart.">
        <Preview className="block">
          <KinshipMatrix samples={KINSHIP_SAMPLES} kinship={KINSHIP} color="blue" maxCell={28} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<KinshipMatrix samples={[{ name: "NA12878", group: "CEPH 1463" }]} kinship={[[0.5]]} ibs0={[[0]]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          kingRobust(g1, g2) takes two genotype vectors coded 0, 1, 2 and returns kinship and IBS0; relationship(kinship, ibs0) names the degree.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["samples", "{ name, group? }[]", "", "Samples in a group should be adjacent."],
            ["kinship", "number[][]", "", "Symmetric; the diagonal is ignored."],
            ["ibs0", "number[][]", "", "Parent and child have almost none, siblings do not."],
            ["color / maxCell / legend", "Color, number, boolean", "\"purple\", 40, true", ""],
            ["selectable / onActiveChange", "boolean, (pair | null) => void", "false", "Arrows move between cells."],
            ["Helpers", "kingRobust, relationship", "", "KING's cut-offs: 0.354, 0.177, 0.0884, 0.0442."],
          ]}
        />
      </Section>
    </>
  )
}
