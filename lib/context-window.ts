import type { ChatUIMessage } from "@/tools"

// Budget for the history actually sent to the model, measured as serialized
// JSON characters (~4 chars/token, so ~25k input tokens). This replaces the
// old hard rejection of long conversations ("The conversation is too large
// to send", 413): the full history is still stored and shown in the UI, but
// only the most recent window within this budget is sent to the model, so an
// old conversation can always be continued.
export const MAX_MODEL_INPUT_CHARACTERS = 100_000

export const HISTORY_TRUNCATED_NOTE =
  "Note: earlier messages in this conversation were omitted because the conversation is long. Rely only on the messages shown; do not claim to remember details that are not included, and ask the user if missing context matters."

const TRUNCATION_MARKER = "\n…[truncated for length]"

function messageCharacters(message: ChatUIMessage): number {
  return JSON.stringify(message).length
}

function totalCharacters(messages: ChatUIMessage[]): number {
  return messages.reduce((sum, message) => sum + messageCharacters(message), 0)
}

// Recursively cap long strings (text and tool inputs/outputs) while keeping
// the part structure intact, so tool call/output pairing is preserved.
function truncateStrings(value: unknown, maxChars: number): unknown {
  if (typeof value === "string") {
    return value.length <= maxChars
      ? value
      : `${value.slice(0, maxChars)}${TRUNCATION_MARKER}`
  }
  if (Array.isArray(value)) {
    return value.map((item) => truncateStrings(item, maxChars))
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        truncateStrings(entry, maxChars),
      ])
    )
  }
  return value
}

function slimMessage(
  message: ChatUIMessage,
  maxCharsPerString: number
): ChatUIMessage {
  // Keep visible text longer than tool inputs/outputs, which are usually
  // the bulky (and most expendable) part of a message.
  return {
    ...message,
    parts: message.parts.map((part) =>
      truncateStrings(
        part,
        part.type === "text" ? maxCharsPerString * 2 : maxCharsPerString
      )
    ) as ChatUIMessage["parts"],
  }
}

/**
 * Selects the most recent messages that fit the model-input budget.
 *
 * The window is contiguous (taken from the end of the conversation) and
 * starts with a user message when possible, except when the latest message
 * itself must be kept (e.g. an ask_user/tool-approval continuation). If even
 * the recent messages exceed the budget — a single huge tool result, for
 * example — their large strings are truncated instead of failing outright.
 */
export function selectModelInputMessages(messages: ChatUIMessage[]) {
  const window: ChatUIMessage[] = []
  let used = 0
  let truncated = false

  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    const size = messageCharacters(message)
    if (window.length > 0 && used + size > MAX_MODEL_INPUT_CHARACTERS) {
      // A recent oversized message (e.g. a huge tool result just before the
      // new prompt) is worth keeping in slimmed form rather than dropping
      // the latest context entirely; older messages are simply left out.
      const isRecent = index >= messages.length - 3
      const slimmed = isRecent ? slimMessage(message, 4_000) : null
      const slimmedSize = slimmed ? messageCharacters(slimmed) : 0
      if (!slimmed || used + slimmedSize > MAX_MODEL_INPUT_CHARACTERS) {
        break
      }
      window.unshift(slimmed)
      used += slimmedSize
      truncated = true
      continue
    }
    window.unshift(message)
    used += size
  }

  // Providers generally expect the history to start with a user message.
  // Keeping only the latest message is fine when it is an assistant message
  // whose tool call the client just answered.
  while (window.length > 1 && window[0].role !== "user") {
    window.shift()
  }

  truncated ||= window.length < messages.length

  if (totalCharacters(window) > MAX_MODEL_INPUT_CHARACTERS) {
    truncated = true
    // Slim every message except the latest first, then increasingly slim
    // the latest message itself as a last resort.
    const slimmed = window.map((message, index) =>
      index === window.length - 1 ? message : slimMessage(message, 4_000)
    )
    window.splice(0, window.length, ...slimmed)

    for (const cap of [16_000, 8_000, 4_000, 2_000, 1_000, 500]) {
      if (totalCharacters(window) <= MAX_MODEL_INPUT_CHARACTERS) break
      window[window.length - 1] = slimMessage(window[window.length - 1], cap)
    }

    while (
      window.length > 1 &&
      totalCharacters(window) > MAX_MODEL_INPUT_CHARACTERS
    ) {
      window.shift()
    }
  }

  return { messages: window, truncated }
}
