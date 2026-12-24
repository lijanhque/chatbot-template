export const AGENT_SKILL_IDS = [
  "code-review",
  "deep-research",
  "technical-writing",
] as const

export type AgentSkillId = (typeof AGENT_SKILL_IDS)[number]

export const AGENT_SKILLS: ReadonlyArray<{
  id: AgentSkillId
  name: string
  description: string
  instructions: string
}> = [
  {
    id: "code-review",
    name: "Code review",
    description:
      "Find correctness, security, and maintainability risks in code or diffs.",
    instructions:
      "Review code with senior-engineering judgment. Start by identifying the controlling behavior and evidence. Rank findings by severity, ground each finding in a file or behavior, explain impact, and give a concrete fix. Do not report style preferences as bugs. Verify claims against the repository before asserting them.",
  },
  {
    id: "deep-research",
    name: "Deep research",
    description:
      "Investigate a topic, compare evidence, and verify important claims.",
    instructions:
      "Use the available research and web tools for substantial, current, comparative, or disputed questions. Form independent sub-questions, prefer primary and recent sources, corroborate important claims, and distinguish confirmed facts from tentative signals. Do not imply that live research ran if the required tools were unavailable.",
  },
  {
    id: "technical-writing",
    name: "Technical writing",
    description:
      "Create clear implementation plans, documentation, reports, or proposals.",
    instructions:
      "Produce concise, technically accurate writing for the stated audience. Structure the result around decisions and actions, use precise terminology, include assumptions and constraints when material, and avoid unsupported claims. Prefer examples and verification steps over long narrative.",
  },
]

export function getAgentSkillInstructions(skillIds: readonly AgentSkillId[]) {
  const uniqueIds = new Set(skillIds)
  const enabled = AGENT_SKILLS.filter((skill) => uniqueIds.has(skill.id))

  if (enabled.length === 0) return null

  return `Active Agent Skills:\n${enabled
    .map((skill) => `- ${skill.name}: ${skill.instructions}`)
    .join("\n")}`
}
