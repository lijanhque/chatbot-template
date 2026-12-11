import { executeCode } from "ai-sdk-tool-code-execution"

export function isCodeExecutionConfigured() {
  return Boolean(process.env.VERCEL_OIDC_TOKEN?.trim())
}

export function getCodeExecutionTool() {
  return executeCode()
}
