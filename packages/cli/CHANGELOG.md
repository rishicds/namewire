# namewire

## 0.2.2

### Patch Changes

- 918cf1a: The anonymous connect count is no longer lost when verification fails or is interrupted: the CLI finishes sending it (at most 2 seconds) before it exits.

## 0.2.1

### Patch Changes

- c434753: A root domain at GoDaddy can now be connected to a platform that needs a CNAME there (Railway, Render and others). namewire connects `www` and forwards the root to it with a 301, shown in the plan, removed on disconnect and restored by undo. GoDaddy forwarding needs your customer number (`GODADDY_SHOPPER_ID` or `namewire login godaddy`).
- ac195eb: The CLI says when a newer version is out, from a once-a-day check of the npm registry. `NO_UPDATE_NOTIFIER=1` turns it off.
- Updated dependencies [c434753]
  - @rishicds/namewire-core@0.3.0
  - @rishicds/namewire-provider-godaddy@0.2.0
  - @rishicds/namewire-mcp@0.2.1
  - @rishicds/namewire-provider-aws@0.1.2
  - @rishicds/namewire-provider-azure@0.1.2
  - @rishicds/namewire-provider-cloudflare@0.1.2
  - @rishicds/namewire-provider-gcp@0.1.2
  - @rishicds/namewire-provider-hostinger@0.1.2
  - @rishicds/namewire-provider-namecheap@0.1.2
  - @rishicds/namewire-provider-namify@0.1.2
  - @rishicds/namewire-provider-porkbun@0.1.2
  - @rishicds/namewire-provider-spaceship@0.1.2
  - @rishicds/namewire-target-fly@0.1.2
  - @rishicds/namewire-target-netlify@0.1.2
  - @rishicds/namewire-target-railway@0.1.2
  - @rishicds/namewire-target-render@0.1.2
  - @rishicds/namewire-target-server@0.1.2
  - @rishicds/namewire-target-vercel@0.1.2

## 0.2.0

### Minor Changes

- 6462f4d: The CLI opens with a banner. The CLI and MCP server now count finished connects with one anonymous ping (no domain, no ID); `NAMEWIRE_TELEMETRY=0` or `DO_NOT_TRACK=1` turns it off.

### Patch Changes

- d02a733: The GitHub star ask is now a clickable link: a terminal hyperlink in the CLI (banner and exit line), and a markdown link in the MCP server's footer.
- Updated dependencies [d02a733]
- Updated dependencies [872aa79]
- Updated dependencies [6462f4d]
  - @rishicds/namewire-mcp@0.2.0
  - @rishicds/namewire-core@0.2.0
  - @rishicds/namewire-provider-aws@0.1.1
  - @rishicds/namewire-provider-azure@0.1.1
  - @rishicds/namewire-provider-cloudflare@0.1.1
  - @rishicds/namewire-provider-gcp@0.1.1
  - @rishicds/namewire-provider-godaddy@0.1.1
  - @rishicds/namewire-provider-hostinger@0.1.1
  - @rishicds/namewire-provider-namecheap@0.1.1
  - @rishicds/namewire-provider-namify@0.1.1
  - @rishicds/namewire-provider-porkbun@0.1.1
  - @rishicds/namewire-provider-spaceship@0.1.1
  - @rishicds/namewire-target-fly@0.1.1
  - @rishicds/namewire-target-netlify@0.1.1
  - @rishicds/namewire-target-railway@0.1.1
  - @rishicds/namewire-target-render@0.1.1
  - @rishicds/namewire-target-server@0.1.1
  - @rishicds/namewire-target-vercel@0.1.1
