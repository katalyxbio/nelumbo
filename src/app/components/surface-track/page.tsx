"use client"

import * as React from "react"
import { SurfaceTrack, type TrackFocus } from "@/registry/nelumbo/ui/surface-track"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { HEAVY, HEAVY_BURIED, HEAVY_REGIONS, LIGHT, LIGHT_BURIED, LIGHT_REGIONS } from "./data"

export default function SurfaceTrackPage() {
  const [focus, setFocus] = React.useState<TrackFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 135" title="Surface Track">
        A value for each residue along one or more chains, with the regions beneath: here how much surface each residue of an antibody buries when
        it binds its target, and how much of it the CDRs carry.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/surface-track`}</Code>
      </Section>

      <Section
        title="Area buried by HER2"
        description="Real: each residue's solvent-accessible area in trastuzumab's Fab alone less its area in the complex with HER2 (PDB 1N8Z; Shrake–Rupley, 96 points, 1.4 Å probe), on one scale. Bars in the CDRs are in color. Point at a residue, or focus the track and use the arrows."
      >
        <Preview className="block">
          <SurfaceTrack
            chains={[
              { id: "H", label: "VH", sequence: HEAVY, values: HEAVY_BURIED, regions: HEAVY_REGIONS, color: "blue" },
              { id: "L", label: "VL", sequence: LIGHT, values: LIGHT_BURIED, regions: LIGHT_REGIONS, color: "purple" },
            ]}
            selectable
            onActiveChange={setFocus}
          />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.chain} ${focus.residue}${focus.number}${focus.region ? ` in ${focus.region}` : ""}: ${Math.round(focus.value)} Å² buried` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One chain, other units" description="unit names the axis and the readout; without regions the track is numbered, all bars in color.">
        <Preview className="block">
          <SurfaceTrack chains={[{ id: "H", label: "VH", sequence: HEAVY, values: HEAVY_BURIED.map((v) => v / 100), color: "green" }]} unit="nm²" height={90} />
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["chains", "{ id, label?, sequence?, values, regions?, start?, color? }[]", "", "One value per residue; chains share one scale."],
            ["highlight", "RegExp", "/^cdr/i", "Which region names are drawn in color; the rest are pale."],
            ["unit / max", "string, number", "\"Å²\", the largest value", ""],
            ["legend / height", "boolean, number", "true, 110", "Chips with each chain's total and its share in the regions."],
            ["selectable / onActiveChange", "boolean, (residue | null) => void", "false", "Arrows move along and between chains; Page Up and Down by ten."],
          ]}
        />
      </Section>
    </>
  )
}
