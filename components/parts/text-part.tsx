"use client"

import { cn } from "cn"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { MarkdownPre } from "@/components/markdown-code"
import {
  QuestionnaireForm,
  type QuestionnaireQuestion,
} from "@/components/question-card"
import { type TextMessagePart } from "@/tools"

export function TextPart({
  part,
  isStreaming = false,
  onQuestionSubmit,
}: {
  part: TextMessagePart
  isStreaming?: boolean
  onQuestionSubmit?: (answers: { question: string; answer: string }[]) => void
}) {
  const questions = parseQuestionnaire(part.text)

  if (questions && onQuestionSubmit) {
    return (
      <div className="w-full min-w-0 rounded-3xl border bg-popover p-4 text-sm text-popover-foreground">
        <QuestionnaireForm questions={questions} onAnswer={onQuestionSubmit} />
      </div>
    )
  }

  return (
    <div
      className={cn(
        "typeset typeset-docs",
        isStreaming && "input-streaming-shimmer",
      )}
      aria-busy={isStreaming}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: MarkdownPre,
          table: ({ children }) => (
            <div
              className="typeset-scroll max-w-full min-w-0"
              role="region"
              aria-label="Scrollable table"
              tabIndex={0}
            >
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {part.text}
      </ReactMarkdown>
      {isStreaming && (
        <span className="streaming-caret" aria-hidden="true" />
      )}
    </div>
  )
}

function parseQuestionnaire(text: string): QuestionnaireQuestion[] | null {
  const json = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "")
  if (!json.startsWith("{")) return null

  try {
    const value: unknown = JSON.parse(json)
    if (!isRecord(value) || !Array.isArray(value.questions)) return null

    const questions: QuestionnaireQuestion[] = []
    for (const question of value.questions) {
      if (
        !isRecord(question) ||
        typeof question.question !== "string" ||
        !Array.isArray(question.choices) ||
        question.choices.length !== 3 ||
        !question.choices.every((choice) => typeof choice === "string")
      ) {
        return null
      }

      questions.push({
        question: question.question,
        choices: question.choices,
      })
    }

    return questions.length > 0 ? questions : null
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
