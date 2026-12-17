"use client"

import * as React from "react"
import { Dialog } from "@base-ui/react/dialog"

import {
  type CanvasToolPart,
  type ExtractDocumentToolPart,
  type GenerateFileToolPart,
  type MemoryToolPart,
  type PresentReportToolPart,
} from "@/tools"
import { StatusIcon } from "@/components/status-icon"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import {
  DownloadIcon,
  ExpandIcon,
  ExternalLinkIcon,
  FilePlus2Icon,
  FileSearchIcon,
  FileDownIcon,
  FileTextIcon,
  BrainCircuitIcon,
  PanelsTopLeftIcon,
  type LucideIcon,
  XIcon,
} from "lucide-react"

function runningLine(isStreaming: boolean, label: string, icon: LucideIcon) {
  return (
    <TraceLine status={isStreaming ? "running" : "pending"}>
      <TraceIcon>
        <StatusIcon status={isStreaming ? "running" : undefined} icon={icon} />
      </TraceIcon>
      <TraceTitle>{label}</TraceTitle>
    </TraceLine>
  )
}

function errorLine(message: string, fallback: string, icon: LucideIcon) {
  return (
    <TraceLine status="error">
      <TraceIcon>
        <StatusIcon status="error" icon={icon} />
      </TraceIcon>
      <TraceTitle>{message || fallback}</TraceTitle>
    </TraceLine>
  )
}

export function MemoryPart({
  part,
  isStreaming,
}: {
  part: MemoryToolPart
  isStreaming: boolean
}) {
  const isSearch = part.type === "tool-searchMemories"

  if (part.state === "output-error") {
    return errorLine(
      part.errorText ?? "",
      isSearch ? "Memory search failed" : "Saving memory failed",
      BrainCircuitIcon
    )
  }

  if (part.state !== "output-available") {
    return runningLine(
      isStreaming,
      isSearch ? "Searching memory" : "Saving memory",
      BrainCircuitIcon
    )
  }

  const outputError =
    "error" in part.output && part.output.error ? part.output.error : undefined
  if (outputError) {
    return errorLine(
      outputError,
      isSearch ? "Memory search failed" : "Saving memory failed",
      BrainCircuitIcon
    )
  }

  if (isSearch) {
    const count = "count" in part.output ? part.output.count : undefined
    return (
      <TraceLine>
        <TraceIcon>
          <StatusIcon icon={BrainCircuitIcon} />
        </TraceIcon>
        <TraceTitle>
          Searched memory
          {typeof count === "number"
            ? ` · ${count} ${count === 1 ? "match" : "matches"}`
            : ""}
        </TraceTitle>
      </TraceLine>
    )
  }

  return (
    <TraceLine>
      <TraceIcon>
        <StatusIcon icon={BrainCircuitIcon} />
      </TraceIcon>
      <TraceTitle>Saved to memory</TraceTitle>
    </TraceLine>
  )
}

