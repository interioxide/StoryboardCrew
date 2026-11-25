import type { z } from "zod";

export class ConfigError extends Error {
  override name = "ConfigError";
}

export function formatIssues(file: string, error: z.ZodError): string {
  const lines = error.issues.map(i => `  ${i.path.join(".") || "(root)"}: ${i.message}`);
  return `${file} is invalid:\n${lines.join("\n")}`;
}
