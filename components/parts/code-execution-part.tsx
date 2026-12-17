"use client"

import { type CodeExecutionToolPart } from "@/tools"
import { Code2Icon } from "lucide-react"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"

export function CodeExecutionPart({
  part,
  isStreaming,
}: {
  part: CodeExecutionToolPart
  isStreaming: boolean
}) {
  if (part.state === "output-error") {
    return (
      <TraceLine status="error">
        <TraceIcon>
          <StatusIcon status="error" icon={Code2Icon} />
        </TraceIcon>
        <TraceTitle>Code execution failed: {part.errorText}</TraceTitle>
      </TraceLine>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status={isStreaming ? "running" : "pending"}>
        <TraceIcon>
          <StatusIcon
            status={isStreaming ? "running" : undefined}
            icon={Code2Icon}
          />
        </TraceIcon>
        <TraceTitle>
          {isStreaming ? "Running Python code" : "Python code"}
        </TraceTitle>
      </TraceLine>
    )
  }

  const { output, stderr, exitCode } = part.output
  const failed = exitCode !== 0

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine status={failed ? "error" : undefined}>
          <TraceIcon>
            <StatusIcon
              status={failed ? "error" : undefined}
              icon={Code2Icon}
            />
          </TraceIcon>
          <TraceTitle>
            Python {failed ? "execution failed" : "execution complete"}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3">
        {part.input.code && (
          <div className="space-y-1">
            <p className="text-xs font-medium">Code</p>
            <pre className="max-w-full overflow-x-auto rounded-lg bg-muted p-3 text-xs">
              <code>{part.input.code}</code>
            </pre>
          </div>
        )}
        {output && (
          <div className="space-y-1">
            <p className="text-xs font-medium">Output</p>
            <pre className="max-w-full overflow-x-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">
              {output}
            </pre>
          </div>
        )}
        {stderr && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-destructive">Error</p>
            <pre className="max-w-full overflow-x-auto rounded-lg bg-destructive/10 p-3 text-xs whitespace-pre-wrap text-destructive">
              {stderr}
            </pre>
          </div>
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
