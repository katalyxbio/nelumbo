"use client"

import * as React from "react"
import { OrthogonalViews, type OrthoPoint } from "@/registry/nelumbo/ui/orthogonal-views"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { DEPTH, PIXEL, SIZE, ZSTEP, useStack } from "./data"

export default function OrthogonalViewsPage() {
  const stack = useStack()
  const [point, setPoint] = React.useState<OrthoPoint>({ x: 64, y: 52, z: 15 })
  const channels = React.useMemo(
    () =>
      stack
        ? [
            { name: "Nuclei", data: stack.nuclei, color: "pink" as const },
            { name: "Membranes", data: stack.membranes, color: "green" as const },
          ]
        : null,
    [stack]
  )
  return (
    <>
      <PageHeader eyebrow="Component 176" title="Orthogonal Views">
        A z-stack cut three ways through one point: XY large, YZ beside it and XZ beneath, at their true proportions, with one crosshair to drag.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/orthogonal-views`}</Code>
      </Section>

      <Section
        title="Through a layer of cells"
        description="Real: scikit-image's cells3d, 30 planes of 128 × 128 (every other plane, pixels averaged in twos), 66 µm across and 17 µm deep. The side views show what one plane cannot: the cells form a single layer, the nuclei are flattened discs about 6 µm thick, and the membranes run straight up between them. Click or drag in any view; focus it and use the arrows, with Page Up and Down for the plane."
      >
        <Preview className="block">
          {channels && <OrthogonalViews width={SIZE} height={SIZE} depth={DEPTH} pixelSize={PIXEL} zStep={ZSTEP} channels={channels} point={point} onPointChange={setPoint} />}
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{`Crosshair at x ${(point.x * PIXEL).toFixed(1)}, y ${(point.y * PIXEL).toFixed(1)}, z ${(point.z * ZSTEP).toFixed(1)} µm`}</p>
        </Preview>
      </Section>

      <Section title="Nuclei alone" description="Real: the nuclear channel only, smaller.">
        <Preview className="block">{stack && <OrthogonalViews width={SIZE} height={SIZE} depth={DEPTH} pixelSize={PIXEL} zStep={ZSTEP} channels={[{ name: "Nuclei", data: stack.nuclei, color: "purple" }]} maxWidth={420} />}</Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<OrthogonalViews width={128} height={128} depth={30} pixelSize={0.52} zStep={0.58} channels={[{ name: "Nuclei", data: nuclei, color: "pink" }]} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">Channel data are z-major: index = (z × height + y) × width + x.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["width / height / depth", "number", "", "The stack's size in voxels."],
            ["channels", "{ name, data, color?, range? }[]", "", "Range defaults to 0 to the data's maximum."],
            ["pixelSize / zStep / unit", "number, number, string", "1, 1, \"µm\"", "The views keep these proportions."],
            ["point / onPointChange", "{ x, y, z }, (point) => void", "the centre", "Controlled crosshair, in voxels."],
            ["maxWidth", "number", "640", "Most width the three views take."],
          ]}
        />
      </Section>
    </>
  )
}
