import { type WebSearchToolPart } from "@/tools"
import { SearchIcon } from "lucide-react"
import { StatusIcon } from "@/components/status-icon"
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block"
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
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

  if (part.state === "output-available") {
    return (
      <div className="min-w-0 space-y-1.5">
        <TraceLine>
          <TraceIcon>
            <StatusIcon icon={SearchIcon} />
          </TraceIcon>
          <TraceTitle>Searched {target}</TraceTitle>
        </TraceLine>
        {part.input?.query && <QueryChip query={part.input.query} />}
      </div>
    )
  }

  if (part.state === "output-error") {
    return (
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status="error">
            <TraceIcon>
              <StatusIcon status="error" icon={SearchIcon} />
            </TraceIcon>
            <TraceTitle>Failed to search {target}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <CodeBlock size="sm" variant="destructive">
            <CodeBlockContent wrap className="max-h-64">
              {part.errorText}
            </CodeBlockContent>
          </CodeBlock>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    )
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <TraceLine status={isStreaming ? "running" : "error"}>
        <TraceIcon>
          <StatusIcon
            status={isStreaming ? "running" : "error"}
            icon={SearchIcon}
          />
        </TraceIcon>
        <TraceTitle>
          {isStreaming ? "Searching the web" : "Search did not complete"}
        </TraceTitle>
      </TraceLine>
      {part.input?.query && <QueryChip query={part.input.query} />}
    </div>
  )
}

function QueryChip({ query }: { query: string }) {
  return (
    <div className="pl-6">
      <span
        title={query}
        className="inline-block max-w-full truncate rounded-md border bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground"
      >
        {query}
      </span>
    </div>
  )
}
