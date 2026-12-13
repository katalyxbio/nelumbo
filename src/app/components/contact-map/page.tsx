"use client"

import * as React from "react"
import { ContactMap, type ContactFocus } from "@/registry/nelumbo/ui/contact-map"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BIN, CHR, DOMAINS, LOOPS, MATRIX, OE, START } from "./data"

export default function ContactMapPage() {
  const [focus, setFocus] = React.useState<ContactFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 112" title="Contact Map">
        A Hi-C contact matrix: how often each pair of positions meets in the nucleus, on a log scale, with
        topologically associating domains outlined along the diagonal and loops ringed where their anchors meet.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/contact-map`}</Code>
      </Section>

      <Section
        title="Domains and loops"
        description="Simulated: 2 Mb around MYC at 10 kb. The bright squares on the diagonal are domains; the dots at their corners are loops between CTCF sites, and one inside the MYC domain joins an enhancer to the promoter. Point at a cell, or focus the map and use the arrows."
      >
        <Preview className="block">
          <ContactMap chr={CHR} start={START} binSize={BIN} matrix={MATRIX} domains={DOMAINS} loops={LOOPS} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-center text-sm text-muted-foreground tabular-nums">
            {focus ? `${(focus.a[0] / 1e6).toFixed(2)} and ${(focus.b[0] / 1e6).toFixed(2)} Mb: ${focus.value.toLocaleString("en-US")} contacts` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Under the tracks" description="layout triangle turns the map 45° and keeps the half above the diagonal, to a depth: the shape that lines up with genome tracks.">
        <Preview className="block">
          <ContactMap layout="triangle" depth={60} chr={CHR} start={START} binSize={BIN} matrix={MATRIX} domains={DOMAINS} />
        </Preview>
      </Section>

      <Section title="Observed over expected" description="observedOverExpected divides each diagonal by its mean, so distance no longer dominates: blue is less contact than expected, red more.">
        <Preview className="block">
          <ContactMap start={START} binSize={BIN} matrix={OE} scale="ratio" max={4} size={380} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["matrix", "number[][]", "", "n × n, symmetric."],
            ["start / binSize / chr", "number, number, string", "", "The first bin's position and the bin size, in bp."],
            ["layout / depth", "\"square\" | \"triangle\", number", "\"square\", n / 3", "The full matrix, or the half above the diagonal turned 45°."],
            ["scale / max", "\"log\" | \"linear\" | \"ratio\", number", "\"log\", 98th percentile", "Ratio diverges around 1, for observed/expected."],
            ["domains", "{ start, end, label? }[]", "", "Outlined along the diagonal."],
            ["loops", "{ a, b, label? }[]", "", "Ringed where the anchors meet."],
            ["color / unit / size", "Color, string, number", "\"red\", \"contacts\", 520", ""],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "The cell in focus: both bins and the value."],
            ["Helpers", "observedOverExpected", "", "Each diagonal divided by its mean."],
          ]}
        />
      </Section>
    </>
  )
}
