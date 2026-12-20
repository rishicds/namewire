# @rishicds/namewire-mcp

## 0.2.1

### Patch Changes

- c434753: A root domain at GoDaddy can now be connected to a platform that needs a CNAME there (Railway, Render and others). namewire connects `www` and forwards the root to it with a 301, shown in the plan, removed on disconnect and restored by undo. GoDaddy forwarding needs your customer number (`GODADDY_SHOPPER_ID` or `namewire login godaddy`).
- Updated dependencies [c434753]
  - @rishicds/namewire-core@0.3.0

## 0.2.0

### Minor Changes

- 6462f4d: The CLI opens with a banner. The CLI and MCP server now count finished connects with one anonymous ping (no domain, no ID); `NAMEWIRE_TELEMETRY=0` or `DO_NOT_TRACK=1` turns it off.

### Patch Changes

- d02a733: The GitHub star ask is now a clickable link: a terminal hyperlink in the CLI (banner and exit line), and a markdown link in the MCP server's footer.
- Updated dependencies [872aa79]
- Updated dependencies [6462f4d]
  - @rishicds/namewire-core@0.2.0
