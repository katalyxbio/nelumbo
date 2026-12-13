"use client"

import * as React from "react"
import {
  Chromatogram,
  ChromatogramDrop,
  ChromatogramPeakTable,
  chromatogramPeaks,
  parseChromatogram,
  type ChromatogramRun as ChromatogramData,
} from "@/registry/nelumbo/ui/chromatogram"
import { ChipGroup, FilterChip } from "@/registry/nelumbo/ui/chip"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const SAMPLES = [
  { file: "ion-exchange.asc", name: "Ion exchange, ÄKTA" },
  { file: "size-exclusion.csv", name: "Size exclusion, ÄKTA" },
  { file: "alkylphenones.cdf", name: "HPLC, AIA" },
] as const

function useSample(file: string) {
  const [run, setRun] = React.useState<ChromatogramData | null>(null)
  React.useEffect(() => {
    let live = true
    fetch(`/samples/chromatograms/${file}`)
      .then((r) => r.arrayBuffer())
      .then((b) => live && setRun(parseChromatogram(b, file)))
    return () => {
      live = false
    }
  }, [file])
  return run
}

export default function ChromatogramPage() {
  return (
    <>
      <PageHeader eyebrow="Component 90" title="Chromatogram">
        A separation as the instrument recorded it: the detector&apos;s trace with every peak filled to its baseline and its retention
        on a pill, the conductivity and the gradient on scales of their own, fractions as tiles under the trace, one peak in focus with
        its readout. It opens the files instruments write: AIA, ChemStation, UNICORN, LabSolutions and CSV.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/chromatogram`}</Code>
      </Section>

      <Section
        title="A run"
        description="An ion exchange run on an ÄKTA, from UNICORN's curve export: UV at 280 and 260 nm, conductivity, the %B gradient and pH against elution volume, the injection, and the fractions collected. Peaks are found on the first absorbance (the file has no peak table); the one in focus says where it elutes, its share of the area, its height and width, and the fractions it went into, which are tinted under the trace. Hover to read every signal at a point, click a peak or a fraction, or focus the chart and use the arrow keys. The chips switch the other signals on and off; each has its value at the right."
      >
        <Preview className="block">
          <RunDemo />
        </Preview>
      </Section>

      <Section
        title="Zooming"
        description="Drag across the trace to zoom in; the scale follows the peaks in view, and a strip of the whole run appears under the chart, its window dragged to move along. Ctrl and the wheel (or a pinch) zoom around the pointer, a sideways scroll pans, + and − zoom around the peak in focus, and a double click, 0 or the button goes back to the whole run. defaultRange opens a run zoomed, range and onRangeChange control it."
      >
        <Preview className="block">
          <ZoomDemo />
        </Preview>
      </Section>

      <Section
        title="The peak table"
        description="ChromatogramPeakTable lists the peaks as integration software does: retention, height, area and its share, the width at half height, the name when the file gives one and the fractions when the run collected them. When the file carries its own peak table (AIA and LabSolutions exports do), those peaks are used as they are; otherwise they are found. Compute them once with chromatogramPeaks and give the chart and the table the same peak and onPeakChange, and a row selects its peak."
      >
        <Preview className="block">
          <TableDemo />
        </Preview>
      </Section>

      <Section
        title="Opening files"
        description="ChromatogramDrop reads what is dropped on it, or chosen, with readChromatogram, by the bytes rather than the extension. Several Agilent channels of one run (DAD1A.ch, DAD1B.ch) dropped together become one run's signals. The examples above are files too; open one of your own here."
      >
        <Preview className="block">
          <OpenDemo />
        </Preview>
        <PropsTable
          note="Formats"
          rows={[
            ["ANDI / AIA", ".cdf", "netCDF 3", "ASTM E1947, the exchange format every vendor exports (Agilent, Shimadzu, Waters, Thermo, Bruker). Its peak table comes with it."],
            ["Agilent ChemStation, OpenLab", ".ch", "130, 30, 179, 181", "One detector channel of a .D folder: DAD, VWD, FID, ADC."],
            ["Cytiva ÄKTA, UNICORN 3 to 5", ".res", "binary", "Every curve, the fractions and the injections."],
            ["Cytiva ÄKTA, UNICORN 6 and 7", ".csv, .asc, .txt", "curve export", "A volume column before each curve, UTF-16 or not, fractions and injections included."],
            ["Shimadzu LabSolutions", ".txt", "ASCII output", "Every detector channel and its peak table."],
            ["Anything else", ".csv, .txt, .tsv", "delimited", "Chromeleon, ChemStation's CSV export, a spreadsheet: a time or volume column and signals; comma, tab or semicolon, decimal comma or point."],
          ]}
        />
      </Section>

      <Section
        title="From data"
        description="A chromatogram is plain data: signals with x and y, against minutes or mL, and if you have them peaks, fractions and injections. readout={false} and summary={false} leave the chart alone."
      >
        <Preview className="block">
          <Chromatogram data={SYNTHETIC} readout={false} summary={false} height={200} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`import { Chromatogram, ChromatogramPeakTable, ChromatogramDrop, chromatogramPeaks, readChromatogram } from "@/components/ui/chromatogram"

// from a file the user picks
const run = await readChromatogram(file) // or files: several channels of one run

// one set of peaks, one peak in focus, for the chart and the table
const peaks = React.useMemo(() => chromatogramPeaks(run), [run])
const [peak, setPeak] = React.useState<number>()

<Chromatogram data={run} peaks={peaks} peak={peak} onPeakChange={setPeak} />
<ChromatogramPeakTable data={run} peaks={peaks} peak={peak} onPeakChange={setPeak} />

// or from your own arrays
<Chromatogram
  data={{
    x: "min",
    signals: [{ name: "UV 254 nm", unit: "mAU", x: times, y: values }],
    injections: [0],
  }}
/>`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["data", "Chromatogram", "", "x (\"min\" or \"mL\"), signals ({ name, unit, x, y }), and peaks, fractions, injections, meta when there are any."],
            ["peaks", "ChromatogramPeak[]", "the file's, else found", "The peaks to draw, for signals[signal]."],
            ["peak / onPeakChange", "number, (index) => void", "the largest", "The peak in focus."],
            ["signal", "number", "0", "Which signal is the main one: drawn boldest, its peaks found and its scale on the left."],
            ["defaultVisible", "number[]", "all", "The signals shown at first; the chips switch them."],
            ["range / defaultRange / onRangeChange", "[number, number] | null", "null", "The x range in view; null is the whole run."],
            ["height", "number", "280", "The trace's height in px."],
            ["readout", "boolean", "true", "The big number over the chart: the peak in focus, or the point under the pointer."],
            ["legend", "boolean", "more than one signal", "The signal chips."],
            ["fractions", "boolean", "true", "The row of fractions, when the run has them."],
            ["labels", "boolean", "true", "Retention pills over the apexes."],
            ["summary", "boolean", "true", "The line under the chart."],
          ]}
        />
        <p className="max-w-2xl type-body-sm text-muted-foreground">
          Helpers: readChromatogram (Files), parseChromatogram (an ArrayBuffer), parseAndi, parseChemStation, parseUnicornRes,
          parseChromatogramText, mergeChromatograms, findPeaks, chromatogramPeaks, fractionsIn, valueAt, signalKind, signalLabel,
          signalColors, formatX and formatSignal.
        </p>
      </Section>
    </>
  )
}

function RunDemo() {
  const run = useSample("ion-exchange.asc")
  if (!run) return <div className="h-[520px]" />
  return <Chromatogram data={run} />
}

function ZoomDemo() {
  const run = useSample("size-exclusion.csv")
  if (!run) return <div className="h-[560px]" />
  return <Chromatogram data={run} defaultRange={[6.5, 17]} />
}

function TableDemo() {
  const run = useSample("alkylphenones.cdf")
  const peaks = React.useMemo(() => (run ? chromatogramPeaks(run) : []), [run])
  const [peak, setPeak] = React.useState(3)
  if (!run) return <div className="h-[760px]" />
  return (
    <div className="grid gap-6">
      <Chromatogram data={run} peaks={peaks} peak={peak} onPeakChange={setPeak} />
      <ChromatogramPeakTable data={run} peaks={peaks} peak={peak} onPeakChange={setPeak} />
    </div>
  )
}

function OpenDemo() {
  const [sample, setSample] = React.useState<string>(SAMPLES[1].file)
  const fromSample = useSample(sample)
  const [opened, setOpened] = React.useState<ChromatogramData | null>(null)
  const run = opened ?? fromSample
  const peaks = React.useMemo(() => (run ? chromatogramPeaks(run) : []), [run])
  const [peak, setPeak] = React.useState<number>()
  React.useEffect(() => setPeak(undefined), [run])
  return (
    <div className="grid gap-6">
      <ChromatogramDrop compact onOpen={(r) => setOpened(r)} />
      <ChipGroup scroll aria-label="Example files">
        {SAMPLES.map((s) => (
          <FilterChip
            key={s.file}
            selected={!opened && sample === s.file}
            onSelectedChange={() => {
              setOpened(null)
              setSample(s.file)
            }}
          >
            {s.name}
          </FilterChip>
        ))}
        {opened && <FilterChip selected>{opened.name ?? "Your file"}</FilterChip>}
      </ChipGroup>
      {run && (
        <>
          <Chromatogram key={run.name} data={run} peaks={peaks} peak={peak} onPeakChange={setPeak} />
          <ChromatogramPeakTable data={run} peaks={peaks} peak={peak} onPeakChange={setPeak} />
          {run.format && (
            <p className="type-body-sm text-muted-foreground">
              Read as {run.format}
              {run.meta && Object.keys(run.meta).length
                ? `: ${Object.entries(run.meta)
                    .slice(0, 5)
                    .map(([k, v]) => `${k} ${v}`)
                    .join(", ")}`
                : ""}
              .
            </p>
          )}
        </>
      )}
    </div>
  )
}

// a small run made in code: three peaks on a drifting baseline
const SYNTHETIC: ChromatogramData = (() => {
  const x: number[] = []
  const y: number[] = []
  const g = (t: number, mu: number, s: number, h: number) => h * Math.exp(-((t - mu) ** 2) / (2 * s * s))
  for (let i = 0; i <= 1200; i++) {
    const t = i / 100
    x.push(t)
    y.push(2 + t * 0.3 + g(t, 2.4, 0.08, 120) + g(t, 5.1, 0.12, 64) + g(t, 5.55, 0.1, 40) + g(t, 8.8, 0.18, 92) + Math.sin(i * 1.7) * 0.4)
  }
  return { name: "Made in code", x: "min", signals: [{ name: "UV 254 nm", unit: "mAU", x, y }], injections: [0.2] }
})()
