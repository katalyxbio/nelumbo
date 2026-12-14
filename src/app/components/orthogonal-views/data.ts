// scikit-image's cells3d (hiPSC-derived cells, Allen Institute for Cell Science; voxels 0.29 × 0.26 × 0.26 µm), every other plane
// and 2 × 2 pixels averaged, so 30 planes of 128 × 128 with voxels 0.58 × 0.52 × 0.52 µm; each channel scaled to 8 bits
// (0.5th to 99.8th percentile). /samples/microscopy/cells3d-stack-u8.bin holds nuclei then membranes, each z-major.

import * as React from "react"

export const SIZE = 128
export const DEPTH = 30
export const PIXEL = 0.52
export const ZSTEP = 0.58

export function useStack() {
  const [stack, setStack] = React.useState<{ nuclei: Uint8Array; membranes: Uint8Array } | null>(null)
  React.useEffect(() => {
    let live = true
    fetch("/samples/microscopy/cells3d-stack-u8.bin")
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        if (!live) return
        const all = new Uint8Array(buf)
        const n = SIZE * SIZE * DEPTH
        setStack({ nuclei: all.subarray(0, n), membranes: all.subarray(n) })
      })
    return () => {
      live = false
    }
  }, [])
  return stack
}
