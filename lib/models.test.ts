import { describe, expect, it } from "vitest"

import {
  AGENT_MODEL_ID,
  DEFAULT_MODEL,
  MODELS,
  isModelAllowed,
  resolveChatModelId,
} from "./models"

describe("isModelAllowed", () => {
  it("exposes the Groq and OpenRouter model sets", () => {
    expect(MODELS.map(({ id }) => id)).toEqual([
      "google-gemini-3.5-flash-lite",
      "google-gemini-3.5-flash",
      "google-gemini-3.1-flash-lite",
      "google-gemini-2.5-flash-lite",
      "google-gemini-4-hydrogen",
      "google-gemini-4-helium",
      "google-gemini-4-neon",
      "groq-gpt-oss-20b",
      "groq-gpt-oss-120b",
      "groq-qwen3.8-27b",
      "groq-gpt-oss-safeguard-20b",
      "openrouter-free",
      "openrouter-flint-free",
      "openrouter-gemma-4-free",
      "openrouter-nvidia-nano-free",
      "openrouter-liquid-free",
      "openrouter-glm-latest-free",
      "openrouter-nvidia-lightning-free",
      "openrouter-muse-ember-free",
    ])
    expect(isModelAllowed("unsupported-model")).toBe(false)
  })
})

describe("resolveChatModelId", () => {
  it("uses the Agent model instead of the selected model", () => {
    expect(
      resolveChatModelId({
        modelId: "google-gemini-3.5-flash",
        agentMode: true,
        canvasEnabled: false,
      })
    ).toBe(AGENT_MODEL_ID)
    expect(
      resolveChatModelId({
        modelId: "google-gemini-3.5-flash",
        agentMode: true,
        canvasEnabled: true,
      })
    ).toBe(AGENT_MODEL_ID)
  })

  it("uses the default model when no model has been selected", () => {
    expect(
      resolveChatModelId({
        agentMode: false,
      })
    ).toBe(DEFAULT_MODEL)
  })
})
