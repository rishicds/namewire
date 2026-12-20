/**
 * @rishicds/namewire-core — the engine every namewire surface shares.
 *
 * Browser-safe: this entry has no Node imports, so the web app uses the same plan
 * rendering and paste parser as the CLI. Node-only adapters live in `@rishicds/namewire-core/node`.
 */

export {
  createHttpClient,
  extractMessage,
  type HttpClient,
  type HttpClientOptions,
  type RequestOptions,
} from './adapters/http.ts'
export { memoryStore } from './adapters/memory-store.ts'
export { checkCaa, httpsAnswers, type RdapInfo, rdapLookup, recordsAnswer } from './app/checks.ts'
export * from './app/detect.ts'
export * from './app/kit.ts'
export * from './app/telemetry.ts'
export * from './domain/errors.ts'
export * from './domain/paste.ts'
export * from './domain/plan.ts'
export * from './domain/records.ts'
export * from './domain/rules.ts'
export { REPO_URL } from './meta.ts'
export * from './ports.ts'
