import { tool } from "ai"
import { z } from "zod"

export const askUser = tool({
  description:
    "Use this tool before answering planning, recommendation, or personalized decision requests when important user details are missing. Do not ask those clarifying questions in plain text. Provide one or more concise questions, each with exactly 3 short, distinct answer choices; the user can also answer in their own words. After receiving answers, continue the original request.",
  inputSchema: z.object({
    questions: z
      .array(
        z.object({
          question: z.string().describe("The question to ask"),
          choices: z
            .array(z.string())
            .length(3)
            .describe("Exactly three short answer choices"),
        })
      )
      .min(1)
      .describe("The questions to ask the user"),
  }),
  outputSchema: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .describe("The user's answer to each question"),
})
