"use client"

import * as React from "react"

import { type GatewayModel } from "@/lib/models"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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
  const items = React.useMemo(
    () => models.map((model) => ({ label: model.name, value: model.id })),
    [models]
  )

  return (
    <Select
      items={items}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next)
      }}
    >
      <SelectTrigger
        aria-label="Model"
        title={
          disabled && disabledTitle
            ? disabledTitle
            : models.find((model) => model.id === value)?.name
        }
        className="max-w-[min(12rem,40vw)] min-w-0 flex-1 bg-background sm:max-w-52 sm:flex-none"
      >
        <SelectValue className="min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
