import { tool } from "ai"
import { z } from "zod"

import { fileProxyPath, putUserFile } from "@/lib/blob"

const MAX_CONTENT_CHARACTERS = 250_000

const MEDIA_TYPES = {
  markdown: "text/markdown",
  text: "text/plain",
  json: "application/json",
  csv: "text/csv",
  html: "text/html",
} as const

const EXTENSIONS = {
  markdown: ".md",
  text: ".txt",
  json: ".json",
  csv: ".csv",
  html: ".html",
} as const

const generateFileOutputSchema = z.object({
  success: z.boolean(),
  filename: z.string().optional(),
  mediaType: z.string().optional(),
  sizeBytes: z.number().optional(),
  downloadUrl: z.string().optional(),
  error: z.string().optional(),
})

function sanitizeFilename(filename: string, format: keyof typeof MEDIA_TYPES) {
  const base = filename
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .trim()
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
  const extension = EXTENSIONS[format]
  const withoutExtension = base.toLowerCase().endsWith(extension)
    ? base.slice(0, -extension.length)
    : base.replace(/\.[a-z0-9]{1,5}$/i, "")
  return `${withoutExtension || "document"}${extension}`
}

export function createGenerateFileTool(userId: string) {
  return tool({
    description:
      "Generate a downloadable file (Markdown, text, JSON, CSV, or HTML) from content you compose and store it for the user. Use when the user asks for a document, report file, data export, or anything they should download. Write the full file content in `content`; the user gets a download card. For a live visual preview instead of a download, use create_canvas.",
    inputSchema: z.object({
      filename: z
        .string()
        .min(1)
        .max(120)
        .describe("File name, e.g. 'research-report.md'"),
      format: z
        .enum(["markdown", "text", "json", "csv", "html"])
        .describe("Content format of the file"),
      content: z
        .string()
        .min(1)
        .max(MAX_CONTENT_CHARACTERS)
        .describe("The complete file content"),
    }),
    outputSchema: generateFileOutputSchema,
    execute: async ({ filename, format, content }) => {
      if (format === "json") {
        try {
          JSON.parse(content)
        } catch {
          return {
            success: false,
            error: "Content is not valid JSON. Fix it and call the tool again.",
          }
        }
      }

      const safeFilename = sanitizeFilename(filename, format)
      const mediaType = MEDIA_TYPES[format]
      try {
        const file = new File([content], safeFilename, { type: mediaType })
        const { blob, access } = await putUserFile(
          userId,
          `generated/${safeFilename}`,
          file,
          mediaType
        )
        return {
          success: true,
          filename: safeFilename,
          mediaType,
          sizeBytes: new TextEncoder().encode(content).byteLength,
          downloadUrl:
            access === "public" ? blob.url : fileProxyPath(blob.pathname),
        }
      } catch (error) {
        return {
          success: false,
          error: `File generation failed: ${error instanceof Error ? error.message : "storage unavailable"}`,
        }
      }
    },
  })
}
