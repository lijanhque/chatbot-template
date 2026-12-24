"use client"

import * as React from "react"
import Link from "next/link"
import { Popover } from "@base-ui/react/popover"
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
  type Coolicon,
} from "@/components/coolicons"
import { cn } from "@/lib/utils"

type ToolItem = {
  label: string
  description: string
  icon: Coolicon
  enabled: boolean
  configured: boolean
  status?: string
  onToggle: (checked: boolean) => void
}

function ToolItemRow({
  label,
  description,
  icon: Icon,
  enabled,
  configured,
  status,
  onToggle,
}: ToolItem) {
  const unavailable = !configured

  return (
    <button
      type="button"
      onClick={() => configured && onToggle(!enabled)}
      disabled={unavailable}
      aria-pressed={enabled}
      title={
        unavailable
          ? `${description} · ${status ?? "Needs configuration"}`
          : description
      }
      className={cn(
        "group flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        enabled
          ? "bg-muted text-foreground"
          : "text-foreground hover:bg-muted/70",
        unavailable ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center text-muted-foreground">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
      {status && unavailable && (
        <span className="shrink-0 text-xs text-muted-foreground">{status}</span>
      )}
      <span
        aria-hidden="true"
        className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
          enabled
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/35"
        }`}
      >
        {enabled && <CheckIcon className="size-3" />}
      </span>
    </button>
  )
}

type ToolDrawerProps = {
  handle: ReturnType<typeof Popover.createHandle>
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
  paidFeaturesEnabled: boolean
  onAgentModeEnabledChange: (enabled: boolean) => void
  onUploadFiles: () => void
  onManageApps: () => void
}

export function ToolDrawerTrigger({
  handle,
}: {
  handle: ReturnType<typeof Popover.createHandle>
}) {
  return (
    <Popover.Trigger
      handle={handle}
      type="button"
      aria-label="Open tools and apps"
      title="Tools and apps"
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/60 text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <PlusIcon className="size-4" aria-hidden="true" />
    </Popover.Trigger>
  )
}

export function ToolDrawer({
  handle,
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
  paidFeaturesEnabled,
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
    <Popover.Root handle={handle} open={open} onOpenChange={onOpenChange}>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="start"
          sideOffset={6}
          className="z-50 max-w-[calc(100vw-1rem)] outline-none"
        >
          <Popover.Popup className="max-h-[min(75dvh,32rem)] w-[min(18rem,calc(100vw_-_1rem))] overflow-y-auto rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none">
            <div className="flex items-center justify-between px-2 py-1.5">
              <Popover.Title className="text-sm font-medium">
                Tools & apps
              </Popover.Title>
              <span className="text-xs text-muted-foreground">
                {enabledCount} active
              </span>
            </div>

            <div className="my-1 h-px bg-border" />

            <section aria-label="Assistant mode">
              <p className="px-2 py-1 text-xs text-muted-foreground">
                Assistant
              </p>
              <ToolItemRow
                label="Agent mode"
                description="Multi-step research and tool use"
                icon={BotIcon}
                enabled={agentModeEnabled}
                configured={agentModeConfigured && paidFeaturesEnabled}
                status={!paidFeaturesEnabled ? "Pro" : "Setup"}
                onToggle={onAgentModeEnabledChange}
              />
              {!paidFeaturesEnabled && (
                <Link
                  href="/pricing"
                  onClick={() => onOpenChange(false)}
                  className="ml-2 inline-flex min-h-8 items-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Compare plans
                </Link>
              )}
            </section>

            <div className="my-1 h-px bg-border" />

            <section aria-label="Built-in tools">
              <p className="px-2 py-1 text-xs text-muted-foreground">Tools</p>
              <ToolItemRow
                label="Web search"
                description="Search the web in parallel"
                icon={Globe2Icon}
                enabled={parallelSearchEnabled}
                configured={parallelSearchConfigured}
                status="Setup"
                onToggle={onParallelSearchEnabledChange}
              />
              <ToolItemRow
                label="Firecrawl search"
                description="Search with page content"
                icon={SearchIcon}
                enabled={webSearchEnabled}
                configured={webSearchConfigured}
                status="Setup"
                onToggle={onWebSearchEnabledChange}
              />
              <ToolItemRow
                label="Python execution"
                description="Run code and calculations"
                icon={TerminalSquareIcon}
                enabled={codeExecutionEnabled}
                configured={codeExecutionConfigured}
                status="Setup"
                onToggle={onCodeExecutionEnabledChange}
              />
              <ToolItemRow
                label="Canvas"
                description="Create interactive previews"
                icon={LayoutDashboardIcon}
                enabled={canvasEnabled}
                configured
                onToggle={onCanvasEnabledChange}
              />
            </section>

            <div className="my-1 h-px bg-border" />

            <section aria-label="Add to chat">
              <p className="px-2 py-1 text-xs text-muted-foreground">
                Add to chat
              </p>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onUploadFiles()
                }}
                className="group flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <FilePlus2Icon
                  className="ml-1 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">Upload files</span>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onManageApps()
                }}
                className="group flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <BlocksIcon
                  className="ml-1 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate">Connected apps</span>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </button>
            </section>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
