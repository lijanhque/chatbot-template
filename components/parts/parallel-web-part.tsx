"use client"

import { safeHttpUrl } from "@/lib/utils"
import { type ParallelWebToolPart } from "@/tools"
import {
  ArrowUpRightIcon,
  FileSearchIcon,
  GlobeIcon,
  SearchIcon,
} from "@/components/coolicons"
import { SourceFavicon } from "@/components/parts/source-favicon"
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

export function ParallelWebPart({
  part,
  isStreaming,
}: {
  part: ParallelWebToolPart
  isStreaming: boolean
}) {
  const isSearch = part.type === "tool-parallel_search"
  const ToolIcon = isSearch ? SearchIcon : FileSearchIcon
  const label = isSearch ? "web search" : "page extraction"
  const target = isSearch
    ? part.input?.search_queries?.join(", ")
    : part.input?.urls?.join(", ")
  const inputs = (
    isSearch ? part.input?.search_queries : part.input?.urls
  )?.filter((value): value is string => typeof value === "string") ?? []

  if (part.state === "output-error") {
    return (
      <TraceCollapsible defaultOpen={isSearch}>
        <TraceCollapsibleTrigger>
          <TraceLine status="error">
            <TraceIcon>
              <StatusIcon status="error" icon={ToolIcon} />
            </TraceIcon>
            <TraceTitle>Parallel {label} failed</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-2">
          {inputs.length > 0 && <InputChips values={inputs} />}
          <p className="max-w-full text-xs whitespace-pre-wrap text-destructive">
            {part.errorText}
          </p>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    )
  }

  if (part.state !== "output-available") {
    const status = isStreaming ? "running" : "error"
    return (
      <div className="min-w-0 space-y-1.5">
        <TraceLine status={status}>
          <TraceIcon>
            <StatusIcon status={status} icon={ToolIcon} />
          </TraceIcon>
          <TraceTitle>
            {isStreaming
              ? isSearch
                ? `Searching the web${target ? `: ${target}` : ""}`
                : `Extracting pages${target ? `: ${target}` : ""}`
              : `Parallel ${label} did not complete`}
          </TraceTitle>
          {inputs.length > 1 && (
            <TraceDescription>{inputs.length} requests</TraceDescription>
          )}
        </TraceLine>
        {inputs.length > 0 && <InputChips values={inputs} />}
      </div>
    )
  }

  const results = part.output.results.filter((result) =>
    safeHttpUrl(result.url)
  )
  const resultNoun = isSearch
    ? results.length === 1
      ? "result"
      : "results"
    : results.length === 1
      ? "page"
      : "pages"

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <StatusIcon icon={ToolIcon} />
          </TraceIcon>
          <TraceTitle>
            {isSearch ? "Web Search" : "Extracted pages"}
          </TraceTitle>
          <TraceDescription>{results.length} {resultNoun}</TraceDescription>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3">
        {inputs.length > 0 && <InputChips values={inputs} />}
        {isSearch ? (
          <div className="max-h-80 space-y-1 overflow-y-auto rounded-2xl bg-muted/60 p-2">
            {results.map((result) => {
              const hostname = new URL(result.url).hostname
              return (
                <a
                  key={result.url}
                  href={result.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-sm outline-none hover:bg-background/70 focus-visible:ring-3 focus-visible:ring-ring/30"
                >
                  <span className="flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-md bg-background text-muted-foreground">
                    <SourceFavicon url={result.url} />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {result.title || hostname}
                  </span>
                  <span className="max-w-28 shrink-0 truncate text-muted-foreground">
                    {hostname}
                  </span>
                  <ArrowUpRightIcon
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </a>
              )
            })}
          </div>
        ) : (
          results.map((result) => {
            const hostname = new URL(result.url).hostname
            const excerpt = result.content
            const imageUrl =
              (result as { image?: string }).image ??
              (result as { extras?: { imageLinks?: string[] } }).extras
                ?.imageLinks?.[0]
            return (
              <article
                key={result.url}
                className="min-w-0 space-y-1 border-b pb-3 last:border-0 last:pb-0"
              >
                {imageUrl && safeHttpUrl(imageUrl) && (
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-md border border-muted"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageUrl}
                      alt={result.title ?? "Search result image"}
                      className="aspect-square h-full w-full object-cover"
                      loading="lazy"
                    />
                  </a>
                )}
                <a
                  href={result.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 items-center gap-1 text-sm font-medium hover:underline"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {result.title || hostname}
                  </span>
                  <ArrowUpRightIcon
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </a>
                <p className="truncate text-[11px] text-muted-foreground">
                  {hostname}
                </p>
                {excerpt && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {excerpt}
                  </p>
                )}
              </article>
            )
          })
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function InputChips({ values }: { values: string[] }) {
  return (
    <div className="flex min-w-0 gap-1.5 overflow-x-auto pb-1">
      {values.map((value, index) => {
        let label = value
        try {
          label = new URL(value).hostname
        } catch {
          // Search queries are shown as provided.
        }
        return (
          <span
            key={`${value}:${index}`}
            title={value}
            className="inline-flex max-w-64 shrink-0 items-center gap-2 truncate rounded-lg bg-muted px-2.5 py-1.5 text-xs text-foreground"
          >
            <GlobeIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </span>
        )
      })}
    </div>
  )
}
