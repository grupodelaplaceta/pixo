// ---------------------------------------------------------------------------
// PIXO scripting API (conceptual + functional foundation).
//
// Scripts attached to entities receive this API. Today it runs in-process on
// the client; the interface is designed so a sandboxed worker/runtime can be
// swapped in later without changing script code.
// ---------------------------------------------------------------------------

import type { PixoEngine } from "./Engine";

export interface PlayerHandle {
  id: string;
  name: string;
  position: [number, number, number];
}

export interface ScriptApi {
  players: {
    list: () => PlayerHandle[];
    onJoin: (cb: (player: PlayerHandle) => void) => void;
  };
  objects: {
    find: (name: string) => unknown | null;
  };
  events: {
    emit: (name: string, ...args: unknown[]) => void;
    on: (name: string, cb: (...args: unknown[]) => void) => void;
  };
  physics: {
    setGravity: (y: number) => void;
  };
  ui: {
    toast: (text: string) => void;
  };
  audio: {
    play: (name: string) => void;
  };
  teleports: {
    teleport: (target: { x: number; y: number; z: number }) => void;
  };
  data: {
    get: (key: string) => string | null;
    set: (key: string, value: string) => void;
  };
}

const listeners: Record<string, ((...args: unknown[]) => void)[]> = {};

export function createScriptApi(engine: PixoEngine): ScriptApi {
  return {
    players: {
      list: () => {
        const p = engine.world.byName("Player");
        return p
          ? [{ id: p.id, name: "You", position: [p.transform.position.x, p.transform.position.y, p.transform.position.z] }]
          : [];
      },
      onJoin: (cb) => {
        // Single-player demo: fire once a player entity exists.
        const t = setInterval(() => {
          const p = engine.world.byName("Player");
          if (p) {
            clearInterval(t);
            cb({ id: p.id, name: "You", position: [0, 0, 0] });
          }
        }, 100);
      },
    },
    objects: {
      find: (name) => engine.world.byName(name) ?? null,
    },
    events: {
      emit: (name, ...args) => (listeners[name] ?? []).forEach((cb) => cb(...args)),
      on: (name, cb) => {
        listeners[name] = listeners[name] ?? [];
        listeners[name].push(cb);
      },
    },
    physics: {
      setGravity: (y) => {
        engine.physics.gravity = { x: 0, y, z: 0 };
      },
    },
    ui: {
      toast: (text) => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("pixo:hud", { detail: text }));
        }
      },
    },
    audio: {
      play: (_name) => {
        /* Audio engine hook — intentionally minimal. */
      },
    },
    teleports: {
      teleport: (target) => {
        const p = engine.world.byName("Player");
        if (p) p.transform.position.set(target.x, target.y, target.z);
      },
    },
    data: {
      get: (key) => (typeof localStorage !== "undefined" ? localStorage.getItem(`pixo.data.${key}`) : null),
      set: (key, value) => {
        if (typeof localStorage !== "undefined") localStorage.setItem(`pixo.data.${key}`, value);
      },
    },
  };
}
