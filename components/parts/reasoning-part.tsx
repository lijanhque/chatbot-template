"use client"

import * as React from "react"
import { BrainCircuitIcon } from "@/components/coolicons"

import { type ReasoningMessagePart } from "@/tools"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"

export function ReasoningPart({
  part,
  isStreaming,
  duration,
  partNumber,
}: {
  part: ReasoningMessagePart
  isStreaming: boolean
  duration?: number
  partNumber: number
}) {
  const [open, setOpen] = React.useState<boolean>()
  const running = isStreaming && part.state === "streaming"
  const status = running ? "running" : undefined

  const line = (
    <TraceLine status={status}>
      <TraceIcon>
        <StatusIcon status={status} icon={BrainCircuitIcon} />
      </TraceIcon>
      <TraceTitle>Reasoning</TraceTitle>
      <TraceDescription>· {partNumber}</TraceDescription>
      {!running && duration !== undefined && (
        <TraceDescription>
          {Math.max(1, Math.round(duration / 1000))}s
        </TraceDescription>
      )}
    </TraceLine>
  )

  // Open while the model thinks, then close, unless the person toggled it.
  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      {part.text && (
        <TraceCollapsibleContent>
          <div className="rounded-2xl border border-border/50 bg-muted/60 px-4 py-3.5 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
            {part.text}
          </div>
        </TraceCollapsibleContent>
      )}
    </TraceCollapsible>
  )
}
