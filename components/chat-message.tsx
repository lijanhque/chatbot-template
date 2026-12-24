"use client"

import * as React from "react"

import {
  type ChatMessagePart,
  type ChatUIMessage,
  type TextMessagePart,
} from "@/tools"
import { MessageActions } from "@/components/message-actions"
import { AskUserPart } from "@/components/parts/ask-user-part"
import { GithubRepoPart } from "@/components/parts/github-repo-part"
import { GitHubPluginPart } from "@/components/parts/github-plugin-part"
import { GooglePluginPart } from "@/components/parts/google-plugin-part"
import { NotionPluginPart } from "@/components/parts/notion-plugin-part"
import { ReasoningPart } from "@/components/parts/reasoning-part"
import { ParallelWebPart } from "@/components/parts/parallel-web-part"
import { WebSearchPart } from "@/components/parts/web-search-part"
import { ResearchPart } from "@/components/parts/research-part"
import {
  CanvasPart,
  ExtractDocumentPart,
  GenerateFilePart,
  MemoryPart,
  PresentReportPart,
} from "@/components/parts/agent-tools-part"
import { CodeExecutionPart } from "@/components/parts/code-execution-part"
import { ReactCanvasPart } from "@/components/parts/react-canvas-part"
import { SourcesPart } from "@/components/parts/sources-part"
import { TextPart } from "@/components/parts/text-part"
import {
  Attachment,
  AttachmentAction,
  AttachmentContent,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Message, MessageContent } from "@/components/ui/message"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { StatusIcon } from "@/components/status-icon"
import { useMessageScroller } from "@/components/ui/message-scroller"
import {
  ExternalLinkIcon,
  FileIcon,
  LoaderCircleIcon,
  RouteIcon,
  SparklesIcon,
} from "@/components/coolicons"

type StepPart = Extract<
  ChatMessagePart,
  {
    type:
      | "reasoning"
      | "tool-github_repo"
      | "tool-ask_user"
      | "tool-parallel_search"
      | "tool-parallel_extract"
      | "tool-web_search"
      | "tool-executeCode"
      | "tool-github_issues"
      | "tool-github_pull_requests"
      | "tool-github_repository"
      | "tool-google_docs"
      | "tool-google_sheets"
      | "dynamic-tool"
      | "tool-research"
      | "tool-searchMemories"
      | "tool-addMemory"
      | "tool-extract_document"
      | "tool-generate_file"
      | "tool-create_canvas"
      | "tool-create_react_canvas"
      | "tool-present_report"
  }
>

