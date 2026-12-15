import { supermemoryTools } from "@supermemory/tools/ai-sdk"

export function isSupermemoryConfigured() {
  return Boolean(process.env.SUPERMEMORY_API_KEY?.trim())
}

export function getSupermemoryTools(userId: string) {
  const { searchMemories, addMemory } = supermemoryTools(
    process.env.SUPERMEMORY_API_KEY?.trim() || "missing-api-key",
    { namespace: userId }
  )

  return { searchMemories, addMemory }
}
