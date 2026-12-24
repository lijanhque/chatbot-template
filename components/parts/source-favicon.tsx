"use client"

import * as React from "react"

import { GlobeIcon } from "@/components/coolicons"
import { safeHttpUrl } from "@/lib/utils"

export function SourceFavicon({ url }: { url: string }) {
  const [status, setStatus] = React.useState<"loading" | "loaded" | "error">(
    "loading"
  )
  const safeUrl = safeHttpUrl(url)

  if (!safeUrl || status === "error") {
    return <GlobeIcon className="size-3.5" aria-hidden="true" />
  }

  return (
    <>
      {status === "loading" && (
        <GlobeIcon className="size-3.5" aria-hidden="true" />
      )}
      {/* Source favicons are decorative; keep a globe visible if unavailable. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={new URL("/favicon.ico", safeUrl).toString()}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className={status === "loaded" ? "size-full object-contain" : "hidden"}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </>
  )
}
