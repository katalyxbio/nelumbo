/**
 * Color math for the Nelumbo Color Picker. sRGB only: an OKLCH color outside
 * sRGB is brought in by lowering its chroma, which keeps lightness and hue.
 */

export type Rgba = { r: number; g: number; b: number; a: number } // r g b 0-255, a 0-1
export type Hsva = { h: number; s: number; v: number; a: number } // h 0-360, s v a 0-1
export type ColorFormat = "hex" | "rgb" | "hsl" | "oklch"

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
const round = (n: number, places = 0) => Math.round(n * 10 ** places) / 10 ** places

export function rgbToHsv({ r, g, b, a }: Rgba): Hsva {
  const [x, y, z] = [r / 255, g / 255, b / 255]
  const max = Math.max(x, y, z)
  const d = max - Math.min(x, y, z)
  let h = 0
  if (d) h = max === x ? ((y - z) / d) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max, a }
}

export function hsvToRgb({ h, s, v, a }: Hsva): Rgba {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return { r: f(5), g: f(3), b: f(1), a }
}

export function rgbToHsl({ r, g, b }: Rgba) {
  const { h, s, v } = rgbToHsv({ r, g, b, a: 1 })
  const l = v * (1 - s / 2)
  return { h, s: l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l), l }
}

function hslToRgb(h: number, s: number, l: number, a: number): Rgba {
  const v = l + s * Math.min(l, 1 - l)
  return hsvToRgb({ h, s: v ? 2 * (1 - l / v) : 0, v, a })
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export function rgbToOklch({ r, g, b }: Rgba) {
  const [x, y, z] = [r, g, b].map((c) => toLinear(c / 255))
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z)
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z)
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const C = Math.hypot(A, B)
  // a gray has no hue worth reporting
  return { l: L, c: C, h: C < 0.0002 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
}

function oklchToLinear(L: number, C: number, H: number) {
  const A = C * Math.cos((H * Math.PI) / 180)
  const B = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

function oklchToRgb(L: number, C: number, H: number, a: number): Rgba {
  const l = clamp(L)
  const inside = (c: number) => oklchToLinear(l, c, H).every((v) => v >= -0.0001 && v <= 1.0001)
  let chroma = Math.max(0, C)
  if (!inside(chroma)) {
    let low = 0
    for (let i = 0; i < 20; i++) {
      const mid = (low + chroma) / 2
      if (inside(mid)) low = mid
      else chroma = mid
    }
    chroma = low
  }
  const [r, g, b] = oklchToLinear(l, chroma, H).map((v) => Math.round(clamp(fromLinear(clamp(v))) * 255))
  return { r, g, b, a }
}

/** Reads #rgb, #rrggbb(aa), rgb(), hsl() and oklch(). The # is optional. Null when it isn't a color. */
export function parseColor(input: string): Rgba | null {
  const text = input.trim().toLowerCase()
  const hex = /^#?([0-9a-f]{3,8})$/.exec(text)?.[1]
  if (hex) {
    if (hex.length === 5 || hex.length === 7) return null
    const full = hex.length < 5 ? [...hex].map((c) => c + c).join("") : hex
    const [r, g, b, a = 255] = full.match(/../g)!.map((p) => parseInt(p, 16))
    return { r, g, b, a: a / 255 }
  }
  const fn = /^(rgb|hsl|oklch)a?\(([^)]*)\)$/.exec(text)
  if (!fn) return null
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean)
  if (parts.length < 3 || parts.length > 4) return null
  // a percentage is taken of `whole`
  const num = (p: string, whole: number) => (p.endsWith("%") ? (Number(p.slice(0, -1)) / 100) * whole : Number(p.replace(/deg$/, "")))
  const a = parts[3] === undefined ? 1 : clamp(num(parts[3], 1))
  const wholes = fn[1] === "rgb" ? [255, 255, 255] : fn[1] === "hsl" ? [360, 1, 1] : [1, 0.4, 360]
  const [x, y, z] = parts.slice(0, 3).map((p, i) => num(p, wholes[i]))
  if ([x, y, z, a].some(Number.isNaN)) return null
  if (fn[1] === "rgb") return { r: Math.round(clamp(x, 0, 255)), g: Math.round(clamp(y, 0, 255)), b: Math.round(clamp(z, 0, 255)), a }
  // hsl saturation and lightness are percentages even when written without the sign
  if (fn[1] === "hsl") return hslToRgb(((x % 360) + 360) % 360, clamp(parts[1].endsWith("%") ? y : y / 100), clamp(parts[2].endsWith("%") ? z : z / 100), a)
  return oklchToRgb(x, y, z, a)
}

/** #rrggbb, or #rrggbbaa when it is see-through. */
export function toHex({ r, g, b, a }: Rgba) {
  const two = (n: number) => Math.round(n).toString(16).padStart(2, "0")
  return `#${two(r)}${two(g)}${two(b)}${a < 1 ? two(a * 255) : ""}`
}

/** The numbers each format shows, in order, without alpha. */
export function channels(color: Rgba, format: Exclude<ColorFormat, "hex">) {
  if (format === "rgb") return [color.r, color.g, color.b]
  if (format === "hsl") {
    const { h, s, l } = rgbToHsl(color)
    return [round(h), round(s * 100), round(l * 100)]
  }
  const { l, c, h } = rgbToOklch(color)
  return [round(l, 3), round(c, 3), round(h, 1)]
}

/** The color as CSS in the given format, e.g. "oklch(0.508 0.177 264.4)". */
export function formatColor(color: Rgba, format: ColorFormat) {
  if (format === "hex") return toHex(color)
  const [x, y, z] = channels(color, format)
  const alpha = color.a < 1 ? ` / ${round(color.a * 100)}%` : ""
  return format === "hsl" ? `hsl(${x} ${y}% ${z}%${alpha})` : `${format}(${x} ${y} ${z}${alpha})`
}
