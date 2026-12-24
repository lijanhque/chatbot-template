import {
  CircleAlertIcon,
  CircleCheckIcon,
  LoaderCircleIcon,
  type Coolicon,
} from "@/components/coolicons"

export function StatusIcon({
  status,
  icon: ToolIcon,
}: {
  status?: "running" | "error"
  icon?: Coolicon
}) {
  if (ToolIcon) {
    return (
      <span
        className="relative inline-grid size-4 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"
      >
        <ToolIcon className="size-3.5" />
        {status !== "running" && (
          <span className="absolute -right-1 -bottom-1 grid size-2.5 place-items-center rounded-full bg-background text-muted-foreground ring-1 ring-background">
            {status === "error" ? (
              <CircleAlertIcon className="size-2.5 text-destructive" />
            ) : (
              <CircleCheckIcon className="size-2.5 text-emerald-600 dark:text-emerald-400" />
            )}
          </span>
        )}
      </span>
    )
  }

  if (status === "running") {
    return <LoaderCircleIcon />
  }

  if (status === "error") {
    return <CircleAlertIcon />
  }

  return <CircleCheckIcon />
}
