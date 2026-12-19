/** Node-only adapters: files on disk and the system DNS resolver. */
export { type FileStoreOptions, fileStore, namewireHome } from './adapters/file-store.ts'
export { nodeDns } from './adapters/node-dns.ts'
