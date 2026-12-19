import { expect, test } from "bun:test"
import {
  cutoutOutline,
  isCopper,
  rectangleOutline,
  segmentInCopper,
} from "../lib/geometry"
import { imageCurrentAt } from "../lib/image-current"
import type { SimulationGeometry } from "../lib/types"

const makeGeometryWithMaskCutout = (): SimulationGeometry => {
  const boardOutline = rectangleOutline({
    center: { x: 0, y: 0 },
    width: 10,
    height: 10,
  })
  return {
    board: {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 10,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    boardOutline,
    cutouts: [],
    groundRegions: [
      {
        outer: boardOutline,
        holes: [],
        // Narrow 0.15 mm slit at x in [0.1, 0.25], off-midpoint for a [0, 1] edge.
        maskCutouts: [
          rectangleOutline({
            center: { x: 0.175, y: 0 },
            width: 0.15,
            height: 6,
          }),
        ],
      },
    ],
    signals: [],
    segments: [],
    excitations: [],
  }
}

test("segmentInCopper rejects edges crossing a narrow maskCutouts slit", () => {
  const geometry = makeGeometryWithMaskCutout()
  const start = { x: 0, y: 0 }
  const end = { x: 1, y: 0 }

  // Both endpoints and the midpoint (0.5, 0) are in copper, while [0.1, 0.25] is cut out.
  expect(isCopper(start, geometry)).toBe(true)
  expect(isCopper(end, geometry)).toBe(true)
  expect(isCopper({ x: 0.5, y: 0 }, geometry)).toBe(true)
  expect(isCopper({ x: 0.175, y: 0 }, geometry)).toBe(false)

  expect(segmentInCopper({ start, end }, geometry)).toBe(false)
})

test("segmentInCopper allows edges that stay clear of maskCutouts", () => {
  const geometry = makeGeometryWithMaskCutout()
  expect(
    segmentInCopper({ start: { x: 0.5, y: 0 }, end: { x: 2, y: 0 } }, geometry),
  ).toBe(true)
  expect(
    segmentInCopper({ start: { x: 0, y: 4 }, end: { x: 1, y: 4 } }, geometry),
  ).toBe(true)
})

test("imageCurrentAt ignores degenerate zero-length signal segments", () => {
  const current = imageCurrentAt(
    { x: 1, y: 0 },
    {
      layerSeparation: 0.2,
      segments: [
        { start: { x: 0, y: 0 }, end: { x: 0, y: 0 }, width: 0.2, current: 1 },
        { start: { x: 0, y: 0 }, end: { x: 2, y: 0 }, width: 0.2, current: 1 },
      ],
    },
  )
  expect(Number.isFinite(current.x)).toBe(true)
  expect(Number.isFinite(current.y)).toBe(true)
  expect(current.x).toBeLessThan(0)
  expect(current.y).toBeCloseTo(0, 9)
})

test("cutoutOutline rejects circular cutouts with non-finite center coordinates", () => {
  expect(() =>
    cutoutOutline({
      type: "pcb_cutout",
      pcb_cutout_id: "c1",
      shape: "circle",
      center: { x: Number.NaN, y: 0 },
      radius: 1,
    }),
  ).toThrow("Circular cutouts need finite center coordinates")
})
