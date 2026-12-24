"use client"

import { Button } from "@/components/ui/button"
import { FileTextIcon, Table2Icon } from "@/components/coolicons"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { type GooglePluginToolPart } from "@/tools"

export function GooglePluginPart({
  part,
  onApproval,
}: {
  part: GooglePluginToolPart
  onApproval: (approvalId: string, approved: boolean) => void
}) {
  const service =
    part.type === "tool-google_docs" ? "Google Docs" : "Google Sheets"
  const ToolIcon = part.type === "tool-google_docs" ? FileTextIcon : Table2Icon

  if (part.state === "approval-requested") {
    const operation = part.input.operation
    const target =
      "documentId" in part.input
        ? `Document ${part.input.documentId}`
        : "spreadsheetId" in part.input
          ? `Spreadsheet ${part.input.spreadsheetId}, range ${part.input.range}`
          : `New file “${part.input.title}”`
    const content =
      "text" in part.input
        ? part.input.text
        : "values" in part.input
          ? JSON.stringify(part.input.values)
          : ""

    return (
      <div className="space-y-2 rounded-xl border bg-background p-3 text-sm">
        <p className="font-medium">
          Approve {service} {operation}?
        </p>
        <p className="text-muted-foreground">{target}</p>
        {content && (
          <pre className="max-h-32 overflow-auto rounded-lg bg-muted p-2 text-xs whitespace-pre-wrap">
            {content.slice(0, 1000)}
            {content.length > 1000 ? "…" : ""}
          </pre>
        )}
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
        {service} change was not approved.
      </p>
    )
  }

  if (part.state === "output-error") {
    return (
      <p role="alert" className="text-sm text-destructive">
        {service} request failed: {part.errorText}
      </p>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status="running">
        <TraceIcon>
          <StatusIcon status="running" icon={ToolIcon} />
        </TraceIcon>
        <TraceTitle>
          {part.state === "approval-responded"
            ? `Waiting for ${service}`
            : `Using ${service}`}
        </TraceTitle>
      </TraceLine>
    )
  }

  const output: unknown = part.output
  if (!isRecord(output)) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {service} returned no result.
      </p>
    )
  }
  if ("error" in output && typeof output.error === "string") {
    return (
      <p role="alert" className="text-sm text-destructive">
        {service} request failed: {output.error}
      </p>
    )
  }

  if (
    isRecord(output.document) &&
    typeof output.document.url === "string" &&
    typeof output.document.title === "string" &&
    typeof output.document.text === "string"
  ) {
    return (
      <div className="space-y-2 text-sm">
        <p>
          Read{" "}
          <a
            className="underline"
            href={output.document.url}
            target="_blank"
            rel="noreferrer"
          >
            {output.document.title}
          </a>
        </p>
        <pre className="max-h-64 overflow-auto rounded-lg border bg-background p-3 text-xs whitespace-pre-wrap">
          {output.document.text || "(This document has no text.)"}
        </pre>
      </div>
    )
  }

  if (
    Array.isArray(output.values) &&
    typeof output.range === "string" &&
    typeof output.url === "string"
  ) {
    return (
      <div className="space-y-2 text-sm">
        <p>
          Read {output.values.length} row(s) from {output.range}.{" "}
          <a
            className="underline"
            href={output.url}
            target="_blank"
            rel="noreferrer"
          >
            Open spreadsheet
          </a>
        </p>
        <pre className="max-h-64 overflow-auto rounded-lg border bg-background p-3 text-xs whitespace-pre-wrap">
          {JSON.stringify(output.values, null, 2)}
        </pre>
      </div>
    )
  }

  if (typeof output.url !== "string") {
    return (
      <p role="alert" className="text-sm text-destructive">
        {service} returned an invalid result.
      </p>
    )
  }
  const summary =
    output.created === true && typeof output.title === "string"
      ? `Created “${output.title}”.`
      : output.appended === true
        ? "Appended the requested content."
        : output.updated === true && typeof output.updatedCells === "number"
          ? `Updated ${output.updatedCells} cell(s).`
          : null
  if (!summary) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {service} returned an invalid result.
      </p>
    )
  }
  return (
    <p className="text-sm text-muted-foreground">
      {summary}{" "}
      <a
        className="underline"
        href={output.url}
        target="_blank"
        rel="noreferrer"
      >
        Open in {service}
      </a>
    </p>
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}
