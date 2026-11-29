import type { PcbTraceRoutePointWire } from "circuit-json"
import type { SimulationOptions } from "./types"

export function orientSignalRoute(
  wires: PcbTraceRoutePointWire[],
  {
    circuitJson,
    excitation,
  }: {
    circuitJson: SimulationOptions["circuitJson"]
    excitation: NonNullable<SimulationOptions["excitations"]>[number]
  },
): PcbTraceRoutePointWire[] {
  const sourcePortId = excitation.source_port?.signal_pcb_port_id
  const loadPortId = excitation.load_port?.signal_pcb_port_id
  const sourceMatch = sourcePortId
    ? circuitJson.find(
        (el) => el.type === "pcb_port" && el.pcb_port_id === sourcePortId,
      )
    : undefined
  const loadMatch = loadPortId
    ? circuitJson.find(
        (el) => el.type === "pcb_port" && el.pcb_port_id === loadPortId,
      )
    : undefined
  const sourcePort = sourceMatch?.type === "pcb_port" ? sourceMatch : undefined
  const loadPort = loadMatch?.type === "pcb_port" ? loadMatch : undefined
  const firstWire = wires[0]
  const lastWire = wires[wires.length - 1]
  const shouldReverse = excitation.source_port
    ? Boolean(
        sourcePort &&
          lastWire &&
          firstWire &&
          Math.hypot(sourcePort.x - lastWire.x, sourcePort.y - lastWire.y) <=
            1e-6 &&
          Math.hypot(sourcePort.x - firstWire.x, sourcePort.y - firstWire.y) >
            1e-6,
      )
    : Boolean(
        excitation.load_port &&
          loadPort &&
          firstWire &&
          lastWire &&
          Math.hypot(loadPort.x - firstWire.x, loadPort.y - firstWire.y) <=
            1e-6 &&
          Math.hypot(loadPort.x - lastWire.x, loadPort.y - lastWire.y) > 1e-6,
      )
  const oriented = shouldReverse
    ? wires
        .map((point, index) => ({
          ...point,
          width: wires[Math.max(0, index - 1)]?.width ?? point.width,
          start_pcb_port_id: point.end_pcb_port_id,
          end_pcb_port_id: point.start_pcb_port_id,
        }))
        .reverse()
    : wires
  for (const [terminal, port, wire] of [
    [excitation.source_port, sourcePort, oriented[0]],
    [excitation.load_port, loadPort, oriented[oriented.length - 1]],
  ] as const) {
    if (!terminal) continue
    if (!port || !wire || Math.hypot(port.x - wire.x, port.y - wire.y) > 1e-6) {
      throw new Error("Explicit signal terminal does not match its PCB port")
    }
    if (!port.layers.includes("top")) {
      throw new Error("Explicit signal terminal is not on top")
    }
  }
  return oriented
}
