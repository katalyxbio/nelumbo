"use client"

import * as React from "react"
import { FrapRecovery, type FrapFocus } from "@/registry/nelumbo/ui/frap-recovery"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { DBD, HISTONE, L2, WILD_TYPE } from "./data"

const MAIN = [
  { name: "Grh, full length", ...WILD_TYPE, color: "green" as const },
  { name: "Grh DNA-binding domain", ...DBD, color: "amber" as const },
  { name: "Histone H2B", ...HISTONE, color: "blue" as const },
]
const L2_PAIR = [
  { name: "Grh, full length", ...WILD_TYPE, color: "green" as const },
  { name: "Grh L2 construct", ...L2, color: "purple" as const },
]

export default function FrapRecoveryPage() {
  const [focus, setFocus] = React.useState<FrapFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 169" title="FRAP Recovery">
        How fast and how far fluorescence comes back into a bleached spot: each condition&apos;s mean with its ± SEM band, a fitted exponential with its
        half time, and the mobile fraction in a pill.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/frap-recovery`}</Code>
      </Section>

      <Section
        title="A pioneer factor held on chromatin"
        description="Real: FRAP of the pioneer factor Grainyhead tagged with HaloTag in Drosophila wing-disc nuclei (Freund et al. 2026, Zenodo, CC BY 4.0), 8 to 25 cells per condition, each double normalised and fitted here. The DNA-binding domain alone comes back almost entirely (92%, half time 30 s); the full-length protein recovers only about half (46%, 42 s), so much of it stays bound; histone H2B, the immobile control, has barely moved after five minutes. Point at the plot; focus it and use the arrows."
      >
        <Preview className="block">
          <FrapRecovery groups={MAIN} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.time.toFixed(1)} s: ${focus.values.map((v) => `${v.name} ${v.mean.toFixed(2)}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Two constructs, no bands" description="Real: the full-length protein beside the construct the files call L2 (9 cells), without the SEM bands. It is more mobile (60%) and a little faster.">
        <Preview className="block">
          <FrapRecovery groups={L2_PAIR} bands={false} height={220} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<FrapRecovery groups={[{ name: "Wild type", time, mean, sem, n: 25, fit: fitFrap(time, mean) }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          normalizeFrap(spot, reference, background, bleachIndex) double normalises one cell to full scale; fitFrap(time, values) fits c + A(1 − e^(−t/τ)) and
          gives the mobile fraction and half time.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["groups", "{ name, time, mean, sem?, n?, fit?, color? }[]", "", "Time in seconds from the bleach, negative before it."],
            ["height", "number", "280", ""],
            ["bands", "boolean", "true", "The ± SEM bands."],
            ["fits", "boolean", "true", "Each fit, its half time and the mobile-fraction pills."],
            ["legend", "boolean", "true", "Chips with n and the half time; hovering one lights it."],
            ["selectable / onActiveChange", "boolean, (frame | null) => void", "false", "Arrows walk the frames."],
            ["Helpers", "normalizeFrap, fitFrap", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
