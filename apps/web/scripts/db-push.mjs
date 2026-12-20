// Apply db/schema.sql to DATABASE_URL. Every statement is idempotent, so run it after any change.
import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL (see .env.example).')
const sql = neon(process.env.DATABASE_URL)
// ponytail: splits on ";" at line ends, fine while schema.sql has no functions or DO blocks.
const statements = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8')
  .replace(/--.*$/gm, '')
  .split(/;\s*$/m)
  .map((s) => s.trim())
  .filter(Boolean)
for (const s of statements) await sql.query(s)
console.log(`Applied ${statements.length} statements.`)
