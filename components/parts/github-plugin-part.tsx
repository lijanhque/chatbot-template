"use client"

import { Button } from "@/components/ui/button"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { GitBranchIcon } from "@/components/coolicons"
import { StatusIcon } from "@/components/status-icon"
import {
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { type GitHubPluginToolPart } from "@/tools"

export function GitHubPluginPart({
  part,
  onApproval,
}: {
  part: GitHubPluginToolPart
  onApproval: (approvalId: string, approved: boolean) => void
}) {
  if (
    part.type === "tool-github_issues" &&
    part.state === "approval-requested" &&
    part.input.operation === "add_labels"
  ) {
    return (
      <div className="space-y-2 rounded-xl border bg-background p-3 text-sm">
        <p className="font-medium">Approve GitHub label update?</p>
        <p className="text-muted-foreground">
          Add {part.input.labels.map((label) => `“${label}”`).join(", ")} to{" "}
          <a
            href={`https://github.com/${part.input.owner}/${part.input.repository}/issues/${part.input.issueNumber}`}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
          >
            {part.input.owner}/{part.input.repository}#{part.input.issueNumber}
          </a>
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => onApproval(part.approval.id, true)}
          >
            Approve
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onApproval(part.approval.id, false)}
          >
            Deny
          </Button>
        </div>
      </div>
    )
  }

  if (part.state === "output-denied") {
    return (
      <p className="text-sm text-muted-foreground">
        GitHub action was not approved.
      </p>
    )
  }

  if (part.state === "output-error") {
    return (
      <p role="alert" className="text-sm text-destructive">
        GitHub action failed: {part.errorText}
      </p>
    )
  }

  if (part.state !== "output-available") {
    return (
      <TraceLine status="running">
        <TraceIcon>
          <StatusIcon status="running" icon={GitBranchIcon} />
        </TraceIcon>
        <TraceTitle>
          {part.state === "approval-responded"
            ? "Waiting for GitHub"
            : "Using GitHub"}
        </TraceTitle>
      </TraceLine>
    )
  }

  if ("error" in part.output) {
    return (
      <p role="alert" className="text-sm text-destructive">
        GitHub action failed: {part.output.error}
      </p>
    )
  }

  if (!part.output) {
    return (
      <p role="alert" className="text-sm text-destructive">
        GitHub returned no result.
      </p>
    )
  }

  if ("tree" in part.output) {
    return (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>
          Listed {part.output.tree.length} paths in {part.output.ref}
          {part.output.truncated
            ? ` (${part.output.totalCount} total; showing the first ${part.output.tree.length})`
            : ""}
          .
        </p>
        <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border p-3 font-mono text-xs">
          {part.output.tree.map((entry) => (
            <li key={`${entry.type}:${entry.path}`}>
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:text-foreground"
              >
                {entry.type === "tree" ? `${entry.path}/` : entry.path}
              </a>
            </li>
          ))}
        </ul>
        {part.output.truncated && (
          <p>
            Ask to inspect a specific directory to browse paths beyond this
            list.
          </p>
        )}
      </div>
    )
  }

  if ("files" in part.output) {
    const readCount = part.output.files.filter(
      (file) => "content" in file
    ).length

    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Read {readCount} of {part.output.files.length} requested files. Expand
          a file to preview its contents.
        </p>
        {part.output.files.map((file) =>
          "content" in file ? (
            <FilePreview
              key={file.path}
              path={file.path}
              content={file.content}
              truncated={file.truncated}
              url={file.url}
            />
          ) : (
            <p key={file.path} role="alert" className="text-sm text-destructive">
              Could not read {file.path}: {file.error}
            </p>
          )
        )}
      </div>
    )
  }

  if ("file" in part.output) {
    return (
      <FilePreview
        path={part.output.file.path}
        content={part.output.file.content}
        truncated={part.output.file.truncated}
        url={part.output.file.url}
      />
    )
  }

  return (
    <p className="text-sm text-muted-foreground">
      {summarizeOutput(part.output)}
    </p>
  )
}

function FilePreview({
  path,
  content,
  truncated,
  url,
}: {
  path: string
  content: string
  truncated: boolean
  url: string
}) {
  return (
    <CodeBlock size="sm">
      <CodeBlockHeader>
        <CodeBlockTitle>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
          >
            {path}
          </a>
        </CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={content} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent className="max-h-96">{content}</CodeBlockContent>
      {truncated && (
        <p className="px-3 pb-3 text-xs text-muted-foreground">
          Preview truncated. Ask for a specific section or line range.
        </p>
      )}
    </CodeBlock>
  )
}

function summarizeOutput(
  output: Exclude<
    NonNullable<GitHubPluginToolPart["output"]>,
    { error: string }
  >
) {
  if ("issues" in output) return `Found ${output.issues.length} GitHub issues.`
  if ("updated" in output)
    return `Updated labels on issue #${output.issueNumber}.`
  if ("pullRequests" in output)
    return `Found ${output.pullRequests.length} GitHub pull requests.`
  if ("pullRequest" in output)
    return `Loaded pull request #${output.pullRequest.number} and ${output.pullRequest.files.length} changed files.`
  if ("repository" in output)
    return `Loaded GitHub repository ${output.repository.fullName}.`
  if ("branches" in output)
    return `Loaded ${output.branches.length} GitHub branches.`
  if ("commits" in output)
    return `Loaded ${output.commits.length} recent GitHub commits.`
  if ("tree" in output)
    return `Listed ${output.tree.length} paths in ${output.ref}${output.truncated ? " (list truncated)" : ""}.`
  if ("files" in output) {
    const readCount = output.files.filter((file) => "content" in file).length
    const errorCount = output.files.length - readCount
    return `Read ${readCount} files${errorCount ? `; ${errorCount} could not be read` : ""}.`
  }
  return `Read ${output.file.path} from GitHub${output.file.truncated ? " (truncated)" : ""}.`
}
