"use client"

import { type ResearchToolPart } from "@/tools"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"

type NestedPart = {
  type: string
  text?: string
  toolName?: string
  state?: string
}

function summarizeNested(parts: NestedPart[]) {
  const toolLines: string[] = []
  let lastText = ""

  for (const part of parts) {
    if (part.type === "text" && part.text) {
      lastText = part.text
    } else if (part.type.startsWith("tool-")) {
      const name = part.toolName ?? part.type.replace("tool-", "")
      const label = `${name.replace(/_/g, " ")}${part.state === "output-available" ? "" : "…"}`
      if (!toolLines.includes(label)) toolLines.push(label)
    }
  }

  return { toolLines, lastText }
}

export function ResearchPart({
  part,
  isStreaming,
}: {
  part: ResearchToolPart
  isStreaming: boolean
}) {
  const task = part.input?.task

  if (part.state === "output-error") {
    return (
      <TraceLine status="error">
        <TraceIcon>
          <StatusIcon status="error" />
        </TraceIcon>
        <TraceTitle>Research failed: {part.errorText}</TraceTitle>
      </TraceLine>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status={isStreaming ? "running" : "pending"}>
        <TraceIcon>
          <StatusIcon status={isStreaming ? "running" : undefined} />
        </TraceIcon>
        <TraceTitle>
          {isStreaming ? "Researching" : "Research"}
          {task ? `: ${task}` : ""}
        </TraceTitle>
      </TraceLine>
    )
  }

  const isPreliminary = part.preliminary === true
  const nestedParts = ((part.output as { parts?: unknown } | undefined)
    ?.parts ?? []) as NestedPart[]
  const { toolLines, lastText } = summarizeNested(nestedParts)

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine
          status={isPreliminary && isStreaming ? "running" : undefined}
        >
          <TraceIcon>
            <StatusIcon
              status={isPreliminary && isStreaming ? "running" : undefined}
            />
          </TraceIcon>
          <TraceTitle>
            {isPreliminary ? "Researching" : "Research complete"}
            {task ? `: ${task}` : ""}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-2">
        {toolLines.length > 0 && (
          <ul className="space-y-1">
            {toolLines.map((line) => (
              <li key={line} className="text-xs">
                {line}
              </li>
            ))}
          </ul>
        )}
        {lastText && (
          <p className="text-xs whitespace-pre-wrap">
            {lastText.length > 600 ? `${lastText.slice(0, 600)}…` : lastText}
          </p>
        )}
        {!toolLines.length && !lastText && (
          <p className="text-xs">No subagent activity to show.</p>
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
