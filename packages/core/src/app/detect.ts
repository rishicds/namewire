import type { Detection, TargetPlugin } from '../ports.ts'

/** Below this, surfaces ask the user to confirm the guess. */
export const CONFIDENT = 0.6

/**
 * Detect step: ask every target plugin to look at the repo. Fixed rules, never an LLM.
 * Returns every match, most confident first.
 */
export async function detectTargets(dir: string, plugins: readonly TargetPlugin[]): Promise<Detection[]> {
  const found = await Promise.all(plugins.map((p) => p.detect?.(dir).catch(() => null) ?? null))
  return found.filter((d): d is Detection => d !== null).sort((a, b) => b.confidence - a.confidence)
}
