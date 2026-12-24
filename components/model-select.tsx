"use client"

import * as React from "react"
import { Popover } from "@base-ui/react/popover"
import { SiGoogle, SiOpenrouter } from "@icons-pack/react-simple-icons"
import {
  Check,
  ChevronDown,
  Search,
  Star,
  X,
} from "@/components/coolicons"

import { type GatewayModel } from "@/lib/models"
import { cn } from "@/lib/utils"

const providers = ["All", "Google", "Groq", "OpenRouter"] as const
type ProviderFilter = (typeof providers)[number]

function getProvider(model: GatewayModel): Exclude<ProviderFilter, "All"> {
  if (model.id.startsWith("google-")) return "Google"
  if (model.id.startsWith("groq-")) return "Groq"
  return "OpenRouter"
}

function getModelSummary(model: GatewayModel, provider: string) {
  if (model.id.includes("gemini")) return "Google Gemini model"
  if (model.id.includes("qwen")) return "Qwen model hosted by Groq"
  if (model.id.includes("gpt-oss")) return "Open-weight model hosted by Groq"
  if (model.id.includes("free")) return `Free model route through ${provider}`
  return `Available through ${provider}`
}

function ProviderLogo({
  provider,
  size = "md",
}: {
  provider: string
  size?: "sm" | "md"
}) {
  const className = size === "sm" ? "size-4" : "size-6"

  if (provider === "Google") {
    return <SiGoogle className={className} aria-hidden="true" />
  }

  if (provider === "Groq") {
    return (
      <svg
        viewBox="0 0 33 33"
        className={className}
        aria-hidden="true"
        focusable="false"
      >
        <path fill="#F43E01" d="M.54.39h32v32h-.54z" />
        <path
          fill="#fff"
          d="m18.445 4.406-9.468 13.74 7.341.665-1.69 9.578 9.469-13.74-7.342-.664 1.69-9.579Z"
        />
      </svg>
    )
  }

  return <SiOpenrouter className={className} aria-hidden="true" />
}

export function ModelSelect({
  models,
  value,
  onValueChange,
  disabled = false,
  disabledTitle,
}: {
  models: GatewayModel[]
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
  disabledTitle?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [providerFilter, setProviderFilter] =
    React.useState<ProviderFilter>("All")
  const [favorites, setFavorites] = React.useState<string[]>([])
  const selectedModel = models.find((model) => model.id === value)

  const filteredModels = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return models.filter((model) => {
      const provider = getProvider(model)
      const matchesProvider =
        providerFilter === "All" || provider === providerFilter
      const matchesQuery =
        !normalizedQuery ||
        `${model.name} ${model.id} ${provider}`
          .toLowerCase()
          .includes(normalizedQuery)
      return matchesProvider && matchesQuery
    })
  }, [models, providerFilter, query])

  function toggleFavorite(modelId: string) {
    setFavorites((current) => {
      const next = current.includes(modelId)
        ? current.filter((id) => id !== modelId)
        : [...current, modelId]
      return next
    })
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setQuery("")
          setProviderFilter("All")
        }
        setOpen(nextOpen)
      }}
    >
      <Popover.Trigger
        type="button"
        disabled={disabled}
        aria-label={disabled ? disabledTitle : "Choose model"}
        title={disabled ? disabledTitle : selectedModel?.name}
        className="inline-flex h-8 max-w-[min(15rem,48vw)] min-w-0 items-center gap-2 rounded-full border border-border/70 bg-muted/75 px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
      >
        {selectedModel && (
          <ProviderLogo provider={getProvider(selectedModel)} size="sm" />
        )}
        <span className="min-w-0 flex-1 truncate">
          {selectedModel?.name ?? "Select model"}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          className="z-50 max-w-[calc(100vw-1rem)] outline-none"
        >
          <Popover.Popup className="relative flex max-h-[min(80dvh,36rem)] w-[min(32rem,calc(100vw_-_1rem))] flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none">
            <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-left">
              <div className="min-w-0">
                <Popover.Title className="text-sm font-semibold">
                  Choose a model
                </Popover.Title>
                <Popover.Description className="mt-0.5 text-xs text-muted-foreground">
                  {models.length} available models across {providers.length - 1}{" "}
                  providers
                </Popover.Description>
              </div>
              <Popover.Close
                type="button"
                aria-label="Close model picker"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </Popover.Close>
            </div>

            <div className="px-4 sm:px-5">
              <label className="flex h-11 items-center gap-3 rounded-lg bg-muted px-3 text-muted-foreground focus-within:ring-2 focus-within:ring-ring/40">
                <Search className="size-4 shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Search ${models.length} models...`}
                  aria-label="Search models"
                  className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-background"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </label>
            </div>

            <div
              aria-label="Filter by provider"
              className="mt-3 flex shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-2 sm:px-5 [&::-webkit-scrollbar]:hidden"
            >
              {providers.map((provider) => (
                <button
                  key={provider}
                  type="button"
                  aria-pressed={providerFilter === provider}
                  onClick={() => setProviderFilter(provider)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm transition-colors",
                    providerFilter === provider
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  )}
                >
                  {provider !== "All" && (
                    <ProviderLogo provider={provider} size="sm" />
                  )}
                  {provider}
                  {provider === "All" && (
                    <span className="text-xs opacity-70">{models.length}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 sm:px-4">
              {filteredModels.length === 0 ? (
                <p className="px-3 py-12 text-center text-sm text-muted-foreground">
                  No models match your search.
                </p>
              ) : (
                <ul className="space-y-1">
                  {filteredModels.map((model) => {
                    const provider = getProvider(model)
                    const isSelected = model.id === value
                    const isFavorite = favorites.includes(model.id)
                    return (
                      <li
                        key={model.id}
                        className={cn(
                          "flex min-h-[4.75rem] items-center gap-3 rounded-xl px-3 py-2 transition-colors",
                          isSelected ? "bg-primary/10" : "hover:bg-muted/70"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onValueChange(model.id)
                            setOpen(false)
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <ProviderLogo provider={provider} />
                          <span className="min-w-0 flex-1">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-sm font-semibold">
                                {model.name}
                              </span>
                              <span className="hidden shrink-0 text-[10px] font-medium text-muted-foreground uppercase sm:inline">
                                {provider}
                              </span>
                            </span>
                            <span className="mt-1 block truncate text-xs text-muted-foreground">
                              {getModelSummary(model, provider)}
                            </span>
                          </span>
                          {isSelected && (
                            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <Check className="size-3.5" aria-hidden="true" />
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={
                            isFavorite
                              ? `Remove ${model.name} from favorites`
                              : `Add ${model.name} to favorites`
                          }
                          aria-pressed={isFavorite}
                          onClick={() => toggleFavorite(model.id)}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-amber-500"
                        >
                          <Star
                            className={cn(
                              "size-4",
                              isFavorite && "fill-amber-400 text-amber-500"
                            )}
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div className="flex shrink-0 items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground sm:px-5">
              <span>{filteredModels.length} models shown</span>
              <span>{favorites.length} favorites</span>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
