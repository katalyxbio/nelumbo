"use client"

import * as React from "react"
import { RadioGroup as RadioGroupPrimitive, Slider as SliderPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { channels, formatColor, hsvToRgb, parseColor, rgbToHsv, rgbToOklch, toHex, type ColorFormat, type Hsva, type Rgba } from "@/registry/nelumbo/ui/color"
import { FieldShell, type FieldShellOptions } from "@/registry/nelumbo/ui/field-shell"
import { Icon } from "@/registry/nelumbo/ui/icon"
import { IconButton } from "@/registry/nelumbo/ui/icon-button"
import { Input } from "@/registry/nelumbo/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/registry/nelumbo/ui/popover"
import { SegmentedButton, SegmentedButtonItem } from "@/registry/nelumbo/ui/segmented-button"

/**
 * Nelumbo Color Picker
 *
 *   <ColorField label="Track color" value={color} onValueChange={setColor} swatches={brand} />
 *   <ColorPicker aria-label="Fill" defaultValue="#3b5bdb" alpha />
 *   <ColorSwatches aria-label="Label color" swatches={brand} value={color} onValueChange={setColor} />
 *
 * - `ColorField`: a form field showing the color; it opens the picker in a popover.
 * - `ColorPicker`: the picker itself, for a panel or a card.
 * - `ColorSwatches`: only a set of choices, when the color should be one of a few.
 *
 * The value is a hex string (#rrggbb, or #rrggbbaa with `alpha`). Any of hex,
 * rgb(), hsl() or oklch() can be given or typed; `formatColor` turns the value
 * back into the other forms.
 */

type Swatch = string | { value: string; label: string }

const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 }
const read = (value: string, alpha: boolean): Rgba => {
  const c = parseColor(value) ?? BLACK
  return alpha ? c : { ...c, a: 1 }
}

// shows through see-through colors
const CHECKS = "repeating-conic-gradient(var(--surface-container-highest) 0 25%, var(--card) 0 50%) 0 0 / 8px 8px"
const paint = (color: string) => `linear-gradient(${color}, ${color}), ${CHECKS}`

/** A white ring around the chosen color, readable on any part of the area. */
const THUMB = "size-6 rounded-full border-[3px] border-white shadow-[0_1px_4px_rgb(0_0_0/0.45),inset_0_0_0_1px_rgb(0_0_0/0.15)]"

/* ------------------------------------------------------------ ColorSwatches */

type ColorSwatchesProps = Omit<React.ComponentProps<typeof RadioGroupPrimitive.Root>, "value" | "defaultValue" | "onValueChange"> & {
  swatches: Swatch[]
  value?: string
  defaultValue?: string
  onValueChange?: (hex: string) => void
}

function ColorSwatches({ swatches, value, defaultValue, onValueChange, className, ...props }: ColorSwatchesProps) {
  const [own, setOwn] = React.useState(defaultValue ?? "")
  const current = parseColor(value ?? own)
  return (
    <RadioGroupPrimitive.Root
      data-slot="color-swatches"
      value={current ? toHex(current) : ""}
      onValueChange={(hex) => {
        setOwn(hex)
        onValueChange?.(hex)
      }}
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
      {swatches.map((swatch) => {
        const { value: color, label } = typeof swatch === "string" ? { value: swatch, label: swatch } : swatch
        const rgb = read(color, true)
        const hex = toHex(rgb)
        return (
          <RadioGroupPrimitive.Item
            key={hex + label}
            value={hex}
            aria-label={label}
            title={label}
            className={cn(
              "group/swatch tactile grid size-8 cursor-pointer place-items-center rounded-full outline-none",
              // the chosen one turns into a rounded square, as a selected icon button does
              "transition-[border-radius,scale] duration-300 ease-(--ease-spring) data-[state=checked]:rounded-[10px] motion-reduce:transition-none",
              "shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--foreground)_12%,transparent)]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40"
            )}
            style={{ background: paint(hex) }}
          >
            <RadioGroupPrimitive.Indicator asChild>
              <span className="grid animate-in zoom-in-50 duration-200">
                <Icon name="check" size={20} className={rgb.a > 0.5 && rgbToOklch(rgb).l < 0.66 ? "text-white" : "text-black"} />
              </span>
            </RadioGroupPrimitive.Indicator>
          </RadioGroupPrimitive.Item>
        )
      })}
    </RadioGroupPrimitive.Root>
  )
}