export function ExtractDocumentPart({
  part,
  isStreaming,
}: {
  part: ExtractDocumentToolPart
  isStreaming: boolean
}) {
  const url = part.input?.url
  let hostname = "page"
  try {
    hostname = url ? new URL(url).hostname : hostname
  } catch {
    hostname = "page"
  }

  if (part.state === "output-error") {
    return errorLine(
      part.errorText ?? "",
      `Failed to extract ${hostname}`,
      FileSearchIcon
    )
  }

  if (part.state !== "output-available") {
    return runningLine(isStreaming, `Extracting ${hostname}`, FileSearchIcon)
  }

  if (!part.output.success) {
    return errorLine(
      part.output.error ?? "",
      `Failed to extract ${hostname}`,
      FileSearchIcon
    )
  }

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <StatusIcon icon={FileSearchIcon} />
          </TraceIcon>
          <TraceTitle>
            Extracted {part.output.title ?? hostname}
            {part.output.truncated ? " (truncated)" : ""}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {part.output.url && (
            <a
              href={part.output.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4"
            >
              {hostname}
              <ExternalLinkIcon className="size-3" aria-hidden="true" />
            </a>
          )}
          <p className="text-xs whitespace-pre-wrap">{part.output.content}</p>
        </div>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

export function GenerateFilePart({
  part,
  isStreaming,
}: {
  part: GenerateFileToolPart
  isStreaming: boolean
}) {
  if (part.state === "output-error") {
    return errorLine(
      part.errorText ?? "",
      "File generation failed",
      FilePlus2Icon
    )
  }

  if (part.state !== "output-available") {
    return runningLine(isStreaming, "Generating file", FilePlus2Icon)
  }

  if (!part.output.success) {
    return errorLine(
      part.output.error ?? "",
      "File generation failed",
      FilePlus2Icon
    )
  }

  const size =
    typeof part.output.sizeBytes === "number"
      ? part.output.sizeBytes < 1024
        ? `${part.output.sizeBytes} B`
        : `${(part.output.sizeBytes / 1024).toFixed(1)} KB`
      : null

  return (
    <TraceLine>
      <TraceIcon>
        <StatusIcon icon={FilePlus2Icon} />
      </TraceIcon>
      <TraceTitle>
        Created{" "}
        {part.output.downloadUrl ? (
          <a
            href={part.output.downloadUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
          >
            {part.output.filename}
            <DownloadIcon className="size-3.5" aria-hidden="true" />
          </a>
        ) : (
          part.output.filename
        )}
        {size ? ` · ${size}` : ""}
      </TraceTitle>
    </TraceLine>
  )
}

export function CanvasPart({
  part,
  isStreaming,
}: {
  part: CanvasToolPart
  isStreaming: boolean
}) {
  if (part.state === "output-error") {
    return errorLine(part.errorText ?? "", "Canvas failed", PanelsTopLeftIcon)
  }

  if (part.state !== "output-available") {
    return runningLine(
      isStreaming,
      "Building canvas preview",
      PanelsTopLeftIcon
    )
  }

  // No wrapper div around the TraceLine: the Trace container sizes any
  // direct child containing a trace-line to fit-content, shrinking the
  // preview instead of giving it the full message width.
  return (
    <>
      <TraceLine className="max-w-full">
        <TraceIcon>
          <StatusIcon icon={PanelsTopLeftIcon} />
        </TraceIcon>
        <TraceTitle>Canvas: {part.output.title}</TraceTitle>
      </TraceLine>
      {part.output.description && (
        <p className="text-xs break-words text-muted-foreground">
          {part.output.description}
        </p>
      )}
      {/* Scripts are disabled by the empty sandbox: visual preview only. */}
      <iframe
        title={part.output.title}
        sandbox=""
        srcDoc={part.output.html}
        className="h-[20rem] w-full min-w-0 rounded-xl border bg-background sm:h-96 lg:h-[28rem]"
      />
    </>
  )
}

type ReportOutput = Extract<
  PresentReportToolPart,
  { state: "output-available" }
>["output"]

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function slugifyReportTitle(title: string) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "report"
  )
}

function reportToMarkdown(report: ReportOutput) {
  const lines = [
    `# ${report.title}`,
    "",
    report.summary,
    "",
    `**Confidence:** ${report.confidence}`,
    "",
  ]
  for (const section of report.sections) {
    lines.push(`## ${section.heading}`, "")
    for (const point of section.points) lines.push(`- ${point}`)
    lines.push("")
  }
  if (report.sources.length > 0) {
    lines.push("## Sources", "")
    for (const source of report.sources) {
      lines.push(`- [${source.title}](${source.url})`)
    }
    lines.push("")
  }
  return lines.join("\n")
}

function reportToHtml(report: ReportOutput) {
  const sections = report.sections
    .map(
      (section) =>
        `<h2>${escapeHtml(section.heading)}</h2><ul>${section.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>`
    )
    .join("")
  const sources =
    report.sources.length > 0
      ? `<h2>Sources</h2><ul>${report.sources.map((source) => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a></li>`).join("")}</ul>`
      : ""
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(report.title)}</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;max-width:44rem;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#111}
h1{font-size:1.6rem;line-height:1.25}
.summary{font-size:1.05rem;font-weight:600}
.confidence{color:#555;font-size:.9rem}
h2{margin-top:1.6rem;font-size:1.15rem}
li{margin:.25rem 0}
a{color:#2563eb}
</style>
</head>
<body>
<h1>${escapeHtml(report.title)}</h1>
<p class="summary">${escapeHtml(report.summary)}</p>
<p class="confidence">Confidence: ${escapeHtml(report.confidence)}</p>
${sections}
${sources}
</body>
</html>`
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function PresentReportPart({
  part,
  isStreaming,
}: {
  part: PresentReportToolPart
  isStreaming: boolean
}) {
  const [previewOpen, setPreviewOpen] = React.useState(false)

  if (part.state === "output-error") {
    return errorLine(part.errorText ?? "", "Report failed", FileTextIcon)
  }

  if (part.state !== "output-available") {
    return runningLine(isStreaming, "Preparing report", FileTextIcon)
  }

  const report = part.output
  const baseFilename = slugifyReportTitle(report.title)

  const downloadActions = [
    {
      label: "Markdown (.md)",
      onDownload: () =>
        downloadTextFile(
          `${baseFilename}.md`,
          reportToMarkdown(report),
          "text/markdown"
        ),
    },
    {
      label: "HTML (.html)",
      onDownload: () =>
        downloadTextFile(
          `${baseFilename}.html`,
          reportToHtml(report),
          "text/html"
        ),
    },
    {
      label: "JSON (.json)",
      onDownload: () =>
        downloadTextFile(
          `${baseFilename}.json`,
          JSON.stringify(report, null, 2),
          "application/json"
        ),
    },
  ]

  const reportBody = (
    <>
      <p className="text-sm font-medium">{report.summary}</p>
      <p className="text-xs text-muted-foreground">
        Confidence: {report.confidence}
      </p>
      {report.sections.map((section) => (
        <div key={section.heading} className="space-y-1">
          <h4 className="text-sm font-semibold">{section.heading}</h4>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {section.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </div>
      ))}
      {report.sources.length > 0 && (
        <div className="space-y-1 border-t pt-3">
          <p className="text-xs font-medium text-muted-foreground">Sources</p>
          <ul className="space-y-1">
            {report.sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1 text-sm font-medium underline underline-offset-4"
                >
                  <span className="truncate">{source.title}</span>
                  <ExternalLinkIcon
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )

  return (
    <>
      <div className="w-full min-w-0 space-y-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate text-base font-semibold">
            {report.title}
          </h3>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            Confidence: {report.confidence}
          </span>
        </div>
        {reportBody}
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPreviewOpen(true)}
          >
            <ExpandIcon aria-hidden="true" />
            Full-screen preview
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" size="sm" variant="outline">
                  <FileDownIcon aria-hidden="true" />
                  Download
                </Button>
              }
            />
            <DropdownMenuContent side="top" className="w-48">
              {downloadActions.map((action) => (
                <DropdownMenuItem
                  key={action.label}
                  onClick={action.onDownload}
                >
                  <DownloadIcon aria-hidden="true" />
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-background" />
          <Dialog.Popup className="fixed inset-0 z-50 flex flex-col bg-background outline-none">
            <div className="flex shrink-0 items-center gap-2 border-b px-4 py-3 sm:px-6">
              <Dialog.Title className="min-w-0 flex-1 truncate text-base font-semibold">
                {report.title}
              </Dialog.Title>
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                {downloadActions.map((action) => (
                  <Button
                    key={action.label}
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={action.onDownload}
                  >
                    <DownloadIcon aria-hidden="true" />
                    {action.label.replace(/\s*\(.*\)$/, "")}
                  </Button>
                ))}
              </div>
              <Dialog.Close
                render={
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="outline"
                    aria-label="Close full-screen preview"
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                }
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <article className="mx-auto w-full max-w-3xl space-y-5 px-6 py-8">
                <h2 className="text-2xl font-semibold tracking-tight">
                  {report.title}
                </h2>
                {reportBody}
                <div className="flex flex-wrap items-center gap-2 border-t pt-4 sm:hidden">
                  {downloadActions.map((action) => (
                    <Button
                      key={action.label}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={action.onDownload}
                    >
                      <DownloadIcon aria-hidden="true" />
                      {action.label}
                    </Button>
                  ))}
                </div>
              </article>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
