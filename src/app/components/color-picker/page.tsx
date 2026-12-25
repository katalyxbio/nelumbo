"use client"

import * as React from "react"
import { ColorField, ColorPicker, ColorSwatches, formatColor, parseColor } from "@/registry/nelumbo/ui/color-picker"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"

const palette = [
  { value: "#315bbd", label: "Blue" },
  { value: "#007a8c", label: "Cyan" },
  { value: "#1c7737", label: "Green" },
  { value: "#8f6400", label: "Amber" },
  { value: "#b25000", label: "Orange" },
  { value: "#c22f2f", label: "Red" },
  { value: "#b0307c", label: "Pink" },
  { value: "#7a48c4", label: "Purple" },
]

export default function ColorPickerPage() {
  const [track, setTrack] = React.useState("#315bbd")
  const [fill, setFill] = React.useState("#007a8ccc")
  const [label, setLabel] = React.useState("#1c7737")

  return (
    <>
      <PageHeader eyebrow="Component" title="Color Picker">
        Picks any color: a saturation area, a hue slider, fields for hex, RGB, HSL and OKLCH, ready-made swatches, and
        the eyedropper where the browser has one.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/color-picker`}</Code>
      </Section>

      <Section title="Field" description="Shows the chosen color and opens the picker under it.">
        <Preview className="items-start">
          <ColorField label="Track color" value={track} onValueChange={setTrack} swatches={palette} className="w-64" />
          <ColorField label="Highlight" defaultValue="#8f640066" alpha display="rgb" swatches={palette} variant="outlined" className="w-72" />
          <ColorField label="Locked" defaultValue="#7a48c4" disabled className="w-64" />
        </Preview>
      </Section>

      <Section title="Inline" description="The picker on its own, for a side panel or a card. With alpha, a second slider sets how see-through the color is.">
        <Preview className="items-start">
          <div className="w-[19rem] rounded-xl bg-card p-5 shadow-e1">
            <ColorPicker aria-label="Fill" value={fill} onValueChange={setFill} alpha swatches={palette} />
          </div>
          <p className="type-body-md text-muted-foreground tabular-nums">{formatColor(parseColor(fill)!, "oklch")}</p>
        </Preview>
      </Section>

      <Section title="Swatches only" description="When the color has to be one of a few, skip the picker. Arrow keys move between them.">
        <Preview className="flex-col items-start">
          <ColorSwatches aria-label="Label color" swatches={palette} value={label} onValueChange={setLabel} />
          <p className="type-label-lg text-muted-foreground">{palette.find((c) => c.value === label)?.label}</p>
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`import { ColorField, ColorPicker, ColorSwatches } from "@/components/ui/color-picker"

<ColorField label="Track color" value={color} onValueChange={setColor} />

<ColorPicker aria-label="Fill" defaultValue="#315bbd" alpha swatches={["#315bbd", "#1c7737"]} />

<ColorSwatches aria-label="Label color" swatches={palette} value={color} onValueChange={setColor} />`}</Code>
      </Section>

      <Section title="Props" description="The value is a hex string, #rrggbb or #rrggbbaa. It also accepts rgb(), hsl() and oklch(), and formatColor writes it back in any of those.">
        <PropsTable
          rows={[
            ["value / defaultValue", "string", '"#3b5bdb"', "The color"],
            ["onValueChange", "(hex: string) => void", "", "Called while dragging and typing"],
            ["alpha", "boolean", "false", "Adds transparency"],
            ["formats", '("hex" | "rgb" | "hsl" | "oklch")[]', "all four", "One format hides the switcher"],
            ["swatches", "(string | { value, label })[]", "", "Required on ColorSwatches"],
            ["display", "ColorFormat", '"hex"', "ColorField only: how the field writes the color"],
          ]}
        />
      </Section>
    </>
  )
}