/* --------------------------------------------------- the saturation area */

function ColorArea({ hsva, onChange, disabled }: { hsva: Hsva; onChange: (next: Hsva) => void; disabled?: boolean }) {
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = (n: number) => Math.min(1, Math.max(0, n))
    onChange({ ...hsva, s: at((e.clientX - box.left) / box.width), v: at(1 - (e.clientY - box.top) / box.height) })
  }
  const percent = (n: number) => `${Math.round(n * 100)}%`
  return (
    <div
      data-slot="color-area"
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Saturation and brightness"
      aria-disabled={disabled || undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(hsva.s * 100)}
      aria-valuetext={`Saturation ${percent(hsva.s)}, brightness ${percent(hsva.v)}`}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return
        e.preventDefault()
        e.currentTarget.focus({ preventScroll: true })
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
      }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 0.1 : 0.01
        const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
        const d = by[e.key]
        if (!d || disabled) return
        e.preventDefault()
        onChange({ ...hsva, s: Math.min(1, Math.max(0, hsva.s + d[0])), v: Math.min(1, Math.max(0, hsva.v + d[1])) })
      }}
      className="group/area relative h-40 w-full cursor-crosshair touch-none rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsva.h} 100% 50%)` }}
    >
      <span
        aria-hidden
        className={cn(THUMB, "pointer-events-none absolute -translate-1/2 transition-[scale] duration-200 ease-(--ease-spring) group-active/area:scale-125 motion-reduce:transition-none")}
        style={{ left: percent(hsva.s), top: percent(1 - hsva.v), background: toHex(hsvToRgb({ ...hsva, a: 1 })) }}
      />
    </div>
  )
}

/* -------------------------------------------------- hue and alpha sliders */

function ChannelSlider({
  label,
  value,
  max,
  onChange,
  track,
  thumb,
  text,
  disabled,
}: {
  label: string
  value: number
  max: number
  onChange: (v: number) => void
  track: string
  thumb: string
  text: string
  disabled?: boolean
}) {
  return (
    <SliderPrimitive.Root
      value={[value]}
      max={max}
      disabled={disabled}
      onValueChange={([v]) => onChange(v)}
      className="relative flex h-6 w-full cursor-pointer touch-none items-center select-none data-disabled:cursor-not-allowed"
    >
      <SliderPrimitive.Track className="relative h-4 grow rounded-full" style={{ background: track }} />
      <SliderPrimitive.Thumb
        aria-label={label}
        aria-valuetext={text}
        className={cn(THUMB, "relative block outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring")}
        style={{ background: thumb }}
      />
    </SliderPrimitive.Root>
  )
}

/* ---------------------------------------------------------------- fields */

/** A text field that applies what you type as soon as it reads as a value, and tidies itself on blur. */
function DraftInput({ label, shown, apply, className, disabled }: { label: string; shown: string; apply: (text: string) => void; className?: string; disabled?: boolean }) {
  const [draft, setDraft] = React.useState<string | null>(null)
  return (
    <Input
      size="xs"
      label={label}
      placeholder=""
      className={className}
      disabled={disabled}
      value={draft ?? shown}
      spellCheck={false}
      autoComplete="off"
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        setDraft(e.target.value)
        apply(e.target.value)
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          setDraft(null)
        }
      }}
    />
  )
}

const NAMES = {
  rgb: ["Red", "Green", "Blue"],
  hsl: ["Hue", "Saturation", "Lightness"],
  oklch: ["Lightness", "Chroma", "Hue"],
}

