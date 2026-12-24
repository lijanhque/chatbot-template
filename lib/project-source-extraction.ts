import "server-only"

import { OfficeParser } from "officeparser"

const MAX_EXTRACTED_CHARACTERS = 500_000
const TEXT_EXTENSIONS = new Set(["txt", "md", "markdown", "csv", "json"])

export async function extractProjectSourceText(file: File, extension: string) {
  let text: string

  if (TEXT_EXTENSIONS.has(extension)) {
    text = await file.text()
  } else {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const document = await OfficeParser.parseOffice(bytes, {
      ocr: false,
      includeRawContent: false,
    })
    const conversion = await document.to("text")
    text =
      typeof conversion.value === "string"
        ? conversion.value
        : new TextDecoder().decode(conversion.value)
  }

  const normalized = text.replace(/\u0000/g, "").trim()
  if (!normalized) return ""
  return normalized.slice(0, MAX_EXTRACTED_CHARACTERS)
}
