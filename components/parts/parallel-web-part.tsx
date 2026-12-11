"use client"

import { safeHttpUrl } from "@/lib/utils"
import { type ParallelWebToolPart } from "@/tools"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"

export function ParallelWebPart({
  part,
  isStreaming,
}: {
  part: ParallelWebToolPart
  isStreaming: boolean
}) {
  const isSearch = part.type === "tool-parallel_search"
  const label = isSearch ? "web search" : "page extraction"
  const target = isSearch
    ? part.input?.search_queries?.join(", ")
    : part.input?.urls?.join(", ")

  if (part.state === "output-error") {
    return (
      <TraceLine status="error">
        <TraceIcon>
          <StatusIcon status="error" />
        </TraceIcon>
        <TraceTitle>
          Parallel {label} failed: {part.errorText}
        </TraceTitle>
      </TraceLine>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status={isStreaming ? "running" : "error"}>
        <TraceIcon>
          <StatusIcon status={isStreaming ? "running" : "error"} />
        </TraceIcon>
        <TraceTitle>
          {isStreaming ? "Using Parallel" : "Parallel"} {label}
          {target ? ` for ${target}` : ""}
        </TraceTitle>
      </TraceLine>
    )
  }

  const results = part.output.results.filter((result) =>
    safeHttpUrl(result.url)
  )

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <StatusIcon />
          </TraceIcon>
          <TraceTitle>
            Parallel {isSearch ? "found" : "extracted"} {results.length}{" "}
            {results.length === 1 ? "page" : "pages"}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3">
        {results.map((result) => (
          <div key={result.url} className="space-y-1">
            <a
              href={result.url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium underline underline-offset-4"
            >
              {result.title || result.url}
            </a>
            {result.excerpts.map((excerpt, index) => (
              <p
                key={`${result.url}:${index}`}
                className="text-xs whitespace-pre-wrap text-muted-foreground"
              >
                {excerpt}
              </p>
            ))}
          </div>
        ))}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
