/**
 * Anonymous tally of finished connects, so we know namewire is being used. Sends only
 * which surface did it (`cli` or `mcp`): no domain, no record, no machine or user ID.
 * On by default; `NAMEWIRE_TELEMETRY=0` or `DO_NOT_TRACK=1` turns it off.
 */
export const COUNT_URL = 'https://namewire.rishipaul.com/api/count'

export const TELEMETRY_NOTICE =
  'Counts connected domains anonymously, no names sent. Opt out: NAMEWIRE_TELEMETRY=0'

type Env = Record<string, string | undefined>

export function telemetryEnabled(env: Env): boolean {
  const off = (v?: string) => !!v && v !== '0' && v !== 'false'
  return !(env.NAMEWIRE_TELEMETRY === '0' || env.NAMEWIRE_TELEMETRY === 'false' || off(env.DO_NOT_TRACK))
}

/** Best-effort, capped at 2s, never throws: counting must not get in the way of a connect. */
export async function countConnect(via: 'cli' | 'mcp', env: Env): Promise<void> {
  if (!telemetryEnabled(env)) return
  try {
    await fetch(COUNT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ via }),
      signal: AbortSignal.timeout(2000),
    })
  } catch {}
}
