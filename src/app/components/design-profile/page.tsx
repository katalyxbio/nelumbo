"use client"

import * as React from "react"
import { DesignProfile, type ProfileFocus } from "@/registry/nelumbo/ui/design-profile"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { ALPHABET, NATIVE, NUMBERS, PROBS } from "./data"

// the DNA-binding loop L3 and helix H2 kept as given in the second demo
const KEPT = NUMBERS.map((n, i) => ((n >= 236 && n <= 251) || (n >= 277 && n <= 286) ? i : -1)).filter((i) => i >= 0)

export default function DesignProfilePage() {
  const [focus, setFocus] = React.useState<ProfileFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 131" title="Design Profile">
        What a sequence design model would put at each position of a backbone, against the residue nature put there: where it agrees, where it would
        change it, and how sure it is.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/design-profile`}</Code>
      </Section>

      <Section
        title="p53's core domain, redesigned"
        description="Real: ProteinMPNN's probabilities for chain A of PDB 1TUP (chain B kept as context), the mean of 40 samples at temperature 0.1. The native residue is the dot in each column; orange ticks above mark where the top choice differs. Point at a column, or focus the profile and use the arrows."
      >
        <Preview className="block">
          <DesignProfile probs={PROBS} alphabet={ALPHABET} native={NATIVE} numbers={NUMBERS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.native}${focus.number}: ${focus.top.map((t) => `${t.aa} ${Math.round(t.p * 100)}%`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section
        title="Wide columns, kept positions"
        description="cellWidth={14} gives each column room for the native and top-choice letters, and the profile scrolls across; fixed dims positions kept as given, here the DNA-binding loop L3 and helix H2."
      >
        <Preview className="block">
          <DesignProfile probs={PROBS} alphabet={ALPHABET} native={NATIVE} numbers={NUMBERS} fixed={KEPT} cellWidth={14} color="purple" legend={false} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["probs", "number[][]", "", "Positions × letters, each row summing to 1: ProteinMPNN's --save_probs, averaged."],
            ["alphabet", "string", "ProteinMPNN's", "The order of each row's letters."],
            ["native", "string", "", "A dot in each column; the native and top-choice letters above."],
            ["numbers / fixed", "number[], number[]", "1, 2, …", "Residue numbers; indices kept as given, dimmed."],
            ["color / legend", "Color, boolean", "blue, true", ""],
            ["cellWidth / cellHeight", "number", "6, 12", "A column's least width (it scrolls past the width) and a row's height."],
            ["selectable / onActiveChange", "boolean, (column | null) => void", "false", "Arrows walk the positions; Page Up and Down move by ten."],
            ["Helpers", "profileFrom, topChoice, MPNN_ALPHABET", "", "Frequencies from designed sequences; the likeliest letters."],
          ]}
        />
      </Section>
    </>
  )
}
