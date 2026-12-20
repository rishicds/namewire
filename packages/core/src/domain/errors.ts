/**
 * Every provider reports errors differently. Adapters map theirs onto this small set,
 * and each code carries a plain-English fix the CLI, MCP server and web app all show.
 */

export const ERROR_FIXES = {
  AUTH_FAILED: 'The key was rejected. Run `namewire login` to add a fresh one with the listed permissions.',
  API_ACCESS_DISABLED:
    'API access is turned off for this domain or account. Turn it on in the provider dashboard.',
  IP_NOT_WHITELISTED: "The provider only accepts API calls from allow-listed IPs. Add this machine's IP.",
  RATE_LIMITED: 'The provider is rate-limiting requests. Wait a minute and run the command again.',
  CONFLICT: 'Something already lives at this name. Read the plan details and choose which should own it.',
  STALE_PLAN: 'DNS changed since this plan was made. Make a new plan and review it again.',
  PLAN_NOT_FOUND: 'That plan does not exist or has expired. Make a new plan.',
  ZONE_NOT_FOUND:
    'None of your connected accounts manage this domain. Run `namewire login` for the account that does.',
  VALIDATION: 'The requested records break a DNS rule. Read the message for which one.',
  CAA_BLOCKED: 'A CAA record stops the HTTPS certificate from being issued. Add the CAA record shown.',
  NOT_DETECTED:
    'Could not tell where this project is deployed. Pass `--target` (for example `--target vercel`).',
  NOT_CONFIGURED: 'No credentials for this account yet. Run `namewire login`.',
  ROLLBACK_FAILED:
    'A change failed part-way and could not be put back automatically. Run `namewire undo` for the domain.',
  DETACH_FAILED:
    'DNS was changed and stays changed. Remove the domain from the old project in that platform’s dashboard.',
  NETWORK: 'Could not reach the provider. Check your connection and try again.',
  PROVIDER_ERROR: 'The provider returned an unexpected error. The message below is what it said.',
} as const

export type ErrorCode = keyof typeof ERROR_FIXES

export class NamewireError extends Error {
  readonly code: ErrorCode
  /** What the user should do about it, in plain words. Defaults to the code's standard fix. */
  readonly fix: string
  readonly details?: unknown

  constructor(
    code: ErrorCode,
    message: string,
    options: { fix?: string; details?: unknown; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'NamewireError'
    this.code = code
    this.fix = options.fix ?? ERROR_FIXES[code]
    this.details = options.details
  }

  toJSON() {
    return { code: this.code, message: this.message, fix: this.fix, details: this.details }
  }
}

export const isNamewireError = (e: unknown): e is NamewireError => e instanceof NamewireError

/** Wrap anything thrown into a NamewireError so every surface can render it the same way. */
export function toNamewireError(e: unknown): NamewireError {
  if (isNamewireError(e)) return e
  const message = e instanceof Error ? e.message : String(e)
  return new NamewireError('PROVIDER_ERROR', message, { cause: e })
}
