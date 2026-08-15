// Client-side AI configuration (the user's own API key).
// Stored in localStorage only — never sent to our servers except with the
// specific AI request it is used for.

export interface AIConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

const KEY = "pixo.ai.config";

export const DEFAULT_AI: AIConfig = {
  apiKey: "",
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
};

export function getAIConfig(): AIConfig {
  if (typeof window === "undefined") return DEFAULT_AI;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_AI;
    return { ...DEFAULT_AI, ...(JSON.parse(raw) as Partial<AIConfig>) };
  } catch {
    return DEFAULT_AI;
  }
}

export function setAIConfig(config: AIConfig): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(config));
}

/** Parse a JSON array out of an LLM response (tolerates code fences). */
export function parseSceneJson(content: string): Record<string, unknown>[] {
  const cleaned = content.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) throw new Error("No JSON array found in the response.");
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed)) throw new Error("Response is not an array.");
  return parsed;
}
