import { webSearch } from "@exalabs/ai-sdk"

function getExaApiKey() {
  return process.env.EXA_API_KEY?.trim()
}

export function isWebSearchConfigured() {
  return Boolean(getExaApiKey())
}

export function getWebSearch() {
  const apiKey = getExaApiKey()
  if (!apiKey) return undefined

  return webSearch({
    apiKey,
    type: "auto",
    numResults: 10,
    contents: {
      text: { maxCharacters: 3000 },
    },
  })
}

export function getAiSdkDocsSearch() {
  const apiKey = getExaApiKey()
  if (!apiKey) return undefined

  return webSearch({
    apiKey,
    type: "auto",
    numResults: 8,
    includeDomains: ["ai-sdk.dev"],
    contents: {
      text: { maxCharacters: 4000 },
    },
  })
}