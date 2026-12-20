"use client"

import { safeHttpUrl } from "@/lib/utils"
import { type WebSearchToolPart } from "@/tools"
import { ArrowUpRightIcon, SearchIcon } from "lucide-react"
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

export function WebSearchPart({
  part,
  isStreaming,
}: {
  part: WebSearchToolPart
  isStreaming: boolean
}) {
  const target = part.input?.query
    ? `the web for “${part.input.query}”`
    : "the web"
  const results = part.output?.results?.filter((r) =>
    safeHttpUrl(r.url)
  ) ?? []
  const images = part.output?.images?.filter((img) =>
    safeHttpUrl(img.image || img.url)
  ) ?? []

  if (part.state === "output-error") {
    return (
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status="error">
            <TraceIcon>
              <StatusIcon status="error" icon={SearchIcon} />
            </TraceIcon>
            <TraceTitle>Web search failed</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="space-y-2">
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
              <StatusIcon status="error" icon={SearchIcon} />
            </TraceIcon>
            <TraceTitle>
              Search did not complete{target ? `: ${target}` : ""}
            </TraceTitle>
          </TraceLine>
        )}
      </div>
    )
  }

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <StatusIcon icon={SearchIcon} />
          </TraceIcon>
          <TraceTitle>
            Web search found {results.length}{" "}
            {results.length === 1 ? "result" : "results"}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3">
        {images.length > 0 && (
          <section className="pt-1 space-y-2">
            <span className="pl-6 text-[10px] uppercase tracking-wider text-muted-foreground">
              Images
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {images.map((img, index) => (
                <a
                  key={img.image || img.url}
                  href={results[index]?.url || img.url || img.image}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-md border border-muted overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.image || img.url}
                    alt={img.title || "Search result image"}
                    className="aspect-square w-full h-full object-cover"
                    loading="lazy"
                  />
                </a>
              ))}
            </div>
          </section>
        )}
        {results.map((result) => {
          const hostname = new URL(result.url).hostname
          return (
            <article
              key={result.url}
              className="min-w-0 space-y-1 border-b pb-3 last:border-0 last:pb-0"
            >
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
              {result.content && (
                <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {result.content}
                </p>
              )}
            </article>
          )
        })}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
