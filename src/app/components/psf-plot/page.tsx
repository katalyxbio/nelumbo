"use client"

import { PsfPlot } from "@/registry/nelumbo/ui/psf-plot"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { BEAD, BEADS } from "./data"

export default function PsfPlotPage() {
  return (
    <>
      <PageHeader eyebrow="Component 177" title="PSF Plot">
        A bead imaged as a z-stack: its XY and XZ views, its profiles along x, y and z with a Gaussian fitted to each, and the full width at half
        maximum, the microscope&apos;s resolution, in pills.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/psf-plot`}</Code>
      </Section>

      <Section
        title="A widefield bead at NA 1.3"
        description="Real: a fluorescent bead from localize-psf's example data (Zenodo, CC BY), imaged widefield at 465 nm excitation with an NA 1.3 objective, 65 nm pixels and 0.25 µm planes. Its lateral FWHM is about 270 nm and its axial about 660 nm, the usual ratio of 2 to 3 for widefield. Over 58 isolated beads in the same stack the medians are 280 nm and 660 nm, near the diffraction limits for green emission at this NA (about 200 nm and 620 nm; the bead's own size widens the lateral one)."
      >
        <Preview className="block">
          <PsfPlot stack={BEAD} pixelSize={0.065} zStep={0.2496} beads={BEADS} />
        </Preview>
      </Section>

      <Section title="Without the population" description="Real: the same bead alone, in other hues.">
        <Preview className="block">
          <PsfPlot stack={BEAD} pixelSize={0.065} zStep={0.2496} colors={["cyan", "pink", "amber"]} color="purple" height={240} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<PsfPlot stack={{ width: 21, height: 21, depth: 18, data }} pixelSize={0.065} zStep={0.25} />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">
          psfProfiles(stack, pixelSize, zStep) finds the brightest voxel and the three profiles through it; fitGaussian(xs, ys) fits each and gives its FWHM.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["stack", "{ width, height, depth, data }", "", "z-major voxels around one bead."],
            ["pixelSize / zStep / unit", "number, number, string", "\"µm\"", "Lateral pixel and plane spacing."],
            ["colors", "[Color, Color, Color]", "[\"blue\", \"purple\", \"orange\"]", "For x, y and z."],
            ["color", "Color", "\"green\"", "The images' hue."],
            ["beads", "{ x, y, z: number[] }", "", "FWHMs of many beads: median and quartiles under each pill."],
            ["height", "number", "300", "Height of the plot and the XZ view."],
            ["Helpers", "fitGaussian, psfProfiles", "", ""],
          ]}
        />
      </Section>
    </>
  )
}
