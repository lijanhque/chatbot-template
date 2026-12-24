import { tool } from "ai"
import { z } from "zod"

const reportSchema = z.object({
  title: z.string().min(1).describe("Report title"),
  summary: z
    .string()
    .min(1)
    .describe("Direct answer / conclusion in 1-3 sentences"),
  confidence: z
    .enum(["high", "medium", "low"])
    .describe("Overall confidence in the evidence"),
  sections: z
    .array(
      z.object({
        heading: z.string().min(1),
        points: z.array(z.string().min(1)).min(1).max(8),
      })
    )
    .min(1)
    .max(8)
    .describe("Findings grouped into short sections"),
  sources: z
    .array(
      z.object({
        title: z.string().min(1),
        url: z.string().url(),
      })
    )
    .max(20)
    .describe("Sources actually relied on"),
})

export const presentReport = tool({
  description:
    "Present your final research findings as a structured report (title, summary, confidence, sections, sources) rendered as a formatted card for the user. Call this once, as your final research step, after creating the visual canvas summary, then write a brief closing message — do not repeat the whole report in plain text.",
  inputSchema: reportSchema,
  outputSchema: reportSchema,
  execute: async (report) => report,
})
