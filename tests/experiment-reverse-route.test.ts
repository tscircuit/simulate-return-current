import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { exportReturnCurrentCircuitJson } from "lib/circuit-json-simulation"
import {
  createPalaceModel,
  createReturnCurrentExperiment,
  parseReturnCurrentCircuitJson,
  selectReturnCurrentExperiment,
  simulateReturnCurrent,
  withNamedExcitations,
} from "lib/index"

const baseBoard = parseReturnCurrentCircuitJson(
  JSON.parse(
    readFileSync(
      new URL("../examples/palace/straight-1mhz/circuit.json", import.meta.url),
      "utf8",
    ),
  ),
).filter((element) => element.type !== "simulation_return_current_excitation")

test("readGeometry orients signal traces from source_port to load_port when pcb_trace is stored in reverse", () => {
  const experimentId = "simulation_experiment_reverse_route"
  const experimentJson = createReturnCurrentExperiment({
    circuitJson: baseBoard,
    groundNet: "GND",
    experimentId,
    ports: [{ source: "SIG_L.pin1", load: "SIG_S.pin1", current: "5mA" }],
  })
  const selected = selectReturnCurrentExperiment({
    circuitJson: experimentJson,
    experimentId,
  })
  const preOriented = withNamedExcitations({
    circuitJson: baseBoard,
    groundNet: "GND",
    ports: [{ source: "SIG_L.pin1", load: "SIG_S.pin1", current: "5mA" }],
  })

  const expected = simulateReturnCurrent({
    circuitJson: preOriented,
    cellSize: 1,
  })
  const fromExperiment = simulateReturnCurrent({
    circuitJson: experimentJson,
    excitations: selected.excitations,
    cellSize: 1,
  })

  expect(fromExperiment.geometry.segments[0]?.start.x).toBe(12)
  expect(fromExperiment.geometry.segments[0]?.end.x).toBe(-12)
  expect(fromExperiment.edges.map((edge) => edge.current)).toEqual(
    expected.edges.map((edge) => edge.current),
  )

  const exported = exportReturnCurrentCircuitJson({
    circuitJson: experimentJson,
    experimentId,
    simulation: fromExperiment,
  })
  expect(
    exported.some(
      (element) => element.type === "simulation_pcb_return_current_result",
    ),
  ).toBe(true)

  const palaceModel = createPalaceModel({
    circuitJson: experimentJson,
    excitations: selected.excitations,
    frequencyHz: 1e6,
  })
  expect(palaceModel.ports?.[0]?.signal).toEqual({ x: 12, y: 0 })
  expect(palaceModel.ports?.[1]?.signal).toEqual({ x: -12, y: 0 })

  const mismatched = preOriented.map((element) =>
    element.type === "simulation_return_current_excitation" &&
    element.source_port
      ? {
          ...element,
          source_port: {
            ...element.source_port,
            signal_pcb_port_id: "pcb_port_missing",
          },
        }
      : element,
  )
  expect(() =>
    simulateReturnCurrent({ circuitJson: mismatched, cellSize: 1 }),
  ).toThrow("does not match")
})
