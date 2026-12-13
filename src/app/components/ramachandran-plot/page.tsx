"use client"

import * as React from "react"
import { RamachandranPlot, type RamaFocus } from "@/registry/nelumbo/ui/ramachandran-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { P53_B, P53_GLY } from "./data"

export default function RamachandranPlotPage() {
  const [focus, setFocus] = React.useState<RamaFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 126" title="Ramachandran Plot">
        Backbone dihedrals of a protein against the regions real structures keep to: a quick read of whether a model, or a design, has a backbone a
        protein could have.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/ramachandran-plot`}</Code>
      </Section>

      <Section
        title="p53 core domain"
        description="Real: chain B of PDB 1TUP, φ and ψ computed from its coordinates. Glycines and prolines are judged against their own regions. Point at a residue, or focus the plot and use the arrows to walk them by φ."
      >
        <Preview className="block">
          <RamachandranPlot residues={P53_B} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.residue}${focus.number} (chain ${focus.chain}): φ ${Math.round(focus.phi)}°, ψ ${Math.round(focus.psi)}°, ${focus.class} for a ${focus.kind === "gly" ? "glycine" : focus.kind === "pro" ? "proline" : focus.kind === "prepro" ? "residue before a proline" : "residue"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Glycine regions" description="kind=&quot;gly&quot; draws glycine's own regions, wider and symmetric, behind the glycines of chains A, B and C.">
        <Preview className="block">
          <RamachandranPlot residues={P53_GLY} kind="gly" color="green" size={360} />
        </Preview>
      </Section>

      <Section title="From a backbone" description="phiPsi reads the angles off N, CA and C positions, as a model returns them; a break in the chain is left out.">
        <Code>{`import { phiPsi, RamachandranPlot } from "@/components/ui/ramachandran-plot"

const residues = phiPsi(backbone) // [{ n: [x, y, z], ca, c, residue: "G", number: 12, chain: "A" }, …]
<RamachandranPlot residues={residues} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["residues", "{ phi, psi, residue?, next?, number?, chain?, kind? }[]", "", "Degrees. residue G or P, or next P, choose the regions a point is judged against."],
            ["kind", "\"general\" | \"gly\" | \"pro\" | \"prepro\"", "\"general\"", "The regions drawn behind the points."],
            ["color", "Color", "\"blue\"", "Regions and points; outliers are red."],
            ["labels / legend", "boolean", "true", "Outliers named in pills; chips counting each class."],
            ["size", "number", "440", "The plot's side at most."],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows walk the residues by φ."],
            ["Helpers", "phiPsi, dihedral, ramaKind, ramaClass", "", "Angles from a backbone; where they fall."],
          ]}
        />
      </Section>
    </>
  )
}
