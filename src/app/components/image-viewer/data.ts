// One plane of scikit-image's cells3d (plane 30 of 60; hiPSC-derived cells from the Allen Institute for Cell Science, 0.26 µm pixels),
// both channels as raw 16-bit counts: /samples/microscopy/cells3d-z30.u16 holds nuclei then membranes, 256 × 256 each, little-endian.

import * as React from "react"

export const SIZE = 256
export const PIXEL = 0.26

export function useCells3d() {
  const [planes, setPlanes] = React.useState<{ nuclei: Uint16Array; membranes: Uint16Array } | null>(null)
  React.useEffect(() => {
    let live = true
    fetch("/samples/microscopy/cells3d-z30.u16")
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        if (!live) return
        const all = new Uint16Array(buf)
        setPlanes({ nuclei: all.subarray(0, SIZE * SIZE), membranes: all.subarray(SIZE * SIZE) })
      })
    return () => {
      live = false
    }
  }, [])
  return planes
}
