"use client"

import * as React from "react"
import {
  BlocksIcon,
  BotIcon,
  CheckIcon,
  ChevronRightIcon,
  FilePlus2Icon,
  Globe2Icon,
  LayoutDashboardIcon,
  PlusIcon,
  SearchIcon,
  TerminalSquareIcon,
} from "lucide-react"

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"

type ToolItem = {
  label: string
  description: string
  icon: React.ElementType
  iconColor: string
  enabled: boolean
  configured: boolean
  onToggle: (checked: boolean) => void
}

function ToolItemRow({
  label,
  description,
  icon: Icon,
  iconColor,
  enabled,
  configured,
  onToggle,
}: ToolItem) {
  const unavailable = !configured

  return (
    <button
      type="button"
      onClick={() => configured && onToggle(!enabled)}
      disabled={unavailable}
      aria-pressed={enabled}
      className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
        enabled
          ? "border-primary/30 bg-primary/[0.06] shadow-sm"
          : "border-border/70 bg-background hover:border-border hover:bg-muted/50"
      } ${unavailable ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted/70 ${iconColor}`}
      >
        <Icon aria-hidden="true" className="size-[19px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-sm font-medium text-foreground">
          {label}
          {enabled && (
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              On
            </span>
          )}
        </span>
        <span className="text-xs leading-relaxed text-muted-foreground">
          {description}
          {unavailable && " · needs configuration"}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
          enabled
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/35 bg-background"
        }`}
      >
        {enabled && <CheckIcon className="size-3.5" strokeWidth={2.8} />}
      </span>
    </button>
  )
}

type ToolDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  parallelSearchEnabled: boolean
  parallelSearchConfigured: boolean
  onParallelSearchEnabledChange: (enabled: boolean) => void
  webSearchEnabled: boolean
  webSearchConfigured: boolean
  onWebSearchEnabledChange: (enabled: boolean) => void
  codeExecutionEnabled: boolean
  codeExecutionConfigured: boolean
  onCodeExecutionEnabledChange: (enabled: boolean) => void
  canvasEnabled: boolean
  onCanvasEnabledChange: (enabled: boolean) => void
  agentModeEnabled: boolean
  agentModeConfigured: boolean
  onAgentModeEnabledChange: (enabled: boolean) => void
  onUploadFiles: () => void
  onManageApps: () => void
}

export function ToolDrawerTrigger({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenChange(true)}
      aria-label="Open tools and apps"
      title="Tools and apps"
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/60 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <PlusIcon className="size-4" aria-hidden="true" />
    </button>
  )
}

