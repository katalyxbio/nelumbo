"use client"

import * as React from "react"
import { LineageSunburst, type LineageFocus } from "@/registry/nelumbo/ui/lineage-sunburst"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { LINEAGES } from "./data"

export default function LineageSunburstPage() {
  const [env, setEnv] = React.useState("Feces")
  const [focus, setFocus] = React.useState<LineageFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 139" title="Lineage Sunburst">
        A taxonomy as rings, kingdom in the first and family in the last: what a community is made of, at every rank at once, with each phylum in a
        hue of its own.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/lineage-sunburst`}</Code>
      </Section>

      <Section
        title="Global Patterns"
        description="Real: the mean relative abundance of every lineage down to family in the samples of one environment (Caporaso et al. 2011); lineages under 0.3% are left out. Point at an arc, or focus the plot and use the arrows: left and right between siblings, up to the parent, down to the largest child."
      >
        <Preview className="block">
          <div className="mb-4 flex flex-wrap justify-center gap-1.5">
            {Object.keys(LINEAGES).map((k) => (
              <button key={k} type="button" onClick={() => setEnv(k)} className={`h-7 rounded-full px-3 text-[0.75rem] font-[600] transition-colors ${env === k ? "bg-inverse-surface text-inverse-foreground" : "bg-surface-container text-foreground hover:bg-surface-container-high"}`}>
                {k}
              </button>
            ))}
          </div>
          <LineageSunburst key={env} data={LINEAGES[env]} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-center text-sm text-muted-foreground">{focus ? `${focus.path.slice(1).join(" › ") || "All"}: ${(focus.share * 100).toFixed(1)}% of reads` : "Nothing in focus"}</p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<LineageSunburst data={{ name: "All", value: 1, children: [{ name: "Bacteria", value: 0.99, children: [/* phyla… */] }] }} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">A node&apos;s value is its whole share, children included; whatever its children leave over stays empty.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["data", "{ name, value, children? }", "", "The root and its tree."],
            ["size / minArc", "number, number", "440, 3", "Plot size in px (it shrinks to fit); arcs narrower than minArc px are left out."],
            ["colors", "Record<string, Color>", "from the name", "Hue of a group at the second level, by name."],
            ["chips / unit", "number, string", "8, \"of all\"", "How many groups the chips list (0 hides them); the word after the share in the centre."],
            ["selectable / onActiveChange", "boolean, (node | null) => void", "false", "Arrows walk the tree."],
          ]}
        />
      </Section>
    </>
  )
}
