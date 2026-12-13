"use client"

import * as React from "react"
import { DistanceMap, type DistanceFocus } from "@/registry/nelumbo/ui/distance-map"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { CA_A, CA_B, NUMBERS, SEQUENCE } from "./data"

export default function DistanceMapPage() {
  const [focus, setFocus] = React.useState<DistanceFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 130" title="Distance Map">
        A protein fold as the distance between every pair of residues, and two folds against each other: a design and its refold, or two models of one
        protein.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/distance-map`}</Code>
      </Section>

      <Section
        title="Two copies of p53's core domain"
        description="Real: alpha carbons of chains A (above the diagonal) and B (below) of PDB 1TUP, 194 residues present in both. Point at a cell, or focus the map and use the arrows; the same pair is ringed in the other half."
      >
        <Preview className="block">
          <DistanceMap coords={CA_A} compare={CA_B} names={["Chain A", "Chain B"]} numbers={NUMBERS} sequence={SEQUENCE} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.a} to ${focus.b}: ${focus.distance.toFixed(1)} Å in chain A${focus.compare != null ? `, ${focus.compare.toFixed(1)} Å in chain B` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Where they differ" description="mode=&quot;difference&quot; colors each pair by how far the two disagree, here up to 3 Å: the few residues the two copies place differently stand out as lines.">
        <Preview className="block">
          <DistanceMap coords={CA_A} compare={CA_B} names={["Chain A", "Chain B"]} numbers={NUMBERS} sequence={SEQUENCE} mode="difference" max={3} size={400} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["coords / matrix", "[x, y, z][] | number[][]", "", "Alpha-carbon positions in Å, or the distances themselves."],
            ["compare / compareMatrix", "[x, y, z][] | number[][]", "", "A second structure of the same residues, drawn below the diagonal."],
            ["names", "[string, string]", "Design, Refold", "Pills naming the two halves."],
            ["numbers / sequence", "number[], string", "1, 2, …", "For the axes and the pill."],
            ["mode", "\"distance\" | \"difference\"", "\"distance\"", "Difference colors how far the two disagree."],
            ["max / cutoff", "number", "32 (6), 8", "The ramp's far end; a contact's distance."],
            ["color / legend / size", "Color, boolean, number", "purple, true, 460", ""],
            ["selectable / onActiveChange", "boolean, (pair | null) => void", "false", "Arrows move along rows and columns."],
            ["Helpers", "distanceMatrix, contactsKept", "", "Distances from positions; the share of contacts another map keeps."],
          ]}
        />
      </Section>
    </>
  )
}
