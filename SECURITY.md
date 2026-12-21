# Security policy

namewire holds keys that can change, and in some cases transfer, people's domains. We treat reports seriously and fast.

## Reporting a vulnerability

**Do not open a public issue.** Use GitHub's private vulnerability reporting: the repository's **Security** tab → **Report a vulnerability**. Include what you found, how to reproduce it, and the impact you think it has.

We aim to acknowledge within 2 working days and to ship a fix or mitigation for confirmed high-severity issues within 14 days. We credit reporters in the release notes unless you'd rather we didn't.

## Supported versions

Pre-1.0: only the latest release gets fixes.

## What we especially want to hear about

- Any path where DNS changes without an approved plan (CLI, MCP or web)
- Keys leaving the machine (CLI) or being readable after storage (web app)
- A plugin requesting broader scopes than its README documents
- Plan tampering: applying a plan that doesn't match what the user saw
- MCP tools that let an agent do more than detect, plan, apply-by-ID, status and availability

## How namewire protects keys

- **CLI:** keys live in the OS keychain (`@napi-rs/keyring`), or in `.env` only when you pass `--env`. They are sent only to the provider they belong to.
- **Web app (beta):** keys you paste are tested, then encrypted at rest (AES-256-GCM) with a key derived per user. They are never sent back to the browser and can be removed from the Connections page.
- Every plugin documents and requests the narrowest scope its provider offers.
