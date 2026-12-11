import { createExtractTool, createSearchTool } from "@parallel-web/ai-sdk-tools"

export function isParallelConfigured() {
  return Boolean(process.env.PARALLEL_API_KEY?.trim())
}

export function getParallelTools() {
  const apiKey = process.env.PARALLEL_API_KEY?.trim()
  if (!apiKey) {
    throw new Error("Parallel web search requires PARALLEL_API_KEY.")
  }

  return {
    parallel_search: createSearchTool({ apiKey, mode: "advanced" }),
    parallel_extract: createExtractTool({ apiKey }),
  }
}
