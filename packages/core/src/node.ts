/** Node-only adapters: files on disk and the system DNS resolver. */
export { domainkitHome, type FileStoreOptions, fileStore } from './adapters/file-store.ts'
export { nodeDns } from './adapters/node-dns.ts'
