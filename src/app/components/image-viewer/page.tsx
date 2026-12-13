"use client"

import * as React from "react"
import { ImageViewer, type ImageFocus } from "@/registry/nelumbo/ui/image-viewer"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { PIXEL, SIZE, useCells3d } from "./data"

export default function ImageViewerPage() {
  const cells = useCells3d()
  const [focus, setFocus] = React.useState<ImageFocus>(null)
  const channels = React.useMemo(
    () =>
      cells
        ? [
            { name: "Nuclei", data: cells.nuclei, color: "pink" as const },
            { name: "Membranes", data: cells.membranes, color: "green" as const },
          ]
        : null,
    [cells]
  )
  return (
    <>
      <PageHeader eyebrow="Component 170" title="Image Viewer">
        A multichannel fluorescence image drawn from its raw values: each channel in its hue with its own contrast, a scale bar, zoom and pan, and every
        channel&apos;s value under the pointer.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/image-viewer`}</Code>
      </Section>

      <Section
        title="Nuclei and membranes"
        description="Real: one plane of scikit-image's cells3d (hiPSC-derived cells from the Allen Institute for Cell Science), 256 × 256 pixels of 0.26 µm, both channels as the camera's 16-bit counts. Each starts at its automatic range (0.35% of pixels saturated); drag a slider to change it, press a chip to hide a channel, scroll or use the buttons to zoom (past 3× the pixels show square) and double-click to fit."
      >
        <Preview className="block">
          {channels && <ImageViewer width={SIZE} height={SIZE} pixelSize={PIXEL} channels={channels} maxHeight={440} onActiveChange={setFocus} />}
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Pixel ${focus.x}, ${focus.y}: ${focus.values.map((v) => `${v.name} ${v.value}`).join(", ")}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="One channel, no controls" description="Real: the membrane channel alone, without the rows beneath, as a figure would show it.">
        <Preview className="block">{cells && <ImageViewer width={SIZE} height={SIZE} pixelSize={PIXEL} channels={[{ name: "Membranes", data: cells.membranes, color: "green" }]} controls={false} maxHeight={300} />}</Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<ImageViewer width={256} height={256} pixelSize={0.26} channels={[{ name: "Nuclei", data: nuclei, color: "pink" }, { name: "Membranes", data: membranes, color: "green" }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">autoRange(data, saturated) gives the display range ImageJ&apos;s Auto would.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["width / height", "number", "", "The image's size in pixels."],
            ["channels", "{ name, data, color?, max? }[]", "", "Row-major raw values; max is the slider's end (the data's maximum by default)."],
            ["pixelSize / unit", "number, string", "none, \"µm\"", "Without a pixel size there is no scale bar."],
            ["ranges / onRangesChange", "[lo, hi][], (ranges) => void", "autoRange", "Controlled contrast."],
            ["visible / onVisibleChange", "boolean[], (visible) => void", "all", "Controlled channel visibility."],
            ["maxHeight", "number", "520", "Most height the image takes."],
            ["controls", "boolean", "true", "A chip, a range slider and Auto per channel."],
            ["onActiveChange", "(pixel | null) => void", "", "The pixel under the pointer and every channel's value."],
            ["Helpers", "autoRange", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