function Values({ color, format, alpha, onColor, disabled }: { color: Rgba; format: ColorFormat; alpha: boolean; onColor: (c: Rgba) => void; disabled?: boolean }) {
  if (format === "hex")
    return (
      <DraftInput
        label="Hex"
        disabled={disabled}
        className="[&_input]:font-mono"
        shown={toHex(color)}
        apply={(text) => {
          // wait for a whole value: "#12" on the way to "#123456" is not one yet
          if (/^#?[0-9a-f]{1,5}$/i.test(text.trim())) return
          const next = parseColor(text)
          if (next) onColor(next)
        }}
      />
    )

  const values = channels(color, format)
  const all = [...NAMES[format], ...(alpha ? ["Alpha"] : [])]
  return (
    <div className="flex gap-1.5">
      {all.map((name, i) => (
        <div key={format + name} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <DraftInput
            label={name}
            disabled={disabled}
            className="[&_input]:text-center [&_input]:tabular-nums [&_[data-slot=field-container]]:px-1"
            shown={i === 3 ? `${Math.round(color.a * 100)}%` : String(values[i])}
            apply={(text) => {
              const n = Number(text.trim().replace(/%$/, ""))
              if (!text.trim() || Number.isNaN(n)) return
              if (i === 3) return onColor({ ...color, a: Math.min(1, Math.max(0, n / 100)) })
              const next = values.map((v, k) => (k === i ? n : v))
              const css = format === "hsl" ? `hsl(${next[0]} ${next[1]}% ${next[2]}%)` : `${format}(${next.join(" ")})`
              const parsed = parseColor(css)
              if (parsed) onColor({ ...parsed, a: color.a })
            }}
          />
          <span aria-hidden className="type-label-sm text-muted-foreground">
            {name[0]}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ----------------------------------------------------------- ColorPicker */

type EyeDropperWindow = Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }

type ColorPickerProps = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (hex: string) => void
  /** Adds a slider and a field for how see-through the color is. */
  alpha?: boolean
  /** The formats offered in the switcher. One format hides the switcher. */
  formats?: ColorFormat[]
  /** Ready-made colors under the fields. */
  swatches?: Swatch[]
  disabled?: boolean
}

function ColorPicker({
  value,
  defaultValue = "#3b5bdb",
  onValueChange,
  alpha = false,
  formats = ["hex", "rgb", "hsl", "oklch"],
  swatches,
  disabled,
  className,
  ...props
}: ColorPickerProps) {
  // Hue and saturation are kept here: a hex string forgets them for grays and black.
  const [state, setState] = React.useState(() => ({ seen: value, hsva: rgbToHsv(read(value ?? defaultValue, alpha)) }))
  let hsva = state.hsva
  if (value !== state.seen) {
    const incoming = read(value ?? defaultValue, alpha)
    if (toHex(incoming) !== toHex(hsvToRgb(hsva))) hsva = rgbToHsv(incoming)
    setState({ seen: value, hsva })
  }
  const color = hsvToRgb(hsva)
  const hex = toHex(color)

  const set = (next: Hsva) => {
    setState((s) => ({ ...s, hsva: next }))
    const out = toHex(hsvToRgb(next))
    if (out !== hex) onValueChange?.(out)
  }
  const setColor = (next: Rgba) => {
    const hsv = rgbToHsv(alpha ? next : { ...next, a: 1 })
    // a gray keeps the hue you were on, so the area doesn't jump to red
    set(hsv.s === 0 ? { ...hsv, h: hsva.h } : hsv)
  }

  const [format, setFormat] = React.useState<ColorFormat>(formats[0] ?? "hex")
  const [canPick, setCanPick] = React.useState(false)
  React.useEffect(() => setCanPick(Boolean((window as EyeDropperWindow).EyeDropper)), [])
  const pick = async () => {
    const Dropper = (window as EyeDropperWindow).EyeDropper
    if (!Dropper) return
    try {
      const { sRGBHex } = await new Dropper().open()
      const picked = parseColor(sRGBHex)
      if (picked) setColor({ ...picked, a: color.a })
    } catch {
      // the person pressed Escape
    }
  }

  const solid = toHex({ ...color, a: 1 })
  return (
    <div
      data-slot="color-picker"
      role="group"
      className={cn("flex w-full flex-col gap-4", disabled && "pointer-events-none opacity-40", className)}
      {...props}
    >
      <ColorArea hsva={hsva} onChange={set} disabled={disabled} />

      <div className="flex items-center gap-3">
        {canPick && <IconButton variant="secondary" shape="square" icon="colorize" label="Pick from the screen" onClick={pick} disabled={disabled} />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <ChannelSlider
            label="Hue"
            max={359}
            value={Math.round(hsva.h) % 360}
            text={`${Math.round(hsva.h)} degrees`}
            disabled={disabled}
            onChange={(h) => set({ ...hsva, h })}
            track="linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)"
            thumb={`hsl(${hsva.h} 100% 50%)`}
          />
          {alpha && (
            <ChannelSlider
              label="Alpha"
              max={100}
              value={Math.round(hsva.a * 100)}
              text={`${Math.round(hsva.a * 100)}%`}
              disabled={disabled}
              onChange={(a) => set({ ...hsva, a: a / 100 })}
              track={`linear-gradient(to right, transparent, ${solid}), ${CHECKS}`}
              thumb={paint(hex)}
            />
          )}
        </div>
        <span aria-hidden data-slot="color-preview" className="size-10 shrink-0 rounded-md" style={{ background: paint(hex) }} />
      </div>

      {formats.length > 1 && (
        <SegmentedButton type="single" size="sm" aria-label="Color format" className="w-full" value={format} onValueChange={(f) => setFormat(f as ColorFormat)} disabled={disabled}>
          {formats.map((f) => (
            <SegmentedButtonItem key={f} value={f} check={false} className="[--seg-px:0.25rem]">
              {f === "hex" ? "Hex" : f.toUpperCase()}
            </SegmentedButtonItem>
          ))}
        </SegmentedButton>
      )}

      <Values color={color} format={format} alpha={alpha} onColor={setColor} disabled={disabled} />

      {swatches && swatches.length > 0 && <ColorSwatches aria-label="Presets" className="grid grid-cols-8 justify-items-center gap-x-0 [&>button]:size-7" swatches={swatches} value={hex} onValueChange={(v) => setColor(read(v, alpha))} disabled={disabled} />}
    </div>
  )
}

/* ------------------------------------------------------------ ColorField */

type ColorFieldProps = Omit<FieldShellOptions, "trailing" | "icon"> &
  Pick<ColorPickerProps, "value" | "defaultValue" | "onValueChange" | "alpha" | "formats" | "swatches" | "disabled"> & {
    /** How the field writes the color. */
    display?: ColorFormat
    name?: string
    id?: string
    className?: string
    "aria-label"?: string
  }

function ColorField({
  value,
  defaultValue = "#3b5bdb",
  onValueChange,
  alpha = false,
  formats,
  swatches,
  display = "hex",
  disabled,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  label,
  variant,
  indicator,
  size,
  description,
  error,
}: ColorFieldProps) {
  const [own, setOwn] = React.useState(defaultValue)
  const current = value ?? own
  const color = read(current, alpha)
  // a filled field with a label writes the value under it, so the swatch is smaller and sits there too
  const under = size !== "xs" && Boolean(label) && variant !== "outlined"
  return (
    <Popover>
      <FieldShell {...{ label, variant, indicator, size, description, error, id, className, disabled }}>
        {(control) => (
            <PopoverTrigger asChild>
              <button
                type="button"
                data-slot="color-field"
                aria-label={ariaLabel}
                id={control.id}
                disabled={control.disabled}
                aria-invalid={control["aria-invalid"]}
                aria-describedby={control["aria-describedby"]}
                className={cn(control.className, "absolute inset-0 z-[1] flex cursor-pointer items-center gap-3 rounded-field px-4 text-left", under && "gap-2 pt-[18px]")}
              >
                <span aria-hidden className={cn("shrink-0 rounded-full shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--foreground)_12%,transparent)]", under || size === "xs" ? "size-5" : "size-6")} style={{ background: paint(toHex(color)) }} />
                <span className={cn("truncate", display === "hex" && "font-mono")}>{formatColor(color, display)}</span>
                <Icon name="arrow_drop_down" className={cn("ml-auto shrink-0 text-muted-foreground", under && "-mt-[18px]")} />
              </button>
            </PopoverTrigger>
        )}
      </FieldShell>
      {name && <input type="hidden" name={name} value={toHex(color)} disabled={disabled} />}
      <PopoverContent align="start" className="w-[19rem] p-5" aria-label={typeof label === "string" ? label : ariaLabel ?? "Color"}>
        <ColorPicker
          value={current}
          onValueChange={(hex) => {
            setOwn(hex)
            onValueChange?.(hex)
          }}
          {...{ alpha, formats, swatches }}
        />
      </PopoverContent>
    </Popover>
  )
}

// lets FormItem recognise this control without importing it
ColorField.formControl = "field" as const

export { ColorField, ColorPicker, ColorSwatches, type ColorFieldProps, type ColorPickerProps, type ColorSwatchesProps, type Swatch }
export { formatColor, parseColor, toHex, type ColorFormat } from "@/registry/nelumbo/ui/color"
