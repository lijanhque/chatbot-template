import { google } from "@ai-sdk/google"
import { groq } from "@ai-sdk/groq"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { customProvider } from "ai"

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
})

export function isOpenRouterConfigured() {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim())
}

export function getMissingAgentProviderKeys() {
  return [
    ["GOOGLE_GENERATIVE_AI_API_KEY", process.env.GOOGLE_GENERATIVE_AI_API_KEY],
    ["OPENROUTER_API_KEY", process.env.OPENROUTER_API_KEY],
  ]
    .filter(([, value]) => !value?.trim())
    .map(([name]) => name)
}

export function isAgentModeConfigured() {
  return isOpenRouterConfigured()
}

export const vertex = customProvider({
  languageModels: {
    "google-gemini-3.5-flash": google("gemini-3.5-flash"),
    "google-gemini-4-helium": google("gemini-4-helium"),
    "google-gemini-3.5-flash-lite": google("gemini-3.5-flash-lite"),
    "google-gemini-3.1-flash-lite": google("gemini-3.1-flash-lite"),
    "google-gemini-2.5-flash-lite": google("gemini-2.5-flash-lite"),
    "google-gemini-4-hydrogen": google("gemini-4-hydrogen"),
    "google-gemini-4-neon": google("gemini-4-neon"),

    "groq-gpt-oss-20b": groq("openai/gpt-oss-20b"),
    "groq-gpt-oss-120b": groq("openai/gpt-oss-120b"),
    "groq-qwen3.8-27b": groq("qwen/qwen3.8-27b"),
    "groq-gpt-oss-safeguard-20b": groq("openai/gpt-oss-safeguard-20b"),

    "openrouter-free": openrouter("openrouter/free"),
    "openrouter-flint-free": openrouter("recursive/flint-v1.1:free"),
    "openrouter-gemma-4-free": openrouter("google/gemma-4-31b-it:free"),
    "openrouter-nvidia-nano-free": openrouter(
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"
    ),
    "openrouter-glm-latest-free": openrouter("~z-ai/glm-latest:free"),
    "openrouter-nvidia-lightning-free": openrouter(
      "nvidia/nemotron-3.5-lightning:free"
    ),
    "openrouter-liquid-free": openrouter("liquid/lfm-3-1.7b:free"),
    "openrouter-muse-ember-free": openrouter("meta/muse-ember-1.1:free"),
  },
  fallbackProvider: google,
})
