export const githubPluginIds = [
  "github-issues",
  "github-pull-requests",
  "github-repositories",
] as const

export const googlePluginIds = ["google-docs", "google-sheets"] as const

export const notionPluginIds = ["notion"] as const

export const pluginIds = [
  ...githubPluginIds,
  ...googlePluginIds,
  ...notionPluginIds,
] as const

export type PluginId = (typeof pluginIds)[number]
