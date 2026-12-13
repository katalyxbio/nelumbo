"use client"

import * as React from "react"
import { Pedigree, type PedigreeFocus } from "@/registry/nelumbo/ui/pedigree"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BRCA, FAM, FROM_FAM } from "./data"

export default function PedigreePage() {
  const [focus, setFocus] = React.useState<PedigreeFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 103" title="Pedigree">
        A family drawn with the standard symbols: squares, circles and diamonds for sex, filled for affected, sliced
        when there are several traits, with carriers, deaths and the proband marked, laid out from the parents given.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/pedigree`}</Code>
      </Section>

      <Section
        title="Two traits"
        description="Illustrative: hereditary breast and ovarian cancer over three generations. Someone with both is split in two; the dot marks a tested carrier of the BRCA1 variant, and the notes under each person are free text. Point at someone, or focus the family and use the arrows (Up for a parent, Down for a child)."
      >
        <Preview className="block">
          <Pedigree
            people={BRCA}
            traits={[
              { name: "Breast cancer", color: "pink" },
              { name: "Ovarian cancer", color: "purple" },
            ]}
            selectable
            onActiveChange={setFocus}
          />
          <p className="mt-3 text-sm text-muted-foreground">{focus ? `${focus.number}, generation ${focus.generation}${focus.notes?.length ? `: ${focus.notes.join(", ")}` : ""}` : "Nobody in focus"}</p>
        </Preview>
      </Section>

      <Section title="From a PLINK .fam" description="parseFam reads the six columns PLINK writes. Here an autosomal recessive pattern: unaffected parents with two affected children.">
        <Preview className="block">
          <div className="max-w-xl">
            <Pedigree people={FROM_FAM} color="blue" />
          </div>
        </Preview>
        <Code>{FAM}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["people", "PedigreePerson[]", "", "id, sex, father, mother, spouse, affected, carrier, deceased, proband, name, notes."],
            ["traits", "{ name, color }[]", "one, in color", "What affected names; several split the symbol into slices."],
            ["color", "Color", "\"red\"", "The single trait's colour."],
            ["unit", "number", "76", "Room per person in px, at most; the family scrolls sideways past the width."],
            ["legend", "boolean", "true", "Traits, and carrier, deceased and proband when present."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Keyboard focus and the person in focus, with generation and number."],
            ["Helpers", "parseFam", "", "A PLINK .fam (or .ped's first six columns) to people."],
          ]}
        />
      </Section>
    </>
  )
}
