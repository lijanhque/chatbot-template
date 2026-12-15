import { tool } from "ai"
import { z } from "zod"

const MAX_HTML_CHARACTERS = 60_000

export const createCanvas = tool({
  description:
    "Create a visual canvas artifact: a self-contained HTML page (styled tables, comparison grids, charts drawn with CSS/SVG, diagrams, mockups) rendered as a live preview in the chat. Use for visual deliverables the user should see, not just read. Scripts do not run in the preview, so build it with inline HTML/CSS/SVG only — no JavaScript frameworks, no external assets. For downloadable documents use generate_file instead.",
  inputSchema: z.object({
    title: z
      .string()
      .min(1)
      .max(120)
      .describe("Canvas title shown above the preview"),
    description: z
      .string()
      .max(300)
      .optional()
      .describe("Optional one-line description of the canvas"),
    html: z
      .string()
      .min(1)
      .max(MAX_HTML_CHARACTERS)
      .describe(
        "Complete self-contained HTML (inline <style> and SVG allowed, no scripts)"
      ),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    title: z.string(),
    description: z.string().optional(),
    html: z.string(),
  }),
  execute: async ({ title, description, html }) => ({
    success: true,
    title,
    ...(description ? { description } : {}),
    html,
  }),
})
