"use client"

import { Button } from "@/components/ui/button"

import type { PromptSuggestion } from "@/lib/prompt-suggestions"

export function Suggestions({
  onSelect,
  suggestions,
}: {
  onSelect: (prompt: string) => void
  suggestions: PromptSuggestion[]
}) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {suggestions.map((suggestion) => (
        <Button
          key={suggestion.label}
          variant="outline"
          size="sm"
          onClick={() => onSelect(suggestion.prompt)}
        >
          {suggestion.label}
        </Button>
      ))}
    </div>
  )
}
