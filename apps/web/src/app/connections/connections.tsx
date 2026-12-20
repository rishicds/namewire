'use client'

import { KeyRound } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button, Card } from '@/design-system'
import { authClient } from '@/lib/auth-client'
import { type ConnectedAccount, listConnections, removeConnection } from '@/lib/connect-service'

type Row = ConnectedAccount & { createdAt: string }

export function Connections() {
  const [rows, setRows] = useState<Row[]>()
  const [error, setError] = useState<string>()
  const [removing, setRemoving] = useState<string>()

  useEffect(() => {
    listConnections().then(
      (r) => setRows(r.connections),
      (e: Error) => setError(e.message),
    )
  }, [])

  async function remove(row: Row) {
    if (!window.confirm(`Remove ${row.name}? namewire won’t be able to make changes there any more.`)) return
    setRemoving(row.pluginId)
    try {
      await removeConnection(row.pluginId)
      setRows((r) => r?.filter((x) => x.pluginId !== row.pluginId))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work.')
    } finally {
      setRemoving(undefined)
    }
  }

  return (
    <div className="grid gap-6">
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {rows?.length === 0 ? (
        <p className="text-fg-muted">
          Nothing linked yet.{' '}
          <Link href="/connect" className="text-accent underline-offset-4 hover:underline">
            Connect a domain
          </Link>{' '}
          to link your first account.
        </p>
      ) : null}
      {rows?.length ? (
        <Card variant="hairline" className="divide-y divide-border">
          {rows.map((r) => (
            <div key={r.pluginId} className="flex items-center gap-3 p-4">
              <KeyRound aria-hidden className="size-4 text-fg-subtle" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-fg-subtle">Linked {new Date(r.createdAt).toLocaleDateString()}</p>
              </div>
              <Button variant="ghost" loading={removing === r.pluginId} onClick={() => remove(r)}>
                Remove
              </Button>
            </div>
          ))}
        </Card>
      ) : null}
      <div className="flex gap-3">
        <Link
          href="/connect"
          className="text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
        >
          Connect a domain
        </Link>
        <button
          type="button"
          className="ml-auto text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
          onClick={() => authClient.signOut().then(() => window.location.assign('/'))}
        >
          Sign out
        </button>
      </div>
    </div>
  )
}
