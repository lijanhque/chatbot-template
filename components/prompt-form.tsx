"use client"

import * as React from "react"
import Image from "next/image"
import {
  ArrowUpIcon,
  FileIcon,
  ImageIcon,
  PlusIcon,
  PuzzleIcon,
  SquareIcon,
  XIcon,
} from "lucide-react"
import type { FileUIPart } from "ai"
import { upload } from "@vercel/blob/client"

import { type GatewayModel } from "@/lib/models"
import { ModelSelect } from "@/components/model-select"
import {
  Attachment,
  AttachmentAction,
  AttachmentContent,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"

export function PromptForm({
  models,
  model,
  onModelChange,
  isBusy,
  userId,
  onRequireAuth,
  onSubmit,
  onStop,
}: {
  models: GatewayModel[]
  model: string
  onModelChange: (model: string) => void
  isBusy: boolean
  userId: string | null
  onRequireAuth: () => void
  onSubmit: (text: string, files: FileUIPart[]) => void
  onStop: () => void
}) {
  const [input, setInput] = React.useState("")
  const [files, setFiles] = React.useState<FileUIPart[]>([])
  const [fileError, setFileError] = React.useState("")
  const [isUploading, setIsUploading] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  function handleSubmit(event?: React.FormEvent) {
    event?.preventDefault()
    const text = input.trim()
    if ((!text && files.length === 0) || isBusy || isUploading) return
    onSubmit(text, files)
    setInput("")
    setFiles([])
    setFileError("")
  }

  async function handleFilesChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    if (!selectedFiles?.length) return

    event.currentTarget.value = ""
    if (!userId) {
      onRequireAuth()
      return
    }

    setFileError("")
    setIsUploading(true)
    const results = await Promise.all(
      selectedFiles.map(async (file) => {
        try {
          const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
          const blob = await upload(
            `${userId}/${crypto.randomUUID()}-${safeFilename || "upload"}`,
            file,
            {
              access: "public",
              handleUploadUrl: "/api/upload",
              clientPayload: userId,
              contentType: file.type || undefined,
              multipart: file.size > 5 * 1024 * 1024,
            }
          )

          return {
            part: {
              type: "file" as const,
              url: blob.url,
              mediaType: blob.contentType || file.type || "application/octet-stream",
              filename: file.name,
            },
          }
        } catch (error) {
          return {
            error:
              error instanceof Error
                ? error.message
                : `Unable to upload ${file.name}.`,
          }
        }
      })
    )

    const uploadedFiles: FileUIPart[] = []
    const uploadErrors: string[] = []
    for (const result of results) {
      if ("part" in result && result.part) {
        uploadedFiles.push(result.part)
      } else if ("error" in result) {
        uploadErrors.push(result.error)
      }
    }

    if (uploadedFiles.length > 0) {
      setFiles((currentFiles) => [...currentFiles, ...uploadedFiles])
    }
    if (uploadErrors.length > 0) {
      setFileError(
        uploadErrors.length === 1
          ? uploadErrors[0]
          : `${uploadErrors.length} files could not be uploaded.`
      )
    }
    setIsUploading(false)
  }

  return (
    <form onSubmit={handleSubmit}>
      <InputGroup>
        {files.length > 0 && (
          <AttachmentGroup className="w-full flex-wrap px-2.5 pt-2">
            {files.map((file, index) => {
              const isImage = file.mediaType.startsWith("image/")
              return (
                <Attachment
                  key={`${file.filename ?? file.mediaType}-${index}`}
                  size="sm"
                  className="max-w-56"
                >
                  <AttachmentMedia variant={isImage ? "image" : "icon"}>
                    {isImage ? (
                      <Image
                        src={file.url}
                        alt={file.filename ?? "Selected image"}
                        width={40}
                        height={40}
                        unoptimized
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileIcon aria-hidden="true" />
                    )}
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>
                      {file.filename ?? "Attached file"}
                    </AttachmentTitle>
                  </AttachmentContent>
                  <AttachmentAction
                    type="button"
                    aria-label={`Remove ${file.filename ?? "attached file"}`}
                    onClick={() =>
                      setFiles((currentFiles) =>
                        currentFiles.filter(
                          (_, fileIndex) => fileIndex !== index
                        )
                      )
                    }
                  >
                    <XIcon />
                  </AttachmentAction>
                </Attachment>
              )
            })}
          </AttachmentGroup>
        )}
        <InputGroupTextarea
          placeholder="Send a message…"
          className="p-3.5"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              handleSubmit()
            }
          }}
        />
        <InputGroupAddon align="block-end">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  aria-label="Add attachments or plugins"
                  disabled={isBusy || isUploading}
                >
                  <PlusIcon />
                </InputGroupButton>
              }
            />
            <DropdownMenuContent side="top" className="w-56">
              <DropdownMenuItem
                onClick={() =>
                  userId ? fileInputRef.current?.click() : onRequireAuth()
                }
              >
                <ImageIcon aria-hidden="true" />
                Upload files and photos
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>
                <PuzzleIcon aria-hidden="true" />
                Demo plugin
                <span className="ml-auto text-xs text-muted-foreground">
                  Demo
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ModelSelect
            models={models}
            value={model}
            onValueChange={onModelChange}
          />
          {isBusy ? (
            <InputGroupButton
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Stop generating"
              className="ml-auto"
              onClick={onStop}
            >
              <SquareIcon />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              aria-label="Send message"
              className="ml-auto"
              disabled={
                isUploading || (!input.trim() && files.length === 0)
              }
            >
              <ArrowUpIcon />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.md,.csv,.json,.doc,.docx,.xlsx,.pptx"
        className="hidden"
        aria-label="Choose files to attach"
        onChange={handleFilesChange}
      />
      {isUploading && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Uploading attachments…
        </p>
      )}
      {fileError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {fileError}
        </p>
      )}
    </form>
  )
}
