"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Monitor, Moon, Sun } from "@/components/coolicons"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const themes = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
]

const subscribeToHydration = () => () => {}
const getClientSnapshot = () => true
const getServerSnapshot = () => false

export function ThemeSelect() {
  const { theme, setTheme } = useTheme()
  const isHydrated = React.useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot
  )

  return (
    <Select
      items={themes}
      value={isHydrated ? (theme ?? "system") : "system"}
      onValueChange={(value) => {
        if (typeof value === "string") setTheme(value)
      }}
    >
      <SelectTrigger
        aria-label="Color theme"
        className="h-8 w-28 rounded-lg bg-background px-2 text-xs"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectGroup>
          {themes.map(({ value, label, icon: Icon }) => (
            <SelectItem key={value} value={value}>
              <Icon aria-hidden="true" />
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
