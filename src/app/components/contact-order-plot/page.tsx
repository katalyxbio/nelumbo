"use client"

import * as React from "react"
import { ContactOrderPlot, type ContactFocus } from "@/registry/nelumbo/ui/contact-order-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { PROTEINS } from "./data"

const proteins = PROTEINS.map(([id, name, length, , rco, bins]) => ({ id, name, length, rco, bins }))

export default function ContactOrderPlotPage() {
  const [focus, setFocus] = React.useState<ContactFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 145" title="Contact Order Plot">
        How far apart in the sequence the residues that touch are, protein by protein, and the contact order that sums it up: helical chains fold
        from neighbors, beta sheets reach across the whole chain.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/contact-order-plot`}</Code>
      </Section>

      <Section
        title="Six small proteins"
        description="Real: chain A of six entries from RCSB. A contact is a pair of residues at least 3 apart in the sequence with any heavy atoms within 6 Å; contact order is the mean separation of the contacts over the chain length. Myoglobin and adenylate kinase, rich in helices, sit lowest; the beta proteins ubiquitin, protein G and the tenascin domain highest. Point at a bar or a row; focus the plot and use the arrows."
      >
        <Preview className="block">
          <ContactOrderPlot proteins={proteins} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.name}: ${focus.bin == null ? `${focus.contacts} contacts, contact order ${focus.rco.toFixed(2)}` : `${Math.round(focus.from * 100)}% to ${Math.round(focus.to * 100)}% of the chain apart: ${focus.count} contacts`}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ContactOrderPlot proteins={[{ name: "Ubiquitin", length: 76, bins: [28, 66, 26 /* 20 bins */] }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">contactOrder(separations, length) gives the number from a list of contact separations; without a rco, the plot estimates it from the bins.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["proteins", "{ name, id?, length, bins, rco? }[]", "", "Contacts per bin of separation over length, 0 to 1."],
            ["sort", "\"rco\" | \"none\"", "\"rco\"", "Lowest contact order first, or as given."],
            ["color / rowHeight", "Color, number", "blue, 64", ""],
            ["selectable / onActiveChange", "boolean, (bar | null) => void", "false", "Up and Down move between proteins, Left and Right between bins."],
          ]}
        />
      </Section>
    </>
  )
}