export function ToolDrawer({
  open,
  onOpenChange,
  parallelSearchEnabled,
  parallelSearchConfigured,
  onParallelSearchEnabledChange,
  webSearchEnabled,
  webSearchConfigured,
  onWebSearchEnabledChange,
  codeExecutionEnabled,
  codeExecutionConfigured,
  onCodeExecutionEnabledChange,
  canvasEnabled,
  onCanvasEnabledChange,
  agentModeEnabled,
  agentModeConfigured,
  onAgentModeEnabledChange,
  onUploadFiles,
  onManageApps,
}: ToolDrawerProps) {
  const enabledCount = [
    parallelSearchEnabled,
    webSearchEnabled,
    codeExecutionEnabled,
    canvasEnabled,
    agentModeEnabled,
  ].filter(Boolean).length

  return (
    <Drawer open={open} onOpenChange={onOpenChange} modal swipeDirection="down">
      <DrawerContent className="mx-auto max-h-[88dvh] w-full max-w-xl overflow-hidden rounded-t-3xl border-border/80 bg-background p-0">
        <div className="max-h-[88dvh] overflow-y-auto overscroll-contain px-5 pb-7 sm:px-6">
          <DrawerHeader className="px-0 pb-4 pt-5 text-left">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <DrawerTitle className="text-lg font-semibold tracking-tight">
                  Tools & apps
                </DrawerTitle>
                <DrawerDescription className="max-w-sm text-xs leading-relaxed">
                  Choose what the assistant can use in this conversation. Your
                  active selections appear above the prompt.
                </DrawerDescription>
              </div>
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
                <span
                  className={`size-1.5 rounded-full ${
                    enabledCount ? "bg-emerald-500" : "bg-muted-foreground/50"
                  }`}
                />
                {enabledCount} active
              </span>
            </div>
          </DrawerHeader>

          <section aria-labelledby="assistant-mode-heading" className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h3
                id="assistant-mode-heading"
                className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground"
              >
                Assistant mode
              </h3>
              <span className="text-[11px] text-muted-foreground">
                Execution style
              </span>
            </div>
            <button
              type="button"
              disabled={!agentModeConfigured}
              aria-pressed={agentModeEnabled}
              onClick={() =>
                agentModeConfigured && onAgentModeEnabledChange(!agentModeEnabled)
              }
              className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                agentModeEnabled
                  ? "border-violet-500/30 bg-violet-500/[0.07]"
                  : "border-border/70 bg-background hover:bg-muted/50"
              } ${!agentModeConfigured ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500">
                <BotIcon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-medium">
                  Agent mode{" "}
                  {agentModeEnabled && (
                    <span className="rounded-full bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-500">
                      Active
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  Multi-step research, planning, and tool use
                  {!agentModeConfigured && " · needs configuration"}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`flex size-5 items-center justify-center rounded-full border ${
                  agentModeEnabled
                    ? "border-violet-500 bg-violet-500 text-white"
                    : "border-muted-foreground/35"
                }`}
              >
                {agentModeEnabled && <CheckIcon className="size-3.5" />}
              </span>
            </button>
          </section>

          <section aria-labelledby="tools-heading" className="mt-6 space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h3
                id="tools-heading"
                className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground"
              >
                Built-in tools
              </h3>
              <span className="text-[11px] text-muted-foreground">
                Toggle to enable
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <ToolItemRow
                label="Web search"
                description="Search the web in parallel"
                icon={Globe2Icon}
                iconColor="text-sky-500"
                enabled={parallelSearchEnabled}
                configured={parallelSearchConfigured}
                onToggle={onParallelSearchEnabledChange}
              />
              <ToolItemRow
                label="Firecrawl search"
                description="Web search with page content"
                icon={SearchIcon}
                iconColor="text-orange-500"
                enabled={webSearchEnabled}
                configured={webSearchConfigured}
                onToggle={onWebSearchEnabledChange}
              />
              <ToolItemRow
                label="Python execution"
                description="Run code and calculations"
                icon={TerminalSquareIcon}
                iconColor="text-emerald-500"
                enabled={codeExecutionEnabled}
                configured={codeExecutionConfigured}
                onToggle={onCodeExecutionEnabledChange}
              />
              <ToolItemRow
                label="Canvas"
                description="Create interactive previews"
                icon={LayoutDashboardIcon}
                iconColor="text-fuchsia-500"
                enabled={canvasEnabled}
                configured={true}
                onToggle={onCanvasEnabledChange}
              />
            </div>
          </section>

          <section
            aria-labelledby="add-to-chat-heading"
            className="mt-6 space-y-2.5"
          >
            <h3
              id="add-to-chat-heading"
              className="px-0.5 text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground"
            >
              Add to chat
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onUploadFiles()
                }}
                className="group flex min-h-[68px] items-center gap-3 rounded-xl border border-border/70 bg-background px-3.5 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <FilePlus2Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">Upload files</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Images and documents
                  </span>
                </span>
                <ChevronRightIcon
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onManageApps()
                }}
                className="group flex min-h-[68px] items-center gap-3 rounded-xl border border-border/70 bg-background px-3.5 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500">
                  <BlocksIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    Connected apps
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    GitHub, Google, Notion
                  </span>
                </span>
                <ChevronRightIcon
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>

          <p className="mt-5 text-center text-[11px] text-muted-foreground">
            Tip: press <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">@</kbd> in the prompt to open this panel.
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  )
}