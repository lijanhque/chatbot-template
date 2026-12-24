// Silence AI SDK warning logging on both server and client (this module is
// imported by both). It stops deprecation noise like the `rawInput` field
// warning on stored output-error tool parts; real stream errors are still
// logged explicitly in app/api/chat/route.ts.
;(globalThis as { AI_SDK_LOG_WARNINGS?: boolean }).AI_SDK_LOG_WARNINGS = false

// Vertex model aliases. Native provider IDs are resolved in lib/vertex.ts.
// The first entry is the default model.
export const MODELS = [
  {
    id: "google-gemini-3.5-flash-lite",
    name: "Google Gemini 3.5 Flash Lite",
  },
  { id: "google-gemini-3.5-flash", name: "Google Gemini 3.5 Flash" },
  {
    id: "google-gemini-3.1-flash-lite",
    name: "Google Gemini 3.1 Flash Lite",
  },
  {
    id: "google-gemini-2.5-flash-lite",
    name: "Google Gemini 2.5 Flash Lite",
  },
  { id: "google-gemini-4-hydrogen", name: "Google Gemini 4 Hydrogen" },
  { id: "google-gemini-4-helium", name: "Google Gemini 4 Helium" },
  { id: "google-gemini-4-neon", name: "Google Gemini 4 Neon" },

  { id: "groq-gpt-oss-20b", name: "Groq GPT OSS 20B" },
  { id: "groq-gpt-oss-120b", name: "Groq GPT OSS 120B" },
  { id: "groq-qwen3.8-27b", name: "Groq Qwen 3.8 27B" },
  {
    id: "groq-gpt-oss-safeguard-20b",
    name: "Groq GPT OSS Safeguard 20B",
  },

  { id: "openrouter-free", name: "OpenRouter Free Models Router" },
  { id: "openrouter-flint-free", name: "OpenRouter Flint 1.1 (Free)" },
  { id: "openrouter-gemma-4-free", name: "OpenRouter Gemma 4 (Free)" },
  {
    id: "openrouter-nvidia-nano-free",
    name: "OpenRouter NVIDIA Nemotron Nano (Free)",
  },
  { id: "openrouter-liquid-free", name: "OpenRouter LiquidAI LFM3 (Free)" },
  {
    id: "openrouter-glm-latest-free",
    name: "OpenRouter GLM Latest (Free)",
  },
  {
    id: "openrouter-nvidia-lightning-free",
    name: "OpenRouter NVIDIA Nemotron 3.5 Lightning (Free)",
  },
  {
    id: "openrouter-muse-ember-free",
    name: "OpenRouter Meta Muse Ember 1.1 (Free)",
  },
]

export const DEFAULT_MODEL = MODELS[0].id

export const AGENT_MODEL_ID = "google-gemini-3.5-flash"
export const PROJECT_AGENT_MODEL_ID = "openrouter-nvidia-lightning-free"
export const PROJECT_AGENT_MODEL_NAME = "vertexAgent"
export const RESEARCH_SUBAGENT_MODEL_ID = PROJECT_AGENT_MODEL_ID
export const RESEARCH_GEMINI_HELIUM_MODEL_ID = "google-gemini-4-helium"
export const RESEARCH_OPENROUTER_MODEL_ID = "openrouter-free"

export function resolveChatModelId({
  modelId,
  agentMode,
}: {
  modelId?: string
  agentMode: boolean
  canvasEnabled?: boolean
}) {
  if (agentMode) return AGENT_MODEL_ID
  return modelId ?? DEFAULT_MODEL
}

export interface GatewayModel {
  id: string
  name: string
}

export function isModelAllowed(id: string) {
  return MODELS.some((model) => model.id === id)
}
