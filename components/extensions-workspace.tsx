"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Blocks, BookOpenText, Check, LoaderCircle, PlugZap, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type Skill = { id: string; name: string; description: string; instructions: string; enabled: boolean; updatedAt: string }
type Plugin = { id: string; name: string; endpoint: string; status: string; createdAt: string }

export function ExtensionsWorkspace({ initialSkills, initialPlugins }: { initialSkills: Skill[]; initialPlugins: Plugin[] }) {
  const [skills, setSkills] = React.useState(initialSkills)
  const [plugins, setPlugins] = React.useState(initialPlugins)
  const [loading, setLoading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState("")
  const [notice, setNotice] = React.useState("")
  const [skillForm, setSkillForm] = React.useState({ name: "", description: "", instructions: "" })
  const [pluginForm, setPluginForm] = React.useState({ name: "", endpoint: "" })

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/extensions", { cache: "no-store" })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? "Unable to load extensions.")
      setSkills(result.skills)
      setPlugins(result.plugins)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load extensions.")
    } finally {
      setLoading(false)
    }
  }, [])

  async function createExtension(payload: Record<string, string>) {
    setError("")
    setNotice("")
    setSaving(true)
    try {
      const response = await fetch("/api/extensions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? "Unable to save extension.")
      await load()
      setNotice(payload.type === "skill" ? "Skill saved and ready in chat." : "Plugin connected and enabled in chat.")
      if (payload.type === "skill") setSkillForm({ name: "", description: "", instructions: "" })
      else setPluginForm({ name: "", endpoint: "" })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save extension.")
    } finally {
      setSaving(false)
    }
  }

  async function updateExtension(id: string, body: { enabled?: boolean; active?: boolean }) {
    setError("")
    try {
      const response = await fetch(`/api/extensions/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? "Unable to update extension.")
      await load()
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update extension.")
    }
  }

  async function deleteExtension(id: string) {
    setError("")
    try {
      const response = await fetch(`/api/extensions/${id}`, { method: "DELETE" })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? "Unable to remove extension.")
      await load()
      setNotice("Extension removed.")
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to remove extension.")
    }
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to chat
          </Link>
          <span className="font-mono text-xs text-muted-foreground">VERTIX / EXTENSIONS</span>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 py-10 sm:px-8 sm:py-14">
        <section className="max-w-2xl">
          <p className="mb-3 font-mono text-xs tracking-[0.18em] text-muted-foreground">PERSONAL WORKSPACE</p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Skills & plugins</h1>
          <p className="mt-3 text-pretty text-base leading-relaxed text-muted-foreground">Shape how your assistant works. Skills add reusable instructions; plugins connect MCP tools to your chats.</p>
        </section>

        {(error || notice) && <p role={error ? "alert" : "status"} className={error ? "rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm" : "rounded-lg border bg-muted px-4 py-3 text-sm"}>{error || notice}</p>}

        <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
          <section className="flex flex-col gap-5" aria-labelledby="skills-heading">
            <div className="flex items-center gap-3 border-b pb-4">
              <BookOpenText className="size-5" aria-hidden="true" />
              <div><h2 id="skills-heading" className="font-medium">Custom skills</h2><p className="text-sm text-muted-foreground">Reusable guidance included with your chats.</p></div>
            </div>
            <form className="flex flex-col gap-3 rounded-xl border bg-card p-4" onSubmit={(event) => { event.preventDefault(); void createExtension({ type: "skill", ...skillForm }) }}>
              <label className="text-sm font-medium" htmlFor="skill-name">Name</label>
              <Input id="skill-name" required maxLength={80} value={skillForm.name} onChange={(event) => setSkillForm({ ...skillForm, name: event.target.value })} placeholder="e.g. Product voice" />
              <label className="text-sm font-medium" htmlFor="skill-description">Short description</label>
              <Input id="skill-description" maxLength={240} value={skillForm.description} onChange={(event) => setSkillForm({ ...skillForm, description: event.target.value })} placeholder="When should the assistant use this?" />
              <label className="text-sm font-medium" htmlFor="skill-instructions">Instructions</label>
              <Textarea id="skill-instructions" required maxLength={8000} rows={5} value={skillForm.instructions} onChange={(event) => setSkillForm({ ...skillForm, instructions: event.target.value })} placeholder="Write the guidance you want reused across chats." />
              <Button type="submit" disabled={saving || !skillForm.name.trim() || !skillForm.instructions.trim()}><Plus data-icon="inline-start" />Save skill</Button>
            </form>
            <div className="flex flex-col divide-y rounded-xl border">
              {loading ? <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading skills…</div> : skills.length ? skills.map((skill) => (
                <article key={skill.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{skill.name}</h3><span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{skill.enabled ? "ACTIVE" : "PAUSED"}</span></div><p className="mt-1 text-sm text-muted-foreground">{skill.description || "No description"}</p></div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button variant="ghost" size="sm" aria-label={`${skill.enabled ? "Pause" : "Enable"} ${skill.name}`} onClick={() => void updateExtension(skill.id, { enabled: !skill.enabled })}>{skill.enabled ? <Check /> : <Plus />}</Button>
                    <Button variant="ghost" size="sm" aria-label={`Delete ${skill.name}`} onClick={() => void deleteExtension(skill.id)}><Trash2 /></Button>
                  </div>
                </article>
              )) : <p className="p-5 text-sm text-muted-foreground">No skills yet. Add a reusable instruction above.</p>}
            </div>
          </section>

          <section className="flex flex-col gap-5" aria-labelledby="plugins-heading">
            <div className="flex items-center gap-3 border-b pb-4">
              <Blocks className="size-5" aria-hidden="true" />
              <div><h2 id="plugins-heading" className="font-medium">Custom plugins</h2><p className="text-sm text-muted-foreground">Connect a public MCP server endpoint.</p></div>
            </div>
            <form className="flex flex-col gap-3 rounded-xl border bg-card p-4" onSubmit={(event) => { event.preventDefault(); void createExtension({ type: "plugin", ...pluginForm }) }}>
              <label className="text-sm font-medium" htmlFor="plugin-name">Plugin name</label>
              <Input id="plugin-name" required maxLength={80} value={pluginForm.name} onChange={(event) => setPluginForm({ ...pluginForm, name: event.target.value })} placeholder="e.g. Internal knowledge" />
              <label className="text-sm font-medium" htmlFor="plugin-endpoint">MCP endpoint</label>
              <Input id="plugin-endpoint" type="url" required value={pluginForm.endpoint} onChange={(event) => setPluginForm({ ...pluginForm, endpoint: event.target.value })} placeholder="https://mcp.example.com/mcp" />
              <p className="text-xs leading-relaxed text-muted-foreground">Only HTTPS endpoints are accepted. All tools from custom plugins require your approval before they run. Authenticated endpoints are not supported yet.</p>
              <Button type="submit" disabled={saving || !pluginForm.name.trim() || !pluginForm.endpoint.trim()}><PlugZap data-icon="inline-start" />Connect plugin</Button>
            </form>
            <div className="flex flex-col divide-y rounded-xl border">
              {loading ? <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading plugins…</div> : plugins.length ? plugins.map((plugin) => (
                <article key={plugin.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{plugin.name}</h3><span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{plugin.status === "active" ? "CONNECTED" : "PAUSED"}</span></div><p className="mt-1 break-all font-mono text-xs text-muted-foreground">{plugin.endpoint}</p></div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button variant="ghost" size="sm" aria-label={`${plugin.status === "active" ? "Pause" : "Enable"} ${plugin.name}`} onClick={() => void updateExtension(plugin.id, { active: plugin.status !== "active" })}>{plugin.status === "active" ? <Check /> : <Plus />}</Button>
                    <Button variant="ghost" size="sm" aria-label={`Delete ${plugin.name}`} onClick={() => void deleteExtension(plugin.id)}><Trash2 /></Button>
                  </div>
                </article>
              )) : <p className="p-5 text-sm text-muted-foreground">No plugins connected. Add an MCP server endpoint above.</p>}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