export function ChatMessage({
  message,
  isStreaming = false,
  onRetry,
  onToolApproval,
  onQuestionSubmit,
}: {
  message: ChatUIMessage
  isStreaming?: boolean
  onRetry?: () => void
  onToolApproval: (approvalId: string, approved: boolean) => void
  onQuestionSubmit?: (answers: { question: string; answer: string }[]) => void
}) {
  const [traceOpenStates, setTraceOpenStates] = React.useState<
    Record<number, boolean>
  >({})
  const { scrollToMessage } = useMessageScroller()
  const lastScrolledReasoning = React.useRef<string | null>(null)
  const reasoningParts = message.parts.filter(
    (part) => part.type === "reasoning"
  )
  const streamingReasoningIndex = isStreaming
    ? reasoningParts.findIndex((part) => part.state === "streaming")
    : -1

  React.useEffect(() => {
    if (!isStreaming) {
      lastScrolledReasoning.current = null
      return
    }
    if (streamingReasoningIndex < 0) return

    const reasoningKey = `${message.id}:${streamingReasoningIndex}`
    if (lastScrolledReasoning.current === reasoningKey) return

    lastScrolledReasoning.current = reasoningKey
    scrollToMessage(message.id, {
      align: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    })
  }, [isStreaming, message.id, scrollToMessage, streamingReasoningIndex])

  if (message.role === "user") {
    const files = message.parts.filter((part) => part.type === "file")
    const text = message.parts
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join("")

    return (
      <Message align="end">
        <MessageContent>
          {files.length > 0 && (
            <AttachmentGroup className="justify-end">
              {files.map((file, index) => {
                const isImage = file.mediaType.startsWith("image/")
                const filename = file.filename ?? "Attached file"
                const key = `${filename}-${index}`

                // Preview the stored blob image and link to the full file.
                if (isImage) {
                  return (
                    <Attachment
                      key={key}
                      orientation="vertical"
                      className="max-w-56"
                    >
                      <AttachmentMedia variant="image">
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${filename}`}
                          className="block h-full w-full"
                        >
                          {/* Blob URLs render reliably with a plain img tag. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={file.url}
                            alt={filename}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      </AttachmentMedia>
                      <AttachmentContent>
                        <AttachmentTitle>{filename}</AttachmentTitle>
                      </AttachmentContent>
                    </Attachment>
                  )
                }

                return (
                  <Attachment key={key} size="sm" className="max-w-56">
                    <AttachmentMedia variant="icon">
                      <FileIcon aria-hidden="true" />
                    </AttachmentMedia>
                    <AttachmentContent>
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block min-w-0 hover:underline"
                      >
                        <AttachmentTitle>{filename}</AttachmentTitle>
                      </a>
                    </AttachmentContent>
                    <AttachmentAction
                      render={
                        <a href={file.url} target="_blank" rel="noreferrer" />
                      }
                      nativeButton={false}
                      aria-label={`Open ${filename}`}
                    >
                      <ExternalLinkIcon />
                    </AttachmentAction>
                  </Attachment>
                )
              })}
            </AttachmentGroup>
          )}
          {text && (
            <Bubble align="end" variant="muted">
              <BubbleContent>{text}</BubbleContent>
            </Bubble>
          )}
        </MessageContent>
      </Message>
    )
  }

  const blocks = groupParts(message.parts)
  const text = blocks
    .flatMap((block) => (Array.isArray(block) ? [] : block.text))
    .join("\n\n")

  return (
    <Message align="start">
      <MessageContent>
        {blocks.map((block, index) => {
          const traceStep =
            blocks.slice(0, index).filter(Array.isArray).length + 1
          const hasToolCalls =
            Array.isArray(block) &&
            block.some((part) => part.type !== "reasoning")
          const hasCanvas =
            Array.isArray(block) &&
            block.some(
              (part) =>
                part.type === "tool-create_canvas" ||
                part.type === "tool-create_react_canvas"
            )
          return Array.isArray(block) ? (
              <TraceCollapsible
                key={index}
                open={traceOpenStates[index] ?? (isStreaming || hasCanvas)}
                onOpenChange={(open) =>
                  setTraceOpenStates((current) => ({
                    ...current,
                    [index]: open,
                  }))
                }
                className="max-w-full"
              >
                <TraceCollapsibleTrigger>
                <TraceLine>
                  <TraceIcon>
                    {isStreaming && hasToolCalls ? (
                      <LoaderCircleIcon
                        className="size-4 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                    ) : (
                      <RouteIcon />
                    )}
                  </TraceIcon>
                  <TraceTitle>
                    {isStreaming && hasToolCalls
                      ? "Working"
                      : traceStep === 1
                        ? "Activity"
                        : `Step ${traceStep}`}
                  </TraceTitle>
                  <TraceDescription>
                    {block.filter(isCompletedStep).length} of {block.length} complete
                  </TraceDescription>
                </TraceLine>
              </TraceCollapsibleTrigger>
              <TraceCollapsibleContent className="flex flex-col gap-2">
                <Trace>
              {block.map((part, partIndex) => {
                switch (part.type) {
                  case "reasoning":
                    return (
                      <ReasoningPart
                        key={partIndex}
                        part={part}
                        isStreaming={isStreaming}
                        duration={
                          message.metadata?.reasoningDurations?.[
                            reasoningParts.indexOf(part)
                          ]
                        }
                        partNumber={reasoningParts.indexOf(part) + 1}
                      />
                    )
                  case "tool-github_repo":
                    return (
                      <GithubRepoPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-ask_user":
                    return <AskUserPart key={part.toolCallId} part={part} />
                  case "tool-parallel_search":
                  case "tool-parallel_extract":
                    return (
                      <ParallelWebPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-web_search":
                    return (
                      <WebSearchPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-executeCode":
                    return (
                      <CodeExecutionPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-github_issues":
                  case "tool-github_pull_requests":
                  case "tool-github_repository":
                    return (
                      <GitHubPluginPart
                        key={part.toolCallId}
                        part={part}
                        onApproval={onToolApproval}
                      />
                    )
                  case "tool-google_docs":
                  case "tool-google_sheets":
                    return (
                      <GooglePluginPart
                        key={part.toolCallId}
                        part={part}
                        onApproval={onToolApproval}
                      />
                    )
                  case "dynamic-tool":
                    return part.toolName.startsWith("notion-") ? (
                      <NotionPluginPart
                        key={part.toolCallId}
                        part={part}
                        onApproval={onToolApproval}
                      />
                    ) : (
                      <TraceLine
                        key={part.toolCallId}
                        status={part.state === "output-error" ? "error" : part.state === "output-available" ? undefined : "running"}
                      >
                        <TraceIcon>
                          <StatusIcon
                            status={part.state === "output-error" ? "error" : part.state === "output-available" ? undefined : "running"}
                            icon={SparklesIcon}
                          />
                        </TraceIcon>
                        <TraceTitle>
                          {part.state === "output-available"
                            ? `Used ${formatToolName(part.toolName)}`
                            : part.state === "output-error"
                              ? `Failed: ${formatToolName(part.toolName)}`
                              : `Using ${formatToolName(part.toolName)}`}
                        </TraceTitle>
                      </TraceLine>
                    )
                  case "tool-research":
                    return (
                      <ResearchPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-searchMemories":
                  case "tool-addMemory":
                    return (
                      <MemoryPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-extract_document":
                    return (
                      <ExtractDocumentPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-generate_file":
                    return (
                      <GenerateFilePart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-create_canvas":
                    return (
                      <CanvasPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-create_react_canvas":
                    return (
                      <ReactCanvasPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                  case "tool-present_report":
                    return (
                      <PresentReportPart
                        key={part.toolCallId}
                        part={part}
                        isStreaming={isStreaming}
                      />
                    )
                }
              })}
                </Trace>
              </TraceCollapsibleContent>
            </TraceCollapsible>
          ) : (
            <TextPart
              key={index}
              part={block}
              isStreaming={isStreaming}
              onQuestionSubmit={onQuestionSubmit}
            />
          )
        })}
        {!isStreaming && <SourcesPart parts={message.parts} />}
        {!isStreaming && text && (
          <MessageActions text={text} onRetry={onRetry} />
        )}
      </MessageContent>
    </Message>
  )
}

// Text splits the steps into runs, and each run of steps gets its own Trace.
function groupParts(parts: ChatMessagePart[]) {
  return mergeTextParts(parts).reduce<(TextMessagePart | StepPart[])[]>(
    (blocks, part) => {
      if (part.type === "text") {
        if (part.text.trim()) {
          blocks.push(part)
        }
        return blocks
      }

      if (!isStepPart(part)) {
        return blocks
      }

      const last = blocks.at(-1)
      if (Array.isArray(last)) {
        last.push(part)
      } else {
        blocks.push([part])
      }
      return blocks
    },
    []
  )
}

function isCompletedStep(part: StepPart) {
  if (part.type === "reasoning") return part.state !== "streaming"
  return part.state === "output-available" || part.state === "output-error"
}

function formatToolName(toolName: string) {
  return toolName
    .replace(/^tool[-_:]/, "")
    .replace(/^tool[-_:]/, "")
    .replace(/[-_:]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function isStepPart(part: ChatMessagePart): part is StepPart {
  // An unanswered question shows in the QuestionCard, not in the Trace.
  if (part.type === "tool-ask_user") {
    return part.state === "output-available"
  }

  return (
    part.type === "reasoning" ||
    part.type === "tool-github_repo" ||
    part.type === "tool-parallel_search" ||
    part.type === "tool-parallel_extract" ||
    part.type === "tool-web_search" ||
    part.type === "tool-executeCode" ||
    part.type === "tool-github_issues" ||
    part.type === "tool-github_pull_requests" ||
    part.type === "tool-github_repository" ||
    part.type === "tool-google_docs" ||
    part.type === "tool-google_sheets" ||
    part.type === "dynamic-tool" ||
    part.type === "tool-research" ||
    part.type === "tool-searchMemories" ||
    part.type === "tool-addMemory" ||
    part.type === "tool-extract_document" ||
    part.type === "tool-generate_file" ||
    part.type === "tool-create_canvas" ||
    part.type === "tool-create_react_canvas" ||
    part.type === "tool-present_report"
  )
}

// Web search replies stream one text part per citation, so join them back
// into one markdown document.
function mergeTextParts(parts: ChatMessagePart[]) {
  return parts
    .filter((part) => part.type !== "source-url")
    .reduce<ChatMessagePart[]>((merged, part) => {
      const last = merged.at(-1)
      if (part.type === "text" && last?.type === "text") {
        merged[merged.length - 1] = { ...part, text: last.text + part.text }
        return merged
      }
      merged.push(part)
      return merged
    }, [])
}
