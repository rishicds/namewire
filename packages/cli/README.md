# namewire

Connect any domain to any website from your terminal. Every change is shown first and needs a yes.

```bash
npx namewire login          # Cloudflare / Porkbun / Spaceship / GoDaddy / Namecheap / Hostinger / Namify / Route 53 / Cloud DNS / Azure DNS + Vercel / Netlify / Fly / Render / Railway; keys stay in your OS keychain
npx namewire connect        # detect → pick domain → plan → yes → apply → live
```

Commands: `login`, `set-base`, `connect`, `status`, `move`, `disconnect`, `undo`, `doctor`, `mcp`. Script flags: `--domain`, `--target`, `--project`, `--ip`, `--records`, `--provider`, `--yes`, `--json`, `--dry-run`. Exit codes: `0` done, `1` error, `2` plan has changes (`--dry-run`) or drift found (`status`).

Keys can also come from environment variables (`CLOUDFLARE_API_TOKEN`, `VERCEL_TOKEN`, …), which win over the keychain. Every command loads `./.env` (where `login --env` saves keys); a variable already set in the environment wins over the file.

`disconnect` and `move` show detaching the domain from the old Vercel, Netlify, Fly, Render or Railway project as a line in the plan (`↘ detach …`). `move` only detaches once the new site is live. If the old platform refuses, DNS stays as approved, the CLI prints a fix and exits `1`.

Files it writes: `namewire.lock` (records it manages) and `domains.config.ts` (your choices) in the project folder; plans and snapshots in `~/.namewire` (override with `NAMEWIRE_HOME`).

Full docs: [the repository README](../../README.md).
