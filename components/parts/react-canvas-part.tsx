"use client"

import * as React from "react"
import { Dialog } from "@base-ui/react/dialog"
import {
  CodeIcon,
  DownloadIcon,
  ExpandIcon,
  EyeIcon,
  FileCodeIcon,
  FileDownIcon,
  GlobeIcon,
  PanelsTopLeftIcon,
  XIcon,
} from "lucide-react"

import type { ReactCanvasToolPart } from "@/tools"
import { StatusIcon } from "@/components/status-icon"
import { Button } from "@/components/ui/button"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TraceLine, TraceIcon, TraceTitle } from "@/components/ui/trace"
import { cn } from "@/lib/utils"

const REACT_VERSION = "19.3.0"
const REACT_ESM_URL = `https://esm.sh/react@${REACT_VERSION}`
const REACT_JSX_RUNTIME_URL = `https://esm.sh/react@${REACT_VERSION}/jsx-runtime`

const ALLOWED_IMPORTS = new Set([
  "react",
  "react/jsx-runtime",
  "react-dom",
  "react-dom/client",
])

type CompiledPreview =
  | { status: "compiling" }
  | { status: "ready"; srcDoc: string }
  | { status: "error"; error: string }

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function slugifyTitle(title: string) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "canvas"
  )
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function findDisallowedImports(code: string): string[] {
  const specifiers = new Set<string>()
  const pattern = /(?:\bfrom\s*|\bimport\s*|import\s*\(\s*)["']([^"']+)["']/g
  for (const match of code.matchAll(pattern)) {
    const specifier = match[1]
    if (specifier && !ALLOWED_IMPORTS.has(specifier)) {
      specifiers.add(specifier)
    }
  }
  return [...specifiers]
}

// Point the component name we can render at the default export. Named
// default exports keep their binding; an anonymous/other default export is
// rewritten to a const we can reference from the boot code appended below.
function extractDefaultExport(code: string): { code: string; binding: string } {
  const namedFunction =
    /export\s+default\s+(?:function|class)\s+([A-Za-z_$][\w$]*)/.exec(code)
  if (namedFunction?.[1]) {
    return { code, binding: namedFunction[1] }
  }
  const namedReference =
    /export\s+default\s+([A-Za-z_$][\w$]*)\s*(?:;|\n|$)/.exec(code)
  // `export default function () {}` / `export default () => ...` have no
  // binding; everything else with a plain identifier does.
  if (
    namedReference?.[1] &&
    namedReference[1] !== "function" &&
    namedReference[1] !== "class"
  ) {
    return { code, binding: namedReference[1] }
  }
  if (!/export\s+default\b/.test(code)) {
    throw new Error(
      "Canvas code must default-export a component (e.g. `export default function App() {...}`)."
    )
  }
  return {
    code: code.replace(/export\s+default\b/, "const __CanvasApp ="),
    binding: "__CanvasApp",
  }
}

function buildPreviewDocument(
  compiledModulesCode: string,
  binding: string,
  title: string
) {
  const bootCode = `
import { createElement, Component } from "react";
import { createRoot } from "react-dom/client";

class __CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return createElement(
        "pre",
        {
          style: {
            margin: "1rem",
            padding: "1rem",
            borderRadius: "0.75rem",
            background: "#fef2f2",
            color: "#b91c1c",
            fontSize: "0.8125rem",
            whiteSpace: "pre-wrap",
          },
        },
        String(this.state.error && this.state.error.message || this.state.error)
      );
    }
    return this.props.children;
  }
}

try {
  const rootElement = document.getElementById("root");
  createRoot(rootElement).render(
    createElement(__CanvasErrorBoundary, null, createElement(${binding}))
  );
} catch (error) {
  window.__canvasShowError(error);
}
`
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<script src="https://cdn.tailwindcss.com"></script>
<style>
  html, body { margin: 0; padding: 0; background: #fff; }
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
</style>
<script>
  window.__canvasShowError = function (error) {
    var root = document.getElementById("root");
    if (!root) return;
    var pre = document.createElement("pre");
    pre.textContent = "Canvas error: " + (error && error.message ? error.message : String(error));
    pre.style.cssText = "margin:1rem;padding:1rem;border-radius:0.75rem;background:#fef2f2;color:#b91c1c;font-size:0.8125rem;white-space:pre-wrap";
    root.replaceChildren(pre);
  };
  window.addEventListener("error", function (event) {
    window.__canvasShowError(event.message || event.error);
  });
</script>
<script type="importmap">
{"imports":{"react":"${REACT_ESM_URL}","react/jsx-runtime":"${REACT_JSX_RUNTIME_URL}","react-dom":"https://esm.sh/react-dom@${REACT_VERSION}?external=react","react-dom/client":"https://esm.sh/react-dom@${REACT_VERSION}/client?external=react"}}
</script>
</head>
<body>
<div id="root"></div>
<script type="module">
${compiledModulesCode}

${bootCode}
</script>
</body>
</html>`
}

async function compileReactPreview(
  code: string,
  title: string
): Promise<CompiledPreview> {
  if (/<\/script\b/i.test(code)) {
    return {
      status: "error",
      error: "Canvas code must not contain a closing </script> tag.",
    }
  }
  const disallowed = findDisallowedImports(code)
  if (disallowed.length > 0) {
    return {
      status: "error",
      error: `Canvas code may only import from "react". Remove imports from: ${disallowed.join(", ")}.`,
    }
  }

  let prepared: ReturnType<typeof extractDefaultExport>
  try {
    prepared = extractDefaultExport(code)
  } catch (error) {
    return {
      status: "error",
      error:
        error instanceof Error
          ? error.message
          : "Canvas code must default-export a component.",
    }
  }

  try {
    const Babel = await import("@babel/standalone")
    const result = Babel.transform(prepared.code, {
      presets: [
        // The .tsx filename enables TSX parsing/typescript preset in
        // @babel/standalone v8 (isTSX/allExtensions options were removed).
        "typescript",
        ["react", { runtime: "automatic" }],
      ],
      filename: "App.tsx",
      sourceType: "module",
    })
    const compiled = result?.code ?? ""
    if (/<\/script\b/i.test(compiled)) {
      return {
        status: "error",
        error: "Compiled canvas unexpectedly contains a closing </script> tag.",
      }
    }
    return {
      status: "ready",
      srcDoc: buildPreviewDocument(compiled, prepared.binding, title),
    }
  } catch (error) {
    return {
      status: "error",
      error:
        error instanceof Error
          ? error.message
          : "Failed to compile the canvas component.",
    }
  }
}

function runningLine(isStreaming: boolean, label: string) {
  return (
    <TraceLine status={isStreaming ? "running" : "pending"}>
      <TraceIcon>
        <StatusIcon
          status={isStreaming ? "running" : undefined}
          icon={PanelsTopLeftIcon}
        />
      </TraceIcon>
      <TraceTitle>{label}</TraceTitle>
    </TraceLine>
  )
}

function errorLine(message: string, fallback: string) {
  return (
    <TraceLine status="error">
      <TraceIcon>
        <StatusIcon status="error" icon={PanelsTopLeftIcon} />
      </TraceIcon>
      <TraceTitle>{message || fallback}</TraceTitle>
    </TraceLine>
  )
}

export function ReactCanvasPart({
  part,
  isStreaming,
}: {
  part: ReactCanvasToolPart
  isStreaming: boolean
}) {
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState<"preview" | "code">(
    "preview"
  )
  const [compiled, setCompiled] = React.useState<CompiledPreview>({
    status: "compiling",
  })

  const code = part.state === "output-available" ? part.output.code : null
  const title = part.state === "output-available" ? part.output.title : null
  const description =
    part.state === "output-available" ? part.output.description : undefined

  React.useEffect(() => {
    if (!code || !title) return
    let cancelled = false
    void compileReactPreview(code, title).then((result) => {
      if (!cancelled) setCompiled(result)
    })
    return () => {
      cancelled = true
    }
  }, [code, title])

  if (part.state === "output-error") {
    // Backstop guard (repeat tool call within one request): the real
    // canvas is already shown above, so stay silent instead of adding a
    // duplicate error line to the trace.
    if (part.errorText?.includes("already called for this request")) {
      return null
    }
    return errorLine(part.errorText ?? "", "Canvas failed")
  }

  if (part.state !== "output-available" || !code || !title) {
    return runningLine(isStreaming, "Building React canvas")
  }

  const slug = slugifyTitle(title)
  const srcDoc = compiled.status === "ready" ? compiled.srcDoc : null

  const downloadActions = [
    {
      label: "TSX source (.tsx)",
      filename: `${slug}.tsx`,
      icon: FileCodeIcon,
      onDownload: () =>
        downloadTextFile(`${slug}.tsx`, code, "text/x-typescript"),
    },
    ...(srcDoc
      ? [
          {
            label: "Standalone preview (.html)",
            filename: `${slug}.html`,
            icon: GlobeIcon,
            onDownload: () =>
              downloadTextFile(`${slug}.html`, srcDoc, "text/html"),
          },
        ]
      : []),
  ]

  const previewHeightClass = "h-[20rem] sm:h-96 lg:h-[28rem]"
  const previewBody = (
    <>
      {compiled.status === "error" ? (
        <div
          role="alert"
          className="min-w-0 rounded-xl bg-destructive/10 p-4 text-sm break-all whitespace-pre-wrap text-destructive"
        >
          {compiled.error}
        </div>
      ) : srcDoc ? (
        // allow-scripts only: the preview runs in an opaque origin and
        // cannot reach the parent app's DOM, storage, or credentials.
        <iframe
          title={title}
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className={`${previewHeightClass} w-full min-w-0 rounded-xl border bg-white`}
        />
      ) : (
        <div
          className={`flex ${previewHeightClass} w-full min-w-0 items-center justify-center rounded-xl border bg-muted/40 text-sm text-muted-foreground`}
        >
          Compiling preview…
        </div>
      )}
    </>
  )

  const codeBody = (
    <CodeBlock size="sm" className="max-h-80 w-full min-w-0 sm:max-h-96">
      <CodeBlockHeader>
        <CodeBlockTitle>{slug}.tsx</CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent>{code}</CodeBlockContent>
    </CodeBlock>
  )

  // No wrapper div around the TraceLine: the Trace container sizes any
  // direct child that contains a trace-line to fit-content (w-fit), which
  // would shrink this card instead of giving it the full message width.
  // The Trace gap handles spacing between these siblings.
  return (
    <>
      <TraceLine className="max-w-full">
        <TraceIcon>
          <StatusIcon icon={PanelsTopLeftIcon} />
        </TraceIcon>
        <TraceTitle>Canvas: {title}</TraceTitle>
      </TraceLine>
      {description && (
        <p className="text-xs break-words text-muted-foreground">
          {description}
        </p>
      )}

      <div className="w-full min-w-0 space-y-2 rounded-2xl border bg-card p-2.5 sm:p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-lg border bg-background p-0.5"
            role="tablist"
            aria-label="Canvas view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "preview"}
              onClick={() => setActiveTab("preview")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                activeTab === "preview"
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <EyeIcon aria-hidden="true" className="size-3.5" />
              Preview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "code"}
              onClick={() => setActiveTab("code")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                activeTab === "code"
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <CodeIcon aria-hidden="true" className="size-3.5" />
              Code
            </button>
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!srcDoc}
              aria-label="Open full-screen preview"
              onClick={() => setPreviewOpen(true)}
            >
              <ExpandIcon aria-hidden="true" />
              <span className="hidden sm:inline">Full-screen</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Download canvas"
                  >
                    <FileDownIcon aria-hidden="true" />
                    <span className="hidden sm:inline">Download</span>
                  </Button>
                }
              />
              <DropdownMenuContent side="top" className="w-56">
                {downloadActions.map((action) => {
                  const ActionIcon = action.icon
                  return (
                    <DropdownMenuItem
                      key={action.filename}
                      onClick={action.onDownload}
                    >
                      <ActionIcon aria-hidden="true" />
                      {action.label}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {activeTab === "preview" ? previewBody : codeBody}
      </div>

      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-background" />
          <Dialog.Popup className="fixed inset-0 z-50 flex flex-col bg-background outline-none">
            <div className="flex shrink-0 items-center gap-2 border-b px-4 py-3 sm:px-6">
              <Dialog.Title className="min-w-0 flex-1 truncate text-base font-semibold">
                {title}
              </Dialog.Title>
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                {downloadActions.map((action) => (
                  <Button
                    key={action.filename}
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={action.onDownload}
                  >
                    <DownloadIcon aria-hidden="true" />
                    {action.label.replace(/\s*\(.*\)$/, "")}
                  </Button>
                ))}
              </div>
              <Dialog.Close
                render={
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="outline"
                    aria-label="Close full-screen preview"
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                }
              />
            </div>
            <div className="min-h-0 flex-1 p-4 sm:p-6">
              {srcDoc ? (
                <iframe
                  title={title}
                  sandbox="allow-scripts"
                  srcDoc={srcDoc}
                  className="h-full min-h-0 w-full rounded-xl border bg-white"
                />
              ) : (
                previewBody
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-4 py-3 sm:hidden">
              {downloadActions.map((action) => (
                <Button
                  key={action.filename}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={action.onDownload}
                >
                  <DownloadIcon aria-hidden="true" />
                  {action.label}
                </Button>
              ))}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
