// Free-tier Google Gemini models (see https://ai.google.dev/gemini-api/docs/rate-limits).
// The first entry is the default model.
export const MODELS = [
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite (Free)" },
  { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite (Free)" },
  { id: "gemini-2.0-flash-lite", name: "Gemini 2.0 Flash Lite (Free)" },
  { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash (Free)" },
  { id: "gemini-1.5-flash-8b", name: "Gemini 1.5 Flash 8B (Free)" },
]

export const DEFAULT_MODEL = MODELS[0].id

export interface GatewayModel {
  id: string
  name: string
}

export function isModelAllowed(id: string) {
  return MODELS.some((model) => model.id === id)
}
