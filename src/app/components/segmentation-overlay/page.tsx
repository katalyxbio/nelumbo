"use client"

import * as React from "react"
import { SegmentationOverlay, type SegmentationFocus } from "@/registry/nelumbo/ui/segmentation-overlay"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { NUCLEI } from "./data"

const IMAGE = { src: "/samples/microscopy/cells3d-z30-nuclei.png", width: 256, height: 256, alt: "Nuclei of hiPSC-derived cells" }
const AREA = { key: "area", label: "Area", unit: "µm²" }
const INTENSITY = { key: "intensity", label: "Mean intensity", digits: 0 }
const MORE = [
  { key: "circularity", label: "Circularity", digits: 2 },
  { key: "membrane", label: "Membrane signal", digits: 0 },
]

export default function SegmentationOverlayPage() {
  const [focus, setFocus] = React.useState<SegmentationFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 172" title="Segmentation Overlay">
        Objects found in an image outlined over it, beside a plot of what was measured on each; pointing at either lights both.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/segmentation-overlay`}</Code>
      </Section>

      <Section
        title="Nuclei in one plane"
        description="Real: the nuclear channel of cells3d's plane 30, segmented with scikit-image (blur, Otsu threshold, watershed to split touching nuclei): 23 objects, 10 of them cut by the image's edge and drawn dashed. Whole nuclei sit at 90 to 170 µm². The two small, bright objects in amber are the condensed chromosomes of the dividing cell, split in two by the watershed: a thing a segmentation gets wrong that this view makes plain. Point at an outline or a dot; focus the plot and use the arrows."
      >
        <Preview className="block">
          <SegmentationOverlay image={IMAGE} objects={NUCLEI} x={AREA} y={INTENSITY} more={MORE} highlight={{ ids: [9, 10], label: "Dividing" }} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Object ${focus.id}: ${focus.values.area} µm², mean ${focus.values.intensity}${focus.edge ? ", cut by the edge" : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Numbered, shape against size" description="Real: the same nuclei numbered, circularity against area, in purple. The smallest and least round objects are all ones cut by the edge.">
        <Preview className="block">
          <SegmentationOverlay image={IMAGE} objects={NUCLEI} x={AREA} y={{ key: "circularity", label: "Circularity", digits: 2 }} color="purple" numbers imageSize={280} height={260} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<SegmentationOverlay image={{ src: "/nuclei.png", width: 256, height: 256 }} objects={nuclei} x={{ key: "area", label: "Area", unit: "µm²" }} y={{ key: "intensity", label: "Mean intensity" }} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">measureOutline(outline, pixelSize) gives a polygon&apos;s area, perimeter and circularity.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["image", "{ src, width, height, alt? }", "", "Width and height in the image's pixels, the outlines' units."],
            ["objects", "{ id, outline, values, edge? }[]", "", "Outline as [x, y] pixels; values by measurement key."],
            ["x / y", "{ key, label, unit?, digits? }", "", "The two measurements plotted."],
            ["more", "Measure[]", "[]", "Listed in the tooltip."],
            ["color", "Color", "\"cyan\"", ""],
            ["highlight", "{ ids, label, color? }", "", "Objects picked out in a second hue (amber), with a chip."],
            ["numbers", "boolean", "false", "Each object's id at its centre."],
            ["imageSize / height", "number", "340, 300", ""],
            ["selectable / onActiveChange", "boolean, (object | null) => void", "false", "Arrows walk the objects by x."],
            ["Helpers", "measureOutline", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
