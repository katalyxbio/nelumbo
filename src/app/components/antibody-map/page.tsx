"use client"

import * as React from "react"
import { AntibodyMap, type AntibodyChain, type AntibodyFocus } from "@/registry/nelumbo/ui/antibody-map"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { HEAVY, HEAVY_CONTACTS, HEAVY_EXPOSURE, HEAVY_REGIONS, LIGHT, LIGHT_CONTACTS, LIGHT_EXPOSURE, LIGHT_REGIONS } from "./data"

const CHAINS: AntibodyChain[] = [
  { id: "H", label: "VH", sequence: HEAVY, regions: HEAVY_REGIONS, contacts: HEAVY_CONTACTS, exposure: HEAVY_EXPOSURE, color: "blue" },
  { id: "L", label: "VL", sequence: LIGHT, regions: LIGHT_REGIONS, contacts: LIGHT_CONTACTS, exposure: LIGHT_EXPOSURE, color: "purple" },
]

export default function AntibodyMapPage() {
  const [focus, setFocus] = React.useState<AntibodyFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 133" title="Antibody Map">
        An antibody&apos;s variable domains along their sequence: where the frameworks and CDRs fall, which residues touch the target, and which
        motifs might not survive manufacturing.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/antibody-map`}</Code>
      </Section>

      <Section
        title="Trastuzumab"
        description="Real: the variable domains of trastuzumab in complex with HER2 (PDB 1N8Z). Cells are stronger the more of the residue is exposed in the Fab alone, ringed where they touch HER2; the strip beneath marks deamidation, isomerisation, oxidation and glycosylation motifs, named where they fall in a CDR. Point at a residue, or focus the map and use the arrows."
      >
        <Preview className="block">
          <AntibodyMap chains={CHAINS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus
              ? `${focus.chain} ${focus.residue}${focus.number}${focus.region ? ` in ${focus.region}` : ""}${focus.contact ? ", touches HER2" : ""}${focus.exposure != null ? `, ${Math.round(focus.exposure * 100)}% exposed` : ""}${focus.liabilities.length ? `, ${focus.liabilities.map((l) => l.kind.toLowerCase()).join(" and ")}` : ""}`
              : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Every liability, no exposure" description={'labels="all" names every liability, not only the CDR ones; without exposure the cells take one tone.'}>
        <Preview className="block">
          <AntibodyMap chains={[{ ...CHAINS[0], exposure: undefined }]} labels="all" />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["chains", "{ id, label?, sequence, regions?, contacts?, exposure?, start?, color? }[]", "", "Regions are index ranges named FR1, CDR1, …; contacts are residue numbers; exposure 0 to 1 per residue."],
            ["liabilities / labels", "boolean, \"all\" | \"cdr\" | \"none\"", "true, \"cdr\"", "Sequence liabilities and which are named in pills."],
            ["legend / cellHeight", "boolean, number", "true, 22", "Chips with each CDR's contacts and the CDR liabilities."],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows move along and between chains; Page Up and Down by ten."],
            ["Helpers", "findLiabilities, cdrLengths", "", "A chain's liability motifs; its CDR lengths."],
          ]}
        />
      </Section>
    </>
  )
}
