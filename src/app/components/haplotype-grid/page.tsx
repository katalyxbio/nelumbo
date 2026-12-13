"use client"

import * as React from "react"
import { HaplotypeGrid, type HaplotypeFocus } from "@/registry/nelumbo/ui/haplotype-grid"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { HAPLOTYPES, LEAD, VARIANTS } from "./data"

export default function HaplotypeGridPage() {
  const [focus, setFocus] = React.useState<HaplotypeFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 104" title="Haplotype Grid">
        The haplotypes of a block, one row each and a column per variant: identical ones merged and counted, the
        allele that differs in full colour, so the few haplotypes a population carries and what sets them apart read
        at a glance.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/haplotype-grid`}</Code>
      </Section>

      <Section
        title="Distinct haplotypes"
        description="Simulated: 14 variants around rs7903146 in 1,000 phased haplotypes. Five founders make up most of them; crossovers and new mutations make the rarer ones, folded into one line below 1%. Point at a tile, or focus the grid and use the arrows."
      >
        <Preview className="block">
          <HaplotypeGrid variants={VARIANTS} haplotypes={HAPLOTYPES} mark={LEAD} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.variant.id}: ${focus.allele} on haplotype ${focus.row + 1}, carried by ${focus.count} of ${HAPLOTYPES.length}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section
        title="Every haplotype, against the commonest"
        description="The first 240 uncollapsed, alike ones together, each tile coloured where it differs from the commonest haplotype rather than from the reference."
      >
        <Preview className="block">
          <div className="max-w-xl">
            <HaplotypeGrid variants={VARIANTS} haplotypes={HAPLOTYPES.slice(0, 240)} collapse={false} against="major" color="orange" mark={LEAD} />
          </div>
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["variants", "{ id, pos?, ref?, alt? }[]", "", "The columns, in order; ref and alt are the letters in the tiles."],
            ["haplotypes", "string[]", "", "A string each, a character per variant: 0, 1, or anything else for missing."],
            ["collapse / minShare", "boolean, number", "true, 0.01", "Merge identical ones with counts; fold the rarer ones into one line."],
            ["against", "\"reference\" | \"major\"", "\"reference\"", "Colour the alternate allele, or what differs from the commonest haplotype."],
            ["color", "Color", "\"blue\"", ""],
            ["mark", "string", "", "A variant to pick out with an inverse pill."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Keyboard focus and the tile in focus: variant, haplotype, count, share, allele."],
            ["Helpers", "uniqueHaplotypes", "", "Distinct haplotypes with counts, commonest first."],
          ]}
        />
      </Section>
    </>
  )
}
