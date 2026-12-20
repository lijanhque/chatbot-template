import { tool } from "ai"
import { z } from "zod"
import Parallel from "parallel-web"

function getParallelApiKey() {
  return process.env.PARALLEL_API_KEY?.trim()
}

export function isWebSearchConfigured() {
  return Boolean(getParallelApiKey())
}

export interface WebSearchResult {
  url: string
  title: string
  content: string
  image?: string
  publishedDate?: string
  author?: string
}

const WebSearchInputSchema = z.object({
  query: z.string().describe("The search query"),
  limit: z
    .number()
    .optional()
    .describe("Maximum number of results to return (default 10)"),
  sources: z
    .array(z.enum(["web", "images", "news"]))
    .optional()
    .describe("Types of sources to include"),
  country: z
    .string()
    .optional()
    .describe("Two-letter ISO country code for localized results"),
})

const WebSearchOutputSchema = z.object({
  results: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      content: z.string(),
      image: z.string().optional(),
      publishedDate: z.string().optional(),
      author: z.string().optional(),
    })
  ),
  images: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      content: z.string(),
      image: z.string().optional(),
    })
  ),
})

export function getWebSearch() {
  const parallelKey = getParallelApiKey()

  if (!parallelKey) return undefined

  const parallel = new Parallel({ apiKey: parallelKey })

  return tool({
    description:
      "Search the web using Parallel AI search. Returns web results with titles, URLs, and content. Use this when the user asks to browse/search the web or needs current or time-sensitive facts.",
    inputSchema: WebSearchInputSchema,
    outputSchema: WebSearchOutputSchema,
    execute: async (input): Promise<z.infer<typeof WebSearchOutputSchema>> => {
      const { query, limit = 10 } = input

      const results: WebSearchResult[] = []

      try {
        const searchResult = await parallel.search({
          search_queries: [query],
          objective: query,
          mode: "advanced",
          max_chars_total: 5000,
        })

        const parallelResults = searchResult.results || []

        parallelResults.slice(0, limit).forEach((r) => {
          results.push({
            url: r.url,
            title: r.title || "",
            content: (r.excerpts || []).join(" ").substring(0, 1000),
            image: undefined,
            publishedDate: r.publish_date || undefined,
            author: undefined,
          })
        })
      } catch (error) {
        console.error("Parallel search error:", error)
      }

      return { results, images: [] }
    },
  })
}