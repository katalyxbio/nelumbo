"use client"

import * as React from "react"
import { LineProfile, type ProfileFocus } from "@/registry/nelumbo/ui/line-profile"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { LINE, MEMBRANES, NUCLEI, SPACING } from "./data"

const IMAGE = { src: "/samples/microscopy/cells3d-z30.png", width: 256, height: 256, ...LINE, alt: "hiPSC-derived cells, nuclei in magenta and membranes in green" }
const CHANNELS = [
  { name: "Nuclei", values: NUCLEI, color: "pink" as const },
  { name: "Membranes", values: MEMBRANES, color: "green" as const },
]

export default function LineProfilePage() {
  const [focus, setFocus] = React.useState<ProfileFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 167" title="Line Profile">
        Intensity along a line drawn across an image, channel by channel, with the image and its line beside it: point along the profile and a ring
        finds the place in the picture.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/line-profile`}</Code>
      </Section>

      <Section
        title="Across three cells"
        description="Real: one plane of scikit-image's cells3d (hiPSC-derived cells from the Allen Institute for Cell Science, 0.26 µm pixels), a 63 µm line averaged over 3 pixels across. Each time the line enters a nucleus the magenta rises in a broad plateau, and the green membrane signal peaks in narrow spikes at its edges and at the borders between cells. Each channel is scaled to its own range. Point at the profile or along the line; focus the plot and use the arrows."
      >
        <Preview className="block">
          <LineProfile channels={CHANNELS} spacing={SPACING} unit="µm" image={IMAGE} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.distance.toFixed(1)} µm: ${focus.values.map((v) => `${v.name} ${v.value}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Raw counts, no image" description="The same line in the camera's counts, without the picture: the nuclear stain is the brighter of the two.">
        <Preview className="block">
          <LineProfile channels={CHANNELS} spacing={SPACING} unit="µm" normalize={false} height={200} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<LineProfile channels={[{ name: "Nuclei", values: nuclei }, { name: "Membranes", values: membranes }]} spacing={0.26} unit="µm" image={{ src: "/cells.png", width: 256, height: 256, from: [8, 196], to: [248, 150] }} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">sampleLine(pixels, width, height, from, to, lineWidth) reads an image along a line, bilinear, averaged across.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["channels", "{ name, values: number[], color? }[]", "", "One value per sample along the line."],
            ["spacing / unit", "number, string", "1, \"px\"", "Distance between samples."],
            ["normalize", "boolean", "true", "Each channel to its own 0 to 1."],
            ["image", "{ src, width, height, from, to, alt? }", "", "Drawn beside with the line over it; from and to in the image's pixels."],
            ["imageSize / height", "number", "240, 260", ""],
            ["legend", "boolean", "true", "Chips with each channel's range; hovering one lights it."],
            ["selectable / onActiveChange", "boolean, (focus | null) => void", "false", "Arrows walk the samples."],
            ["Helpers", "sampleLine", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
