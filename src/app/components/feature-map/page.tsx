"use client"

import * as React from "react"
import { FeatureMap, type Feature, type FeatureFocus } from "@/registry/nelumbo/ui/feature-map"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { FEATURES } from "./data"

const features: Feature[] = FEATURES.map(([rt, mz, log2fc, logp, intensity, name]) => ({ rt, mz, log2fc, logp, intensity, name: name || undefined }))

export default function FeatureMapPage() {
  const [focus, setFocus] = React.useState<FeatureFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 154" title="Feature Map">
        An untargeted LC-MS run as the instrument saw it: retention time across, m/z up, a dot per feature, coloured by how it changed.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/feature-map`}</Code>
      </Section>

      <Section
        title="A mutant without its defences"
        description="Real: MetaboLights MTBLS2, Arabidopsis leaves 48 hours after silver nitrate, wild type against cyp79B2/B3, which cannot make indole glucosinolates or camalexin (8 plants each). The 6,000 most intense features and every named one; coloured past a 4-fold change at p < 0.001 (Welch). The named features, indole compounds, nearly all vanish in the mutant. Point at a dot; focus the map and use the arrows to walk the named features."
      >
        <Preview className="block">
          <FeatureMap features={features} groups={["Col-0", "cyp79B2/B3"]} foldCutoff={2} pCutoff={3} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name ?? "Unnamed feature"}: m/z ${focus.mz.toFixed(4)} at ${focus.rt.toFixed(2)} min, ${(2 ** focus.log2fc).toPrecision(2)}× in the mutant, p ${(10 ** -focus.logp).toPrecision(2)}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<FeatureMap features={[{ rt: 6.55, mz: 534.17, log2fc: -7.6, logp: 14.8, intensity: 5.4 }]} groups={["Wild type", "Mutant"]} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["features", "{ rt, mz, log2fc, logp, intensity, name? }[]", "", "logp is −log10 p, intensity log10."],
            ["foldCutoff / pCutoff", "number, number", "1, 2", "In log2 and −log10: past both, a feature is coloured."],
            ["down / up", "Color, Color", '"blue", "red"', ""],
            ["groups", "[string, string]", '["Group A", "Group B"]', "The fold change is the second over the first."],
            ["labels", "number", "8", "Names written in pills, most intense first."],
            ["height", "number", "440", ""],
            ["selectable / onActiveChange", "boolean, (feature | null) => void", "false", "Arrows walk the named features."],
          ]}
        />
      </Section>
    </>
  )
}
