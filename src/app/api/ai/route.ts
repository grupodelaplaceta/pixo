import { NextResponse } from "next/server";

// ---------------------------------------------------------------------------
// Server-side proxy for the AI assistant. The user's own API key is sent with
// each request and never stored server-side. Supports any OpenAI-compatible
// endpoint (DeepSeek by default).
// ---------------------------------------------------------------------------

const SCENE_PROMPT = `You are PIXO Studio's world-building assistant. You create 3D scenes.
Respond with ONLY a JSON array of scene objects. No markdown, no prose, no code fences.
Each object must match this schema:
{ "kind": "cube" | "sphere" | "cylinder" | "plane" | "spawn" | "light" | "terrain", "name": string, "position": [x, y, z], "rotation": [rx, ry, rz], "scale": [sx, sy, sz], "color": "#rrggbb" }
Use y=0 as the ground. A plane uses scale [w,1,d] and sits at y=0. Keep scenes small (under 20 objects).`;

const SCRIPT_PROMPT = `You are PIXO Studio's scripting assistant. You write game scripts using the PIXO scripting API.
Respond with ONLY JavaScript/TypeScript code. No markdown fences, no explanations.
Available API (conceptual, single-player demo):
- player.onJoin(cb), player.position, player.showMessage(text)
- objects.find(name), objects.spawn(name, position)
- events.emit(name, ...args), events.on(name, cb)
- physics.setGravity(y)
- ui.toast(text)
- audio.play(name)
- teleports.teleport({x,y,z})
- data.get(key), data.set(key, value)
Write clean, commented code.`;

const GAME_PROMPT = `You are PIXO Studio's full-game builder. You design a COMPLETE playable game in one response.
Respond with ONLY a JSON object. No markdown, no prose, no code fences.
The object must match exactly:
{
  "name": string,
  "description": string,
  "scene": [ { "kind": "cube" | "sphere" | "cylinder" | "plane" | "spawn" | "light" | "terrain", "name": string, "position": [x,y,z], "rotation": [rx,ry,rz], "scale": [sx,sy,sz], "color": "#rrggbb" } ],
  "script": string
}
Rules:
- Use y=0 as the ground; a plane uses scale [w,1,d] at y=0.
- Always include a "spawn" and at least one "light".
- Keep scenes under 25 objects but make them fun and cohesive.
- The script must use the PIXO API (player.onJoin, ui.toast, events.on, physics.setGravity, teleports.teleport, data.get/set) and be plain JavaScript.`;

export async function POST(req: Request) {
  let body: { prompt?: string; apiKey?: string; baseUrl?: string; model?: string; task?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { prompt, apiKey, baseUrl, model, task } = body;
  if (!apiKey) return NextResponse.json({ error: "API key required. Add yours in Settings → AI." }, { status: 400 });
  if (!prompt?.trim()) return NextResponse.json({ error: "Prompt is empty." }, { status: 400 });

  const system = task === "script" ? SCRIPT_PROMPT : task === "game" ? GAME_PROMPT : SCENE_PROMPT;

  const endpoint = `${(baseUrl || "https://api.deepseek.com").replace(/\/+$/, "")}/chat/completions`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: model || "deepseek-chat",
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
        temperature: 0.7,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    if (!res.ok) {
      return NextResponse.json({ error: data?.error?.message || `AI request failed (${res.status})` }, { status: res.status });
    }
    return NextResponse.json({ content: data?.choices?.[0]?.message?.content ?? "" });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Network error" }, { status: 500 });
  }
}
