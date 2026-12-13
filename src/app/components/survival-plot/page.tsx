"use client"

import * as React from "react"
import { SurvivalPlot, type SurvivalFocus } from "@/registry/nelumbo/ui/survival-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CONTROL, SUBTYPES, TREATMENT } from "./data"

export default function SurvivalPlotPage() {
  const [focus, setFocus] = React.useState<SurvivalFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 109" title="Survival Plot">
        Kaplan–Meier curves for time to an event: a step line per group with its confidence band and censored
        subjects marked, medians where the curves cross half, the log-rank test, and the number at risk underneath.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/survival-plot`}</Code>
      </Section>

      <Section
        title="A randomised trial"
        description="Simulated: 240 patients over up to four years of follow-up. Each tick is a patient still alive when last seen. Point anywhere for each arm's survival at that time, or focus the plot and use the arrows."
      >
        <Preview className="block">
          <SurvivalPlot
            groups={[
              { name: "Treatment", ...TREATMENT, color: "blue" },
              { name: "Control", ...CONTROL, color: "orange" },
            ]}
            label="Overall survival"
            step={6}
            selectable
            onActiveChange={setFocus}
          />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.time.toFixed(0)} months: ${focus.groups.map((g) => `${g.name} ${Math.round(g.survival * 100)}% (${g.atRisk} at risk)`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Three groups, no bands" description="Subtypes of a simulated cohort, the log-rank test now with two degrees of freedom.">
        <Preview className="block">
          <SurvivalPlot groups={SUBTYPES.map((s, i) => ({ ...s, color: (["green", "purple", "red"] as const)[i] }))} ci={false} step={12} height={220} label="Disease-free survival" />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["groups", "{ name, time, event, color? }[]", "", "Each subject's follow-up time, and whether it ended in the event."],
            ["unit / maxTime / step", "string, number, number", "\"months\", the longest, chosen", "The time axis."],
            ["ci", "boolean", "true", "95% bands (Greenwood, log-log)."],
            ["riskTable", "boolean", "true", "Numbers at risk at each tick."],
            ["test", "boolean", "true", "The log-rank p, with two groups or more."],
            ["label / height / legend", "string, number, boolean", "\"Survival\", 280, true", "The legend names each group's size and median."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "The time in focus, with each group's survival and number at risk."],
            ["Helpers", "kaplanMeier, logRank, medianSurvival", "", "The estimate with its interval; the test; the median."],
          ]}
        />
      </Section>
    </>
  )
}
