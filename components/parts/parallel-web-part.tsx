"use client"

import { safeHttpUrl } from "@/lib/utils"
import { type ParallelWebToolPart } from "@/tools"
import {
  ArrowUpRightIcon,
  FileSearchIcon,
  SearchIcon,
} from "lucide-react"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
  ShimmerLine,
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
      <TraceCollapsible>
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
    return (
      <div className="min-w-0 space-y-1.5">
        {isStreaming ? (
          <ShimmerLine />
        ) : (
          <TraceLine status="error">
            <TraceIcon>
              <StatusIcon status="error" icon={ToolIcon} />
            </TraceIcon>
            <TraceTitle>
              Search did not complete{target ? `: ${target}` : ""}
            </TraceTitle>
          </TraceLine>
        )}
        {inputs.length > 0 && <InputChips values={inputs} />}
      </div>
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
            <StatusIcon icon={ToolIcon} />
          </TraceIcon>
          <TraceTitle>
            Parallel {isSearch ? "found" : "extracted"} {results.length}{" "}
            {results.length === 1 ? "page" : "pages"}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3">
        {inputs.length > 0 && <InputChips values={inputs} />}
              {results.map((result) => {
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
                        className="block rounded-md border border-muted overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageUrl}
                          alt={result.title ?? "Search result image"}
                          className="aspect-square w-full h-full object-cover"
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
              })}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function InputChips({ values }: { values: string[] }) {
  return (
    <div className="flex min-w-0 flex-wrap gap-1.5 pl-6">
      {values.slice(0, 4).map((value, index) => {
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
            className="max-w-full truncate rounded-md border bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground sm:max-w-64"
          >
            {label}
          </span>
        )
      })}
      {values.length > 4 && (
        <span className="rounded-md border bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
          +{values.length - 4}
        </span>
      )}
    </div>
  )
}
