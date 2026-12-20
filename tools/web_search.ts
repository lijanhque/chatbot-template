import { tool } from "ai"
import { z } from "zod"
import { search as firecrawlSearch } from "firecrawl-aisdk"
import Parallel from "parallel-web"

function getFirecrawlApiKey() {
  return process.env.FIRECRAWL_API_KEY?.trim()
}

function getParallelApiKey() {
  return process.env.PARALLEL_API_KEY?.trim()
}

export function isWebSearchConfigured() {
  return Boolean(getFirecrawlApiKey()) || Boolean(getParallelApiKey())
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
  const firecrawlKey = getFirecrawlApiKey()
  const parallelKey = getParallelApiKey()

  if (!firecrawlKey && !parallelKey) return undefined

  const parallel = parallelKey ? new Parallel({ apiKey: parallelKey }) : null
  const firecrawl = firecrawlKey ? firecrawlSearch({ apiKey: firecrawlKey }) : null

  return tool({
    description:
      "Search the web using Parallel AI search (results) with Firecrawl for images and scraping. Returns web results with titles, URLs, content, and associated images. Use this when the user asks to browse/search the web or needs current or time-sensitive facts.",
    inputSchema: WebSearchInputSchema,
    outputSchema: WebSearchOutputSchema,
    execute: async (input): Promise<z.infer<typeof WebSearchOutputSchema>> => {
      const { query, limit = 10, sources = ["web", "images"], country } = input

      const results: WebSearchResult[] = []
      const images: WebSearchResult[] = []

      const firecrawlTool = firecrawl

      // 1) Parallel AI search for web results
      if (parallel && sources.includes("web")) {
        try {
          const searchResult = await parallel.search({
            search_queries: [query],
            objective: query,
            mode: "advanced",
            max_chars_total: 5000,
          })

          const parallelResults = searchResult.results || []

          parallelResults.forEach((r) => {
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
      }

      // 2) Firecrawl for images and web results
      if (
        firecrawlTool &&
        (sources.includes("web") || sources.includes("images") || sources.includes("news"))
      ) {
        try {
          const firecrawlSources = sources.map((s) => ({
            type: s as "web" | "images" | "news",
            ...(country && { location: country }),
          }))

          const data = await (firecrawlTool as unknown as { execute: (opts: Record<string, unknown>) => Promise<Record<string, unknown>> }).execute({
            query,
            limit,
            sources: firecrawlSources,
            scrapeOptions: {
              formats: ["markdown", "links", "images"],
              onlyMainContent: true,
            },
          })

          const searchData = data as { web?: unknown[]; images?: unknown[] }

          // Merge Firecrawl web results (dedupe by URL)
          const existingUrls = new Set(results.map((r) => r.url))
          ;(searchData.web || []).forEach((r) => {
            const rr = r as { url?: string; title?: string; description?: string; content?: string; publishedDate?: string; author?: string }
            if (rr.url && !existingUrls.has(rr.url)) {
              existingUrls.add(rr.url)
              results.push({
                url: rr.url,
                title: rr.title || "",
                content: rr.description || rr.content || "",
                image: undefined,
                publishedDate: rr.publishedDate || undefined,
                author: rr.author || undefined,
              })
            }
          })

          // Collect images
          ;(searchData.images || [])
            .filter((img) => {
              const ii = img as { url?: string; imageUrl?: string }
              return Boolean(ii.url || ii.imageUrl)
            })
            .forEach((img) => {
              const ii = img as { url?: string; imageUrl?: string; title?: string }
              images.push({
                url: ii.imageUrl || ii.url || "",
                title: ii.title || "",
                content: "",
                image: ii.imageUrl || ii.url || "",
              })
            })
        } catch (error) {
          console.error("Firecrawl search error:", error)
        }
      }

      return {
        results: results.slice(0, limit),
        images: images.slice(0, limit),
      }
    },
  })
}

export function getFirecrawlScrape() {
  const apiKey = getFirecrawlApiKey()
  if (!apiKey) return undefined

  return firecrawlSearch({ apiKey })
}
