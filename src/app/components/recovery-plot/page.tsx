"use client"

import * as React from "react"
import { RecoveryPlot, type RecoveryFocus } from "@/registry/nelumbo/ui/recovery-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BURIAL, DESIGNS, NATIVE, NUMBERS } from "./data"

// the DNA-binding loop L3 and helix H2 kept as given in the second demo
const KEPT = NUMBERS.map((n, i) => ((n >= 236 && n <= 251) || (n >= 277 && n <= 286) ? i : -1)).filter((i) => i >= 0)

export default function RecoveryPlotPage() {
  const [focus, setFocus] = React.useState<RecoveryFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 132" title="Recovery Plot">
        How often designed sequences keep the native residue, position by position, with how buried each position is: where a design run kept the
        protein and where it rewrote it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/recovery-plot`}</Code>
      </Section>

      <Section
        title="40 designs of p53's core domain"
        description="Real: 40 ProteinMPNN sequences for chain A of PDB 1TUP against the native, burial from the count of alpha carbons within 10 Å. The line is a running mean. Point at a position, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <RecoveryPlot native={NATIVE} designs={DESIGNS} burial={BURIAL} numbers={NUMBERS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus
              ? `${focus.native}${focus.number} (${focus.burial}): kept in ${Math.round(focus.recovery * 100)}% of designs; ${focus.counts
                  .slice(0, 4)
                  .map((c) => `${c.aa} ${c.n}`)
                  .join(", ")}`
              : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Kept positions, one color" description="Without burial the bars take color; fixed marks positions kept as given with a dot and leaves them out of the means.">
        <Preview className="block">
          <RecoveryPlot native={NATIVE} designs={DESIGNS} numbers={NUMBERS} fixed={KEPT} color="purple" window={0} height={180} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["native / designs", "string, string[]", "", "The native sequence and designed ones aligned to it."],
            ["burial", "(\"core\" | \"boundary\" | \"surface\")[]", "", "Colors each bar and splits the chips."],
            ["numbers / fixed", "number[], number[]", "1, 2, …", "Residue numbers; indices kept as given."],
            ["window", "number", "5", "The running mean's half-width; 0 hides it."],
            ["color / legend / height", "Color, boolean, number", "blue, true, 220", ""],
            ["selectable / onActiveChange", "boolean, (position | null) => void", "false", "Arrows walk the positions; Page Up and Down move by ten."],
            ["Helpers", "recoveryByPosition, burialFromCA", "", "Recovery and residue counts per position; burial from alpha carbons."],
          ]}
        />
      </Section>
    </>
  )
}
