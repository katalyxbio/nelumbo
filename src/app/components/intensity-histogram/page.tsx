"use client"

import * as React from "react"
import { IntensityHistogram, autoRange } from "@/registry/nelumbo/ui/intensity-histogram"
import { ImageViewer } from "@/registry/nelumbo/ui/image-viewer"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { PIXEL, SIZE, useCells3d } from "./data"

export default function IntensityHistogramPage() {
  const cells = useCells3d()
  const [ranges, setRanges] = React.useState<[number, number][] | null>(null)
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
  React.useEffect(() => {
    if (channels) setRanges(channels.map((c) => autoRange(c.data)))
  }, [channels])
  return (
    <>
      <PageHeader eyebrow="Component 171" title="Intensity Histogram">
        How an image&apos;s pixels spread over intensity, a row per channel, with the display range each is shown at as two handles to drag, and the
        share of pixels clipped at either end.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/intensity-histogram`}</Code>
      </Section>

      <Section
        title="Driving the viewer's contrast"
        description="Real: the two channels of cells3d's plane 30, counts on a log scale. The histogram and the Image Viewer share their ranges, so dragging a handle here, or the viewer's slider, changes both. The nuclear channel's tall peak at the left is the background between nuclei; most of the image sits there. Focus a handle and use the arrows to move it by a hundredth of the scale."
      >
        <Preview className="block">
          {channels && ranges && (
            <div className="grid gap-6">
              <IntensityHistogram channels={channels} ranges={ranges} onRangesChange={setRanges} />
              <ImageViewer width={SIZE} height={SIZE} pixelSize={PIXEL} channels={channels} ranges={ranges} onRangesChange={setRanges} maxHeight={320} controls={false} />
            </div>
          )}
        </Preview>
      </Section>

      <Section title="Linear counts" description="Real: the nuclear channel alone on a linear scale, where the background peak hides everything else; the reason the log scale is the default.">
        <Preview className="block">{cells && <IntensityHistogram channels={[{ name: "Nuclei", data: cells.nuclei, color: "purple" }]} log={false} bins={192} />}</Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<IntensityHistogram channels={[{ name: "Nuclei", data: nuclei, color: "pink" }]} ranges={ranges} onRangesChange={setRanges} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">histogram(data, bins, max) counts; autoRange(data, saturated) picks a range with that share of pixels clipped.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["channels", "{ name, data, color?, max? }[]", "", "Raw values; the axis runs to the largest max."],
            ["ranges / onRangesChange", "[lo, hi][], (ranges) => void", "autoRange", "The display ranges the handles move."],
            ["bins", "number", "128", ""],
            ["log", "boolean", "true", "Counts on a log scale."],
            ["rowHeight", "number", "76", ""],
            ["label", "string", "\"Intensity\"", "The axis name."],
            ["Helpers", "histogram, autoRange", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
