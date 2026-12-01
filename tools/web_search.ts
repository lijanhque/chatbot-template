import { webSearch } from "@exalabs/ai-sdk"

export function getWebSearch(modelId: string) {
  return webSearch({
    type: "auto",
    numResults: 10,
    contents: {
      text: { maxCharacters: 3000 },
    },
  })
}