"use client"

import * as React from "react"
import { DesignPlot, type DesignFocus } from "@/registry/nelumbo/ui/design-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BINDERS, CHECKS } from "./data"

export default function DesignPlotPage() {
  const [focus, setFocus] = React.useState<DesignFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 129" title="Design Plot">
        Designed proteins against the cutoffs they must pass: each check of each design a point, the pass region in the corner, and how the checks
        disagree when you point at a design.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/design-plot`}</Code>
      </Section>

      <Section
        title="Two checks of 40 designs"
        description="Simulated: redesigns of one natural domain refolded by ESMFold and by Boltz-2, passing at pLDDT 80 or more and 2 Å or less. Point at a design to light both of its checks, or focus the plot and use the arrows to walk them from the best."
      >
        <Preview className="block">
          <DesignPlot points={CHECKS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.id}: ${focus.points.map((p) => `${p.group} ${p.x.toFixed(2)} Å at ${p.y.toFixed(1)} (${p.pass ? "passes" : "fails"})`).join("; ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Other scores" description="Simulated binders: interaction PAE across, ipTM up, a linear scale; xCut, yCut and the labels say which scores and where they pass.">
        <Preview className="block">
          <DesignPlot points={BINDERS} xCut={10} yCut={0.7} xLog={false} xLabel="Interaction PAE, Å" yLabel="ipTM" groups={[{ id: "", label: "Binders", color: "purple" }]} labels={3} height={320} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["points", "{ id, x, y, group? }[]", "", "One per design and check; points sharing an id are one design."],
            ["groups", "{ id, label?, color? }[]", "the groups found", "Each check's color and shape (circle, square, triangle, diamond)."],
            ["xCut / yCut", "number", "2, 80", "The cutoffs, dotted; the pass region is between them and the good edges."],
            ["xBetter / yBetter", "\"low\" | \"high\"", "\"low\", \"high\"", "Which way each score is better."],
            ["xLabel / yLabel", "string", "CA RMSD, pLDDT", ""],
            ["xLog / xDomain / yDomain", "boolean, [number, number]", "log when all x > 0", ""],
            ["labels", "number | string[]", "4", "The best N designs named, or these ids."],
            ["legend / height", "boolean, number", "true, 380", "Chips counting the passes per check."],
            ["selectable / onActiveChange", "boolean, (design | null) => void", "false", "Arrows walk the designs from the best."],
            ["Helpers", "designPasses", "", "Whether a point passes both cutoffs."],
          ]}
        />
      </Section>
    </>
  )
}
