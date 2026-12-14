"use client"

import * as React from "react"
import { Kymograph, type KymoFocus } from "@/registry/nelumbo/ui/kymograph"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { LINE, TRACES } from "./data"

const KYMO = { src: "/samples/microscopy/bulk-water-kymograph.png", samples: 640, frames: 300, alt: "Kymograph of latex spheres diffusing in water" }
const FRAME = { src: "/samples/microscopy/bulk-water-frame0.png", width: 640, height: 424, ...LINE, band: 120 }

export default function KymographPage() {
  const [focus, setFocus] = React.useState<KymoFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 173" title="Kymograph">
        Position along a line against time, each frame&apos;s line stacked down the page, so whatever moves along it draws its path; with the frame
        and its line above, and tracked particles traced over it.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/kymograph`}</Code>
      </Section>

      <Section
        title="Spheres diffusing in water"
        description="Real: trackpy's walkthrough movie of 1 µm latex spheres in water (24 frames per second, 2.85 pixels per µm), along a 224 µm line across the first frame (a band of it shown above), inverted so the spheres are bright. Each sphere that stays on the line draws a wandering streak down the 12.5 s, and leaves it as it drifts off up or down; the slow tilt of them all is the sample drifting. The traces are trackpy's own tracks while they kept to the line. Point at the kymograph: the ring marks that place on the line."
      >
        <Preview className="block">
          <Kymograph image={KYMO} frame={FRAME} spacing={100 / 285} interval={1 / 24} traces={TRACES} onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.position.toFixed(1)} µm, ${focus.time.toFixed(2)} s${focus.trace != null ? `, particle ${focus.trace}` : ""}` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="The kymograph alone" description="Real: the same line, without the frame or traces, shorter.">
        <Preview className="block">
          <Kymograph image={KYMO} spacing={100 / 285} interval={1 / 24} height={200} color="cyan" />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<Kymograph image={{ src: "/kymo.png", samples: 640, frames: 300 }} spacing={0.35} interval={1 / 24} traces={traces} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">kymograph(frames, width, y, band) builds the rows from frames&apos; pixels along a row.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["image", "{ src, samples, frames, alt? }", "", "The kymograph: one row per frame."],
            ["spacing / unit", "number, string", "1, \"µm\"", "Distance between samples."],
            ["interval", "number (s)", "1", "Time between frames."],
            ["traces", "{ id, points: [sample, frame][] }[]", "[]", "Tracked particles on the line."],
            ["frame", "{ src, width, height, from, to, band? }", "", "The frame and its line above; band crops it to that many rows around the line."],
            ["color / height", "Color, number", "\"amber\", 300", ""],
            ["onActiveChange", "({ position, time, trace } | null) => void", "", ""],
            ["Helpers", "kymograph", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
