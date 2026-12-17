import { tool } from "ai"
import { z } from "zod"

import { requestGoogleApi } from "@/lib/google-oauth"

const documentId = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/)
  .describe("Google Docs document ID, or the ID from its URL.")

const inputSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("read").describe("Read all text from a Google Doc."),
    documentId,
  }),
  z.object({
    operation: z
      .literal("create")
      .describe("Create a new Google Doc. Requires user approval."),
    title: z.string().trim().min(1).max(200),
    text: z.string().max(20_000).optional(),
  }),
  z.object({
    operation: z
      .literal("append")
      .describe("Append text to a Google Doc. Requires user approval."),
    documentId,
    text: z.string().min(1).max(20_000),
  }),
])

export function createGoogleDocsTool(userId: string) {
  return tool({
    description:
      "Use Google Docs for reading, creating, or appending text to a document. Read/create/append only; never claim an edit succeeded without the API result. Ask for the document ID or use the ID from a Google Docs URL. Creating or appending requires explicit user approval.",
    inputSchema,
    outputSchema: z.union([
      z.object({ error: z.string() }),
      z.object({
        document: z.object({
          documentId: z.string(),
          title: z.string(),
          text: z.string(),
          url: z.string(),
        }),
      }),
      z.object({
        created: z.literal(true),
        documentId: z.string(),
        title: z.string(),
        url: z.string(),
      }),
      z.object({
        appended: z.literal(true),
        documentId: z.string(),
        url: z.string(),
      }),
    ]),
    execute: async (input, { abortSignal }) => {
      try {
        if (input.operation === "read") {
          const result = await requestGoogleApi(
            userId,
            `https://docs.googleapis.com/v1/documents/${encodeURIComponent(input.documentId)}`,
            { signal: abortSignal }
          )
          if (!isRecord(result) || typeof result.documentId !== "string") {
            throw new Error("Google Docs returned an invalid document.")
          }
          const title =
            typeof result.title === "string" ? result.title : "Untitled"
          const text = extractDocumentText(result).slice(0, 20_000)
          return {
            document: {
              documentId: result.documentId,
              title,
              text,
              url: `https://docs.google.com/document/d/${encodeURIComponent(result.documentId)}/edit`,
            },
          }
        }

        if (input.operation === "create") {
          const created = await requestGoogleApi(
            userId,
            "https://docs.googleapis.com/v1/documents",
            {
              method: "POST",
              body: JSON.stringify({ title: input.title }),
              signal: abortSignal,
            }
          )
          if (!isRecord(created) || typeof created.documentId !== "string") {
            throw new Error("Google Docs returned an invalid created document.")
          }

          if (input.text) {
            await appendDocumentText(
              userId,
              created.documentId,
              input.text,
              abortSignal
            )
          }
          return {
            created: true as const,
            documentId: created.documentId,
            title:
              typeof created.title === "string" ? created.title : input.title,
            url: `https://docs.google.com/document/d/${encodeURIComponent(created.documentId)}/edit`,
          }
        }

        await appendDocumentText(
          userId,
          input.documentId,
          input.text,
          abortSignal
        )
        return {
          appended: true as const,
          documentId: input.documentId,
          url: `https://docs.google.com/document/d/${encodeURIComponent(input.documentId)}/edit`,
        }
      } catch (error) {
        return {
          error:
            error instanceof Error
              ? error.message
              : "Google Docs request failed.",
        }
      }
    },
  })
}

async function appendDocumentText(
  userId: string,
  id: string,
  text: string,
  signal?: AbortSignal
) {
  await requestGoogleApi(
    userId,
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(id)}:batchUpdate`,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              endOfSegmentLocation: {},
              text,
            },
          },
        ],
      }),
      signal,
    }
  )
}

function extractDocumentText(value: unknown) {
  const fragments: string[] = []
  function visit(node: unknown): void {
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (!isRecord(node)) return

    if (isRecord(node.textRun) && typeof node.textRun.content === "string") {
      fragments.push(node.textRun.content)
    }
    Object.values(node).forEach(visit)
  }
  visit(value)
  return fragments.join("")
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}
