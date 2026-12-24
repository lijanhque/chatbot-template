"use client"

import { safeHttpUrl } from "@/lib/utils"
import { type WebSearchToolPart } from "@/tools"
import {
  ArrowUpRightIcon,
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
    const status = isStreaming ? "running" : "error"
    return (
      <TraceLine status={status}>
        <TraceIcon>
          <StatusIcon status={status} icon={SearchIcon} />
        </TraceIcon>
        <TraceTitle>
          {isStreaming
            ? `Searching ${target}`
            : `Search did not complete: ${target}`}
        </TraceTitle>
      </TraceLine>
    )
  }

  const query = part.input?.query

  return (
    <TraceCollapsible defaultOpen>
      <TraceCollapsibleTrigger>
        <TraceLine>
          <TraceIcon>
            <StatusIcon icon={SearchIcon} />
          </TraceIcon>
          <TraceTitle>Web Search</TraceTitle>
          <TraceDescription>{results.length} results</TraceDescription>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="space-y-3">
        {query && (
          <div className="max-w-full overflow-x-auto">
            <span className="inline-flex max-w-full items-center gap-2 rounded-lg bg-muted px-2.5 py-1.5 text-xs text-foreground">
              <GlobeIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{query}</span>
            </span>
          </div>
        )}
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
        {results.length > 0 ? (
          <div className="max-h-80 space-y-1 overflow-y-auto rounded-2xl bg-muted/60 p-2">
            {results.map((result) => (
              <SearchResultRow key={result.url} result={result} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No web results found.
          </p>
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function SearchResultRow({
  result,
}: {
  result: NonNullable<WebSearchToolPart["output"]>["results"][number]
}) {
  const hostname = new URL(result.url).hostname

  return (
    <a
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
}
