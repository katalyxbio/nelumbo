"use client"

import * as React from "react"
import { ForestPlot, type ForestFocus } from "@/registry/nelumbo/ui/forest-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { META, SUBGROUPS } from "./data"

export default function ForestPlotPage() {
  const [focus, setFocus] = React.useState<ForestFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 110" title="Forest Plot">
        Effect sizes with their confidence intervals, one row each: squares sized by weight, pooled estimates as
        diamonds, the line of no effect, and the numbers beside them, for meta-analyses and subgroup analyses alike.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/forest-plot`}</Code>
      </Section>

      <Section
        title="A meta-analysis"
        description="Illustrative: the odds of type 2 diabetes per copy of the TCF7L2 risk allele in eight simulated cohorts, pooled within each ancestry (fixed effect) and across all (random effects, DerSimonian–Laird) with poolFixed and poolRandom. Point at a row, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <ForestPlot rows={META} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.label}${focus.note ? ` (${focus.note})` : ""}: OR ${focus.estimate?.toFixed(2)}${focus.weight != null ? `, ${focus.weight.toFixed(1)}% of the weight` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Subgroups of a trial" description="Hazard ratios for death by subgroup, the overall one first; an interval past the axis ends in an arrow.">
        <Preview className="block">
          <ForestPlot rows={SUBGROUPS} measure="HR (95% CI)" favours={["Treatment better", "Control better"]} domain={[0.25, 2]} color="green" />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["rows", "{ label, estimate?, lo?, hi?, weight?, kind?, note?, color? }[]", "", "kind is heading (no estimate) or summary (a diamond)."],
            ["scale", "\"ratio\" | \"difference\"", "\"ratio\"", "A log axis with no effect at 1, or a linear one at 0."],
            ["domain", "[number, number]", "from the intervals", "Intervals past it end in arrows."],
            ["measure / favours", "string, [string, string]", "\"OR (95% CI)\"", "The numbers column's head; what each side of no effect favours."],
            ["color / decimals", "Color, number", "\"blue\", 2", ""],
            ["selectable / onActiveChange", "boolean, (row | null) => void", "false", "Arrows walk the rows."],
            ["Helpers", "poolFixed, poolRandom", "", "Inverse-variance and DerSimonian–Laird pooling, with weights, Q, I² and τ²."],
          ]}
        />
      </Section>
    </>
  )
}
