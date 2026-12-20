import { tool } from "ai"
import { z } from "zod"
import Parallel from "parallel-web"

export function isParallelConfigured() {
  return Boolean(process.env.PARALLEL_API_KEY?.trim())
}

export function getParallelApiKey() {
  return process.env.PARALLEL_API_KEY?.trim()
}

export function getParallelClient() {
  const apiKey = getParallelApiKey()
  if (!apiKey) return undefined

  return new Parallel({ apiKey })
}

const ParallelSearchInputSchema = z.object({
  search_queries: z
    .array(z.string())
    .min(1)
    .max(3)
    .describe("1-3 keyword queries of 3-6 words each"),
  objective: z
    .string()
    .describe("Natural-language research goal describing the search intent"),
})

const ParallelSearchOutputSchema = z.object({
  results: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      content: z.string(),
      publish_date: z.string().optional(),
    })
  ),
  search_id: z.string(),
})

export function getParallelSearch() {
  const apiKey = getParallelApiKey()
  if (!apiKey) return undefined

  const parallel = new Parallel({ apiKey })

  return tool({
    description:
      "Search the live web using Parallel AI search. Takes a natural-language objective plus 1-3 keyword queries and returns LLM-optimized excerpts with URLs and titles. Use whenever you need current facts, specific named entities, or recent events.",
    inputSchema: ParallelSearchInputSchema,
    outputSchema: ParallelSearchOutputSchema,
    execute: async ({ search_queries, objective }) => {
      const result = await parallel.search({
        search_queries,
        objective,
        mode: "advanced",
        max_chars_total: 5000,
      })

      return {
        results: (result.results || []).map((r) => ({
          url: r.url,
          title: r.title || "",
          content: (r.excerpts || []).join(" ").substring(0, 1000),
          publish_date: r.publish_date || undefined,
        })),
        search_id: result.search_id,
      }
    },
  })
}

const ParallelExtractInputSchema = z.object({
  urls: z.array(z.string().url()).min(1).max(20).describe("URLs to extract content from"),
  objective: z.string().optional().describe("Optional natural-language extraction goal"),
})

const ParallelExtractOutputSchema = z.object({
  results: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      content: z.string(),
      publish_date: z.string().optional(),
    })
  ),
})

export function getParallelExtract() {
  const apiKey = getParallelApiKey()
  if (!apiKey) return undefined

  const parallel = new Parallel({ apiKey })

  return tool({
    description:
      "Extract readable content from specific web URLs using Parallel AI extract. Handles JavaScript-rendered pages and PDFs. Returns clean markdown content for each URL.",
    inputSchema: ParallelExtractInputSchema,
    outputSchema: ParallelExtractOutputSchema,
    execute: async ({ urls, objective }) => {
      const result = await parallel.extract({
        urls,
        ...(objective && { objective }),
      })

      return {
        results: (result.results || []).map((r) => ({
          url: r.url,
          title: r.title || "",
          content: (r.excerpts || []).join(" ").substring(0, 1000),
          publish_date: r.publish_date || undefined,
        })),
      }
    },
  })
}

export function getParallelTools() {
  const apiKey = getParallelApiKey()
  if (!apiKey) {
    throw new Error("Parallel web search requires PARALLEL_API_KEY.")
  }

  return {
    parallel_search: getParallelSearch(),
    parallel_extract: getParallelExtract(),
  }
}
