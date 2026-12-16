"use client"

import * as React from "react"
import { Separator as SeparatorPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Separator (built on Radix Separator)
 *
 * shadcn's API, so shadcn code works unchanged:
 *
 *   <Separator />
 *   <Separator orientation="vertical" className="h-6" />
 *
 * Nelumbo additions:
 *
 *   <Separator variant="inset" />          // a line that starts after a list's leading slot
 *   <Separator variant="space" />          // spacing only, no line
 *   <Separator variant="wavy" />           // a wavy line, for a moment you want to feel alive
 *   <Separator variant="wavy" animated />  // the wave travels
 *
 * Nelumbo prefers spacing to dividers. The default line is 1px and very faint
 * (outline-variant at half strength), so it separates without drawing the
 * eye. Reach for spacing first: a gap between groups usually does the job.
 *
 * - `variant`:
 *   - "line" (default): a faint hairline.
 *   - "inset": the same line, indented to line up with a List item's text
 *     (72px, past the 40px leading slot), for lines inside a list.
 *   - "space": renders only the space (16px across, or along, the axis), with
 *     no line. Use it as a gap between groups.
 *   - "wavy": a smooth sine line, like Material's wavy progress, in the
 *     outline color. It is thicker than the hairline (6px across), so use
 *     it sparingly: between a header and its content, or to close a section.
 *     `animated` makes the wave travel (off with reduced motion).
 * - `decorative` (default true): hidden from assistive tech. Pass false when
 *   the line separates two regions a screen reader user should notice.
 * - `orientation`: "horizontal" (default) or "vertical". A vertical line
 *   stretches to the height of a flex row (`self-stretch`).
 */

type SeparatorVariant = "line" | "inset" | "space" | "wavy"

type SeparatorProps = React.ComponentProps<typeof SeparatorPrimitive.Root> & {
  variant?: SeparatorVariant
  /** With variant="wavy": the wave travels. */
  animated?: boolean
}

/* One period of the wave is a 16 x 6 tile, used as a mask so the line takes the theme's color. The path runs a half period past each edge so the stroke is cut square at the seam and the tiles join without a gap. */
const WAVE_H =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='6' viewBox='0 0 16 6'%3E%3Cpath d='M-8 3Q-4 7 0 3Q4 -1 8 3T16 3T24 3' fill='none' stroke='black' stroke-width='1.6'/%3E%3C/svg%3E\")"
const WAVE_V =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='16' viewBox='0 0 6 16'%3E%3Cpath d='M3 -8Q7 -4 3 0Q-1 4 3 8T3 16T3 24' fill='none' stroke='black' stroke-width='1.6'/%3E%3C/svg%3E\")"

const CSS = `
@keyframes vlv-sep-h { to { mask-position: 16px 50%; -webkit-mask-position: 16px 50% } }
@keyframes vlv-sep-v { to { mask-position: 50% 16px; -webkit-mask-position: 50% 16px } }
.vlv-sep-h { animation: vlv-sep-h 0.9s linear infinite }
.vlv-sep-v { animation: vlv-sep-v 0.9s linear infinite }
@media (prefers-reduced-motion: reduce) { .vlv-sep-h, .vlv-sep-v { animation: none } }
`

function Separator({ className, orientation = "horizontal", decorative = true, variant = "line", animated = false, style, ...props }: SeparatorProps) {
  const vertical = orientation === "vertical"
  const wavy = variant === "wavy"
  const mask = wavy
    ? ({
        maskImage: vertical ? WAVE_V : WAVE_H,
        WebkitMaskImage: vertical ? WAVE_V : WAVE_H,
        maskRepeat: vertical ? "repeat-y" : "repeat-x",
        WebkitMaskRepeat: vertical ? "repeat-y" : "repeat-x",
        maskSize: vertical ? "6px 16px" : "16px 6px",
        WebkitMaskSize: vertical ? "6px 16px" : "16px 6px",
        maskPosition: vertical ? "50% 0" : "0 50%",
        WebkitMaskPosition: vertical ? "50% 0" : "0 50%",
      } as React.CSSProperties)
    : undefined

  return (
    <>
      {wavy && animated && (
        <style href="nelumbo-separator" precedence="default">
          {CSS}
        </style>
      )}
      <SeparatorPrimitive.Root
        data-slot="separator"
        data-variant={variant}
        data-orientation={orientation}
        orientation={orientation}
        decorative={decorative}
        className={cn(
          "shrink-0",
          variant === "space"
            ? vertical
              ? "w-4 self-stretch"
              : "h-4 w-full"
            : wavy
              ? ["bg-outline/70", vertical ? "w-1.5 self-stretch" : "h-1.5 w-full", animated && (vertical ? "vlv-sep-v" : "vlv-sep-h")]
              : ["bg-outline-variant/50", vertical ? "w-px self-stretch" : variant === "inset" ? "h-px w-auto ms-[4.5rem]" : "h-px w-full"],
          className,
        )}
        style={{ ...mask, ...style }}
        {...props}
      />
    </>
  )
}

export { Separator, type SeparatorProps, type SeparatorVariant }
