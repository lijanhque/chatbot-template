"use client"

import * as React from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { type ResearchToolPart } from "@/tools"
import {
  ArrowUpRightIcon,
  BlocksIcon,
  BrainCircuitIcon,
  Code2Icon,
  FileSearchIcon,
  FileTextIcon,
  FlaskConicalIcon,
  GitBranchIcon,
  GlobeIcon,
  PanelsTopLeftIcon,
  SearchIcon,
  SparklesIcon,
  Table2Icon,
  type Coolicon,
} from "@/components/coolicons"
import { MarkdownPre } from "@/components/markdown-code"
import { StatusIcon } from "@/components/status-icon"
import { safeHttpUrl } from "@/lib/utils"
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

type NestedPart = {
  type: string
  text?: string
  toolName?: string
  state?: string
  input?: unknown
  output?: unknown
  errorText?: string
  url?: string
  title?: string
}

type SearchResult = {
  url: string
  title?: string
  content?: string
  publish_date?: string
  [key: string]: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function getNestedParts(output: unknown): NestedPart[] {
  if (!isRecord(output) || !Array.isArray(output.parts)) {
    return []
  }

  return output.parts.filter(
    (part): part is NestedPart => isRecord(part) && typeof part.type === "string"
  )
}

function getSearchResults(output: unknown): SearchResult[] {
  if (!isRecord(output) || !Array.isArray(output.results)) {
    return []
  }

  return output.results.filter(
    (result): result is SearchResult =>
      isRecord(result) && typeof result.url === "string"
  )
}

function getSearchMetadata(output: unknown) {
  if (!isRecord(output)) {
    return undefined
  }

  const metadata = Object.fromEntries(
    Object.entries(output).filter(([key]) => key !== "results")
  )
  return Object.keys(metadata).length > 0 ? metadata : undefined
}

function getNestedToolName(part: NestedPart) {
  return part.toolName ?? part.type.replace(/^tool-/, "")
}

function getNestedToolLabels(name: string) {
  const normalized = name.toLowerCase().replace(/[-_]/g, "")
  if (normalized.includes("memory")) {
    return { active: "Checking saved context", complete: "Checked saved context" }
  }
  if (normalized.includes("search")) {
    return { active: "Searching the web", complete: "Searched the web" }
  }
  if (normalized.includes("extract")) {
    return { active: "Reading a source", complete: "Read a source" }
  }
  if (normalized.includes("execute") || normalized.includes("code")) {
    return { active: "Running code", complete: "Ran code" }
  }
  if (normalized.includes("github")) {
    return { active: "Checking GitHub", complete: "Checked GitHub" }
  }
  if (normalized.includes("google") && normalized.includes("sheet")) {
    return {
      active: "Checking a spreadsheet",
      complete: "Checked a spreadsheet",
    }
  }
  if (normalized.includes("google")) {
    return { active: "Reading a document", complete: "Read a document" }
  }
  if (normalized.includes("notion")) {
    return { active: "Checking Notion", complete: "Checked Notion" }
  }
  if (normalized.includes("canvas")) {
    return { active: "Building a canvas", complete: "Built a canvas" }
  }

  const label = name
    .replace(/[_-]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
  return { active: `Using ${label}`, complete: `Used ${label}` }
}

function getNestedToolIcon(name: string): Coolicon {
  const normalized = name.toLowerCase()
  if (normalized.includes("memory")) return BrainCircuitIcon
  if (normalized.includes("search")) return SearchIcon
  if (normalized.includes("extract")) return FileSearchIcon
  if (normalized.includes("execute") || normalized.includes("code")) {
    return Code2Icon
  }
  if (normalized.includes("github")) return GitBranchIcon
  if (normalized.includes("google") && normalized.includes("sheet")) {
    return Table2Icon
  }
  if (normalized.includes("google")) return FileTextIcon
  if (normalized.includes("notion")) return BlocksIcon
  if (normalized.includes("canvas")) return PanelsTopLeftIcon
  if (normalized.includes("research")) return FlaskConicalIcon
  return SparklesIcon
}

function getStepGroups(parts: NestedPart[]) {
  const groups: { number: number; parts: NestedPart[] }[] = []
  let current: NestedPart[] = []

  for (const part of parts) {
    if (part.type === "step-start") {
      if (current.length > 0) {
        groups.push({ number: groups.length + 1, parts: current })
        current = []
      }
      continue
    }

    current.push(part)
  }

  if (current.length > 0) {
    groups.push({ number: groups.length + 1, parts: current })
  }

  return groups
}

function formatValue(value: unknown) {
  if (typeof value === "string") {
    return value
  }
  return JSON.stringify(value, null, 2) ?? String(value)
}

export function ResearchPart({
  part,
  isStreaming,
}: {
  part: ResearchToolPart
  isStreaming: boolean
}) {
  const [open, setOpen] = React.useState<boolean>()
  const task = part.input?.task
  const isVerification = part.input?.phase === "verify"
  const workerName =
    part.input?.worker === "gemini-helium"
      ? "Gemini 4 Helium"
      : "OpenRouter Free"
  const activeTitle = isVerification
    ? `Verifying with ${workerName}`
    : `Researching with ${workerName}`
  const completedTitle = isVerification
    ? `Verification complete (${workerName})`
    : `Research complete (${workerName})`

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
      <TraceLine status={isStreaming ? "running" : "pending"}>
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
      </TraceLine>
    )
  }

  const isPreliminary = part.preliminary === true
  const isActive = isStreaming || isPreliminary
  const nestedParts = getNestedParts(part.output)
  const stepGroups = getStepGroups(nestedParts)

  return (
    <TraceCollapsible open={open ?? true} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={isActive ? "running" : undefined}>
          <TraceIcon>
            <StatusIcon
              status={isActive ? "running" : undefined}
              icon={FlaskConicalIcon}
            />
          </TraceIcon>
          <TraceTitle>
            {isActive ? activeTitle : completedTitle}
            {task ? `: ${task}` : ""}
          </TraceTitle>
          {stepGroups.length > 0 && (
            <TraceDescription>
              {stepGroups.length} {stepGroups.length === 1 ? "step" : "steps"}
            </TraceDescription>
          )}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        {stepGroups.length > 0 ? (
          <div className="space-y-4">
            {stepGroups.map((group) => (
              <section key={group.number} className="space-y-2">
                <h4 className="text-xs font-medium text-foreground">
                  Step {group.number}
                </h4>
                <Trace>
                  {group.parts.map((nestedPart, index) => (
                    <NestedPartView
                      key={`${group.number}-${nestedPart.type}-${index}`}
                      part={nestedPart}
                      isStreaming={isActive}
                    />
                  ))}
                </Trace>
              </section>
            ))}
          </div>
        ) : (
          <p className="text-xs">No research activity to show yet.</p>
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function NestedPartView({
  part,
  isStreaming,
}: {
  part: NestedPart
  isStreaming: boolean
}) {
  if (part.type === "reasoning") {
    return <NestedReasoning part={part} isStreaming={isStreaming} />
  }

  if (part.type === "text") {
    return part.text ? (
      <div className="typeset typeset-docs min-w-0 text-sm">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{ pre: MarkdownPre }}
        >
          {part.text}
        </ReactMarkdown>
      </div>
    ) : null
  }

  if (part.type === "source-url") {
    return (
      <NestedSource
        url={part.url}
        title={part.title}
      />
    )
  }

  if (part.type.startsWith("tool-") || part.type === "dynamic-tool") {
    return <NestedTool part={part} isStreaming={isStreaming} />
  }

  return (
    <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words text-xs">
      {formatValue(part)}
    </pre>
  )
}

function NestedReasoning({
  part,
  isStreaming,
}: {
  part: NestedPart
  isStreaming: boolean
}) {
  const [open, setOpen] = React.useState<boolean>()
  const running = isStreaming && part.state === "streaming"

  return (
    <TraceCollapsible open={open ?? true} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={running ? "running" : undefined}>
          <TraceIcon>
            <StatusIcon
              status={running ? "running" : undefined}
              icon={BrainCircuitIcon}
            />
          </TraceIcon>
          <TraceTitle>{running ? "Thinking" : "Thought"}</TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      {part.text && (
        <TraceCollapsibleContent className="whitespace-pre-wrap text-sm">
          {part.text}
        </TraceCollapsibleContent>
      )}
    </TraceCollapsible>
  )
}

function NestedSource({ url, title }: { url?: string; title?: string }) {
  if (!url) {
    return null
  }

  const safeUrl = safeHttpUrl(url)
  const label = title || url

  return safeUrl ? (
    <a
      href={safeUrl}
      target="_blank"
      rel="noreferrer"
      className="flex w-full max-w-full min-w-0 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
    >
      <TraceLine className="w-full">
        <TraceIcon>
          <GlobeIcon />
        </TraceIcon>
        <TraceTitle>{label}</TraceTitle>
        <TraceIcon>
          <ArrowUpRightIcon />
        </TraceIcon>
      </TraceLine>
    </a>
  ) : (
    <TraceLine>
      <TraceIcon>
        <GlobeIcon />
      </TraceIcon>
      <TraceTitle>{label}</TraceTitle>
    </TraceLine>
  )
}

function NestedTool({
  part,
  isStreaming,
}: {
  part: NestedPart
  isStreaming: boolean
}) {
  const [open, setOpen] = React.useState<boolean>()
  const name = getNestedToolName(part)
  const labels = getNestedToolLabels(name)
  const icon = getNestedToolIcon(name)
  const isSearch = /search|extract/i.test(name)
  const results = getSearchResults(part.output)
  const searchMetadata = getSearchMetadata(part.output)
  const failed = part.state === "output-error"
  const complete = part.state === "output-available"
  const status = failed
    ? "error"
    : !complete && isStreaming
      ? "running"
      : undefined
  const title = failed
    ? `${labels.active} failed`
    : complete
      ? labels.complete
      : labels.active

  return (
    <TraceCollapsible open={open ?? true} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>
        <TraceLine status={status}>
          <TraceIcon>
            <StatusIcon status={status} icon={icon} />
          </TraceIcon>
          <TraceTitle>{title}</TraceTitle>
          {isSearch && (
            <TraceDescription>
              {results.length} {results.length === 1 ? "result" : "results"}
            </TraceDescription>
          )}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3 text-xs">
        {part.input !== undefined && (
          <DataBlock label="Request" value={part.input} />
        )}
        {part.errorText && (
          <p className="whitespace-pre-wrap text-destructive">
            {part.errorText}
          </p>
        )}
        {results.length > 0 ? (
          <div className="space-y-3">
            {results.map((result, index) => (
              <SearchResultView
                key={`${result.url}-${index}`}
                result={result}
              />
            ))}
            {searchMetadata && (
              <DataBlock label="Additional result data" value={searchMetadata} />
            )}
          </div>
        ) : (
          part.output !== undefined && (
            <DataBlock label="Result" value={part.output} />
          )
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function SearchResultView({ result }: { result: SearchResult }) {
  const safeUrl = safeHttpUrl(result.url)
  const additionalData = getAdditionalResultData(result)

  return (
    <article className="min-w-0 space-y-1 border-b pb-3 last:border-0 last:pb-0">
      {safeUrl ? (
        <a
          href={safeUrl}
          target="_blank"
          rel="noreferrer"
          className="break-words font-medium text-foreground underline-offset-2 hover:underline"
        >
          {result.title || result.url}
        </a>
      ) : (
        <p className="break-all font-medium text-foreground">
          {result.title || result.url}
        </p>
      )}
      {result.title && result.title !== result.url && (
        <p className="break-all text-muted-foreground">{result.url}</p>
      )}
      {result.publish_date && (
        <p className="text-muted-foreground">{result.publish_date}</p>
      )}
      {result.content && (
        <p className="whitespace-pre-wrap break-words leading-relaxed">
          {result.content}
        </p>
      )}
      {additionalData && (
        <DataBlock
          label="Additional result data"
          value={additionalData}
        />
      )}
    </article>
  )
}

function getAdditionalResultData(result: SearchResult) {
  const data = Object.fromEntries(
    Object.entries(result).filter(
      ([key]) =>
        key !== "url" &&
        key !== "title" &&
        key !== "content" &&
        key !== "publish_date"
    )
  )
  return Object.keys(data).length > 0 ? data : undefined
}

function DataBlock({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="space-y-1">
      <p className="font-medium text-foreground">{label}</p>
      <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-2">
        {formatValue(value)}
      </pre>
    </div>
  )
}
