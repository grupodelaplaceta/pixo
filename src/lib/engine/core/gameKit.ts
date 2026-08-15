// ---------------------------------------------------------------------------
// GameKit — simple, code-free building blocks for creators.
// Generates SceneNodes for common game systems (obby, coins, rounds, racing)
// that PIXO Studio inserts into the world and the runtime understands.
// ---------------------------------------------------------------------------

import type { SceneNode } from "@/types";
import { randomId } from "@/lib/utils/format";

function node(name: string, props: Record<string, unknown>, position: [number, number, number], color: string, kind: SceneNode["kind"] = "model"): SceneNode {
  return {
    id: randomId("n"),
    name,
    kind,
    parentId: null,
    position,
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color,
    props,
  };
}

/** An obstacle-course system: spawn + checkpoints + goal. */
export function obbySystem(): SceneNode[] {
  const nodes: SceneNode[] = [
    node("Spawn", { system: "obby", spawn: true }, [0, 0, 6], "#00d4ff", "spawn"),
    node("Checkpoint 1", { system: "obby", checkpoint: 1 }, [0, 0.6, -10], "#7c5cff"),
    node("Checkpoint 2", { system: "obby", checkpoint: 2 }, [-1.5, 1.0, -16], "#00d4ff"),
    node("Checkpoint 3", { system: "obby", checkpoint: 3 }, [1.5, 1.4, -22], "#ff5ca8"),
    node("Goal", { system: "obby", goal: true }, [0, 1.8, -28], "#3ddc84"),
  ];
  return nodes;
}

/** A coin / pickup system. */
export function coinSystem(count = 5): SceneNode[] {
  const nodes: SceneNode[] = [];
  for (let i = 0; i < count; i++) {
    nodes.push(node(`Coin ${i + 1}`, { system: "coins", value: 10 }, [i * 2 - 4, 1.4, -8], "#ffc857", "sphere"));
  }
  return nodes;
}

/** A round-timer marker (config for the round-based runtime). */
export function roundsSystem(seconds = 30): SceneNode[] {
  return [node("RoundTimer", { system: "rounds", seconds }, [0, 2, 0], "#ffc857", "model")];
}

/** A racing system: start line + checkpoints + finish. */
export function racingSystem(): SceneNode[] {
  const nodes: SceneNode[] = [
    node("Start Line", { system: "racing", start: true }, [0, 0, 8], "#3ddc84", "spawn"),
    node("Checkpoint 1", { system: "racing", checkpoint: 1 }, [12, 0, -4], "#00d4ff"),
    node("Checkpoint 2", { system: "racing", checkpoint: 2 }, [0, 0, -16], "#00d4ff"),
    node("Checkpoint 3", { system: "racing", checkpoint: 3 }, [-12, 0, -4], "#00d4ff"),
    node("Finish", { system: "racing", finish: true }, [0, 0, 8], "#ff5c6c"),
  ];
  return nodes;
}
