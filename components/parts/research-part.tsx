"use client"

import { type ResearchToolPart } from "@/tools"
import {
  BlocksIcon,
  BrainCircuitIcon,
  Code2Icon,
  FileSearchIcon,
  FileTextIcon,
  FlaskConicalIcon,
  GitBranchIcon,
  PanelsTopLeftIcon,
  SearchIcon,
  SparklesIcon,
  Table2Icon,
  type LucideIcon,
} from "lucide-react"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
  Trace,
  ShimmerLine,
} from "@/components/ui/trace"

type NestedPart = {
  type: string
  text?: string
  toolName?: string
  state?: string
}

type NestedActivity = {
  name: string
  label: string
  icon: LucideIcon
  state?: string
}

function summarizeNested(parts: NestedPart[]) {
  const toolLines = new Map<string, NestedActivity>()
  let lastText = ""

  for (const part of parts) {
    if (part.type === "text" && part.text) {
      lastText = part.text
    } else if (part.type.startsWith("tool-")) {
      const name = part.toolName ?? part.type.replace("tool-", "")
      const label = name
        .replace(/[_-]/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
      toolLines.set(name, {
        name,
        label,
        icon: getNestedToolIcon(name),
        state: part.state,
      })
    }
  }

  return { toolLines: [...toolLines.values()], lastText }
}

function getNestedToolIcon(name: string): LucideIcon {
  const normalized = name.toLowerCase()
  if (normalized.includes("search")) return SearchIcon
  if (normalized.includes("extract")) return FileSearchIcon
  if (normalized.includes("execute") || normalized.includes("code"))
    return Code2Icon
  if (normalized.includes("github")) return GitBranchIcon
  if (normalized.includes("google") && normalized.includes("sheet"))
    return Table2Icon
  if (normalized.includes("google")) return FileTextIcon
  if (normalized.includes("notion")) return BlocksIcon
  if (normalized.includes("canvas")) return PanelsTopLeftIcon
  if (normalized.includes("memory")) return BrainCircuitIcon
  if (normalized.includes("research")) return FlaskConicalIcon
  return SparklesIcon
}

export function ResearchPart({
  part,
  isStreaming,
}: {
  part: ResearchToolPart
  isStreaming: boolean
}) {
  const task = part.input?.task
  const isVerification = part.input?.phase === "verify"
  const activeTitle = isVerification ? "Verifying" : "Researching"
  const completedTitle = isVerification
    ? "Verification complete"
    : "Research complete"

  if (part.state === "output-error") {
    return (
      <TraceLine status="error">
        <TraceIcon>
          <StatusIcon status="error" icon={FlaskConicalIcon} />
        </TraceIcon>
        <TraceTitle>
          {isVerification ? "Verification failed" : "Research failed"}:{" "}
          {part.errorText}
        </TraceTitle>
      </TraceLine>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status={isStreaming ? undefined : "pending"}>
        {isStreaming ? (
          <ShimmerLine />
        ) : (
          <>
            <TraceIcon>
              <StatusIcon
                status={isStreaming ? "running" : undefined}
                icon={FlaskConicalIcon}
              />
            </TraceIcon>
            <TraceTitle>
              {isStreaming ? activeTitle : isVerification ? "Verify" : "Research"}
              {task ? `: ${task}` : ""}
            </TraceTitle>
          </>
        )}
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
        {isPreliminary && isStreaming ? (
          <ShimmerLine />
        ) : (
          <TraceLine status={undefined}>
            <TraceIcon>
              <StatusIcon icon={FlaskConicalIcon} />
            </TraceIcon>
            <TraceTitle>
              {isPreliminary ? activeTitle : completedTitle}
              {task ? `: ${task}` : ""}
            </TraceTitle>
          </TraceLine>
        )}
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-2">
        {toolLines.length > 0 && (
          <Trace>
            {toolLines.map((line) => {
              const status =
                line.state === "output-error"
                  ? "error"
                  : line.state !== "output-available" && isStreaming
                    ? "running"
                    : undefined
              return (
                <TraceLine key={line.name} status={status}>
                  {status === "running" ? (
                    <ShimmerLine />
                  ) : (
                    <>
                      <TraceIcon>
                        <StatusIcon status={status} icon={line.icon} />
                      </TraceIcon>
                      <TraceTitle>{line.label}</TraceTitle>
                    </>
                  )}
                </TraceLine>
              )
            })}
          </Trace>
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
