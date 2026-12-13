"use client"

import * as React from "react"
import { InterfaceMap, type InterfaceFocus, type InterfacePair, type InterfaceResidue } from "@/registry/nelumbo/ui/interface-map"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CONTACTS, HEAVY, HER2, LIGHT } from "./data"

const her = new Map(HER2 as [number, string][])
const paratope = (() => {
  const seen = new Set<string>()
  const rows: (InterfaceResidue & { n: number; c: string })[] = []
  for (const [c, n] of CONTACTS) {
    const id = `${c}${n}`
    if (seen.has(id)) continue
    seen.add(id)
    rows.push({ id, label: `${(c === "H" ? HEAVY : LIGHT)[n - 1]}${n}`, group: c === "H" ? "Heavy" : "Light", n, c })
  }
  return rows.sort((a, b) => (a.c === b.c ? a.n - b.n : a.c === "H" ? -1 : 1))
})()
const epitope: InterfaceResidue[] = [...new Set(CONTACTS.map(([, , h]) => h))].sort((a, b) => a - b).map((n) => ({ id: String(n), label: `${her.get(n)}${n}` }))
const pairs: InterfacePair[] = CONTACTS.map(([c, n, h]) => [`${c}${n}`, String(h)])

export default function InterfaceMapPage() {
  const [focus, setFocus] = React.useState<InterfaceFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 134" title="Interface Map">
        The contacts between two molecules at a binding interface, residue by residue: what each of the binder&apos;s residues touches and what
        touches each of the target&apos;s.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/interface-map`}</Code>
      </Section>

      <Section
        title="Trastuzumab on HER2"
        description="Real: contacts within 4.5 Å between trastuzumab's variable domains and HER2's domain IV in PDB 1N8Z (gemmi), the paratope down the side and the epitope across. Point at a cell to light its row and column, or focus the map and use the arrows."
      >
        <Preview className="block">
          <InterfaceMap rows={paratope} columns={epitope} pairs={pairs} names={["Paratope", "Epitope"]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.row.label} touches ${focus.rowTotal} HER2 ${focus.rowTotal === 1 ? "residue" : "residues"}; ${focus.column.label} is touched by ${focus.columnTotal} antibody ${focus.columnTotal === 1 ? "residue" : "residues"}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="From coordinates" description="contactPairs finds the pairs from atom positions, each residue id mapped to its atoms; the value is the number of atom pairs within the cutoff.">
        <Code>{`const pairs = contactPairs(binderAtoms, targetAtoms, 4.5)
<InterfaceMap rows={binderResidues} columns={targetResidues} pairs={pairs} color="purple" />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["rows / columns", "{ id, label, group? }[]", "", "The binder's residues down the side, in groups; the target's across the top."],
            ["pairs", "[row id, column id, value?][]", "", "Value is an atom-contact count, or 1 when omitted."],
            ["names", "[string, string]", "Binder, Target", "For the chips."],
            ["color / legend / rowHeight", "Color, boolean, number", "blue, true, 20", ""],
            ["selectable / onActiveChange", "boolean, (cell | null) => void", "false", "Arrows walk the contacts."],
            ["Helpers", "contactPairs", "", "Pairs from atom positions under a cutoff."],
          ]}
        />
      </Section>
    </>
  )
}
