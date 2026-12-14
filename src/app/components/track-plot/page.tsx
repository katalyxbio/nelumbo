"use client"

import * as React from "react"
import { TrackPlot, type TrackFocus } from "@/registry/nelumbo/ui/track-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { TRACKS } from "./data"

const IMAGE = { src: "/samples/microscopy/bulk-water-frame0.png", width: 640, height: 424, alt: "Latex spheres in water, first frame" }

export default function TrackPlotPage() {
  const [focus, setFocus] = React.useState<TrackFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 174" title="Track Plot">
        Particle trajectories over the image they were found in, each deepening in colour with time; point at one for how long it was followed, how far
        it went and its own diffusion coefficient.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/track-plot`}</Code>
      </Section>

      <Section
        title="Spheres diffusing in water"
        description="Real: trackpy's walkthrough movie (1 µm latex spheres, 24 frames per second), tracked with trackpy as in its walkthrough; the 114 particles followed for 200 frames or more, every 4th frame. Each wanders a few µm without a preferred direction, though together they share a slow drift to the right. Each track's D comes from the first lags of its own MSD, so it scatters around the ensemble's 0.40 µm²/s (MSD Plot). Point at a track; focus the plot and use the arrows."
      >
        <Preview className="block">
          <TrackPlot image={IMAGE} tracks={TRACKS} pixelSize={100 / 285} fps={24} selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `Track ${focus.id}: ${focus.seconds.toFixed(1)} s, ${focus.displacement.toFixed(1)} µm from start, D ${focus.D.toFixed(2)} µm²/s` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Followed the whole movie" description="Real: only the tracks that last 12 seconds (288 frames) or more, in cyan.">
        <Preview className="block">
          <TrackPlot image={IMAGE} tracks={TRACKS} pixelSize={100 / 285} fps={24} minLength={73} color="cyan" maxWidth={480} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<TrackPlot image={{ src: "/frame.png", width: 640, height: 424 }} tracks={[{ id: 1, points: [[x, y, frame]] }]} pixelSize={0.35} fps={24} />`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["image", "{ src, width, height, alt? }", "", "Tracks are in its pixels."],
            ["tracks", "{ id, points: [x, y, frame][] }[]", "", ""],
            ["pixelSize / unit / fps", "number, string, number", "1, \"µm\", 1", "For distances, times and each track's D."],
            ["minLength", "number", "0", "Points a track needs to be drawn."],
            ["color / maxWidth", "Color, number", "\"amber\", 720", ""],
            ["selectable / onActiveChange", "boolean, (track | null) => void", "false", "Arrows walk the tracks."],
          ]}
        />
      </Section>
    </>
  )
}
