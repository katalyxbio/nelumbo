"use client"

import * as React from "react"
import { SyntenyPlot, type SyntenyFocus } from "@/registry/nelumbo/ui/synteny-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { A, B, BLOCKS } from "./data"

export default function SyntenyPlotPage() {
  const [focus, setFocus] = React.useState<SyntenyFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 125" title="Synteny Plot">
        Two genomes or assemblies laid against each other through the blocks they share, as ribbons between two rows of chromosomes or as a dot
        plot, so fusions, translocations and inversions read as shapes.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/synteny-plot`}</Code>
      </Section>

      <Section
        title="Ribbons"
        description="Simulated: species B keeps A's chromosome 1 but for an inversion, fuses A's 2 and 5 (5 turned around), and swaps the ends of 3 and 4. Point at a ribbon or a chromosome, or focus the plot and use the arrows to walk A's chromosomes."
      >
        <Preview className="block">
          <SyntenyPlot a={A} b={B} blocks={BLOCKS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus?.block
              ? `A ${focus.block.a} to B ${focus.block.b}${focus.block.strand === "-" ? ", inverted" : ""}`
              : focus?.chromosome
                ? `${focus.chromosome.genome === "a" ? A.name : B.name} chromosome ${focus.chromosome.name}`
                : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Dot plot" description="layout=&quot;dot&quot;: A across, B up; the inversion falls where the rest rise.">
        <Preview className="block">
          <SyntenyPlot a={A} b={B} blocks={BLOCKS} layout="dot" />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["a / b", "{ name, chromosomes: { name, length }[] }", "", "In the order they are drawn."],
            ["blocks", "{ a, aStart, aEnd, b, bStart, bEnd, strand?, identity? }[]", "", "Shared blocks, from a whole-genome aligner or a synteny caller."],
            ["layout", "\"ribbon\" | \"dot\"", "\"ribbon\"", ""],
            ["colors", "{ same?, inverted? }", "blue, orange", ""],
            ["height", "number", "260, or square for dot", ""],
            ["selectable / onActiveChange", "boolean, ({ block, chromosome } | null) => void", "false", "Arrows walk A's chromosomes."],
          ]}
        />
      </Section>
    </>
  )
}
