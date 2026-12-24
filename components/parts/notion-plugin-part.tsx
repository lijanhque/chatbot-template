"use client"

import { Button } from "@/components/ui/button"
import { BlocksIcon } from "@/components/coolicons"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { type NotionPluginToolPart } from "@/tools"

export function NotionPluginPart({
  part,
  onApproval,
}: {
  part: NotionPluginToolPart
  onApproval: (approvalId: string, approved: boolean) => void
}) {
  if (!part.toolName.startsWith("notion-")) return null

  const toolName = part.toolName
    .replace(/^notion-/, "")
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")

  if (part.state === "approval-requested") {
    return (
      <div className="space-y-2 rounded-xl border bg-background p-3 text-sm">
        <p className="font-medium">Approve Notion {toolName}?</p>
        <pre className="max-h-32 overflow-auto rounded-lg bg-muted p-2 text-xs whitespace-pre-wrap">
          {formatValue(part.input)}
        </pre>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => onApproval(part.approval.id, true)}
          >
            Approve
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onApproval(part.approval.id, false)}
          >
            Deny
          </Button>
        </div>
      </div>
    )
  }

  if (part.state === "output-denied") {
    return (
      <p className="text-sm text-muted-foreground">
        Notion {toolName} was not approved.
      </p>
    )
  }

  if (part.state === "output-error") {
    return (
      <p role="alert" className="text-sm text-destructive">
        Notion {toolName} failed: {part.errorText}
      </p>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status="running">
        <TraceIcon>
          <StatusIcon status="running" icon={BlocksIcon} />
        </TraceIcon>
        <TraceTitle>
          {part.state === "approval-responded"
            ? `Waiting for Notion ${toolName}`
            : `Using Notion ${toolName}`}
        </TraceTitle>
      </TraceLine>
    )
  }

  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">Notion {toolName} result</p>
      <pre className="max-h-64 overflow-auto rounded-lg border bg-background p-3 text-xs whitespace-pre-wrap">
        {formatValue(part.output)}
      </pre>
    </div>
  )
}

function formatValue(value: unknown) {
  const serialized = JSON.stringify(value, null, 2)
  if (typeof serialized !== "string") return "No result was returned."
  return serialized.length > 12_000
    ? `${serialized.slice(0, 12_000)}\n… (result truncated)`
    : serialized
}
