# namewire

Connects a domain a person owns to a site they deployed, across registrars, DNS hosts and deploy platforms, and never changes anything the person has not seen and approved.

## Language

### Where things live

**Domain**:
A name the user wants to reach their site at, e.g. `shop.com` or `app.rishipaul.com`.
_Avoid_: URL, hostname, address

**Zone**:
The DNS records a **Provider** holds for one registered name (`rishipaul.com`); a **Domain** belongs to exactly one zone, the longest one that contains it.
_Avoid_: DNS settings, domain (when the zone is meant)

**Record**:
One DNS entry in a **Zone**: name, type, content, TTL.
_Avoid_: entry, setting, row

**Provider**:
Where a **Zone** lives and is edited: a registrar or DNS host such as Cloudflare or Porkbun.
_Avoid_: registrar (a provider may only host DNS), DNS provider, host

**Target**:
Where the site runs and serves HTTPS: Vercel, Netlify, Fly, a server. A target decides which **Records** a **Domain** needs.
_Avoid_: platform, host, deployment (a deployment is one build on a target)

**Project**:
The site on a **Target** that a **Domain** is attached to (a Vercel project, a Fly app, a server's IP).
_Avoid_: app, site (in code)

**Plugin**:
A package that teaches namewire one new **Provider** or **Target**.
_Avoid_: integration, adapter (adapter is the code role, plugin is the shipped package)

### Changing things

**Plan**:
The exact list of **Changes** to make for one **Domain**, built by comparing live **Records** with desired ones. Nothing changes DNS except applying a plan.
_Avoid_: diff, preview, changeset

**Change**:
One create, update or delete of a **Record** inside a **Plan**.
_Avoid_: operation, mutation, patch

**Apply**:
Carrying out a **Plan** after the user says yes: **Snapshot**, attach on the **Target**, write the **Changes**, then **Detach** if the plan says so. If writing the changes fails part-way, the names the plan touched are put back from that snapshot before the error is shown.
_Avoid_: deploy, push, execute

**Detach**:
Removing a **Domain** from the **Project** it is leaving, on that project's **Target**. Only ever a step in an approved **Plan**: last in a disconnect, and in a move only once **Verify** says the new site is live. A failed detach never undoes the DNS **Changes**.
_Avoid_: unlink, remove domain, release

**Stale plan**:
A **Plan** whose live **Records** changed after it was built. Never applied; the user makes a new one.

**Follow-up plan**:
A second **Plan** some **Targets** need after attach, when they only then reveal an ownership record.

**Forward**:
An HTTP redirect the **Provider** runs for a name, part of a **Plan**. Used when a root **Domain** needs a CNAME and the **Provider** has neither flattening nor ALIAS (GoDaddy): namewire connects `www` and forwards the root to it. Set after the DNS changes; disconnect removes it and undo puts back the one before.
_Avoid_: redirect (that is the site's job), masking

**Verify**:
Asking the **Zone**'s own nameservers, the **Target** and the site over HTTPS whether the **Domain** is live.
_Avoid_: check (too vague), propagate

### Ownership

**Managed record**:
A **Record** namewire created or adopted, listed in the **Lockfile**. Only managed records are ever updated or deleted, except pointing records at a name being connected.

**Pointing record**:
An A, AAAA, CNAME or ALIAS **Record**: it decides where a name sends visitors. Connecting a name takes ownership of every pointing record at that name, and the **Plan** says so when it replaces one namewire did not create (a **Takeover**).

**Takeover**:
A **Change** that replaces a **Pointing record** namewire did not create. Allowed, always shown as a warning in the **Plan**.

**Adopt**:
Recording a **Domain** that is already set up correctly as managed, with zero **Changes** to DNS.
_Avoid_: import, claim

**Lockfile**:
`namewire.lock`, the local list of **Managed records** per **Domain**.
_Avoid_: state file, cache

**Snapshot**:
A copy of every **Record** in a **Zone**, taken before each **Apply**, so any change can be undone.
_Avoid_: backup

**Drift**:
A **Managed record** that was edited or removed by hand after namewire wrote it.

### People and surfaces

**Builder**:
A site builder with no public domain API (Lovable, Bolt, Framer, Webflow). Its user pastes the records it shows into namewire (**Paste-records mode**).

**Surface**:
One way into the engine: the web app, the CLI, or the MCP server. Every surface uses the same **Plan** and **Apply**.
_Avoid_: client, frontend, interface (overloaded)

## Relationships

- A **Domain** belongs to exactly one **Zone**; a **Zone** lives at exactly one **Provider**
- A **Domain** is attached to at most one **Project** on one **Target**
- A **Plan** belongs to one **Domain** and lists zero or more **Changes**; zero changes means **Adopt**
- Every **Apply** takes one **Snapshot** of the whole **Zone** first
- The **Lockfile** holds the **Managed records** of every **Domain** connected from a project folder

## Example dialogue

> **Dev:** "Priya's domain already has a CNAME at `www` pointing at an old Netlify site. Does connecting `www` to Lovable delete it?"
> **Domain expert:** "It **updates** it: `www` is the name being connected, and a CNAME is a **Pointing record**, so the **Plan** replaces it and flags the **Takeover**. Her MX records at the apex are not touched: they aren't pointing records and they aren't in the **Lockfile**."
> **Dev:** "And if she edits the record by hand later?"
> **Domain expert:** "`status` reports **Drift**. Nothing is reverted until she approves a new **Plan**."

## Flagged ambiguities

- "Registrar" was used for both the company that sold the name and the place DNS is edited. Resolved: **Provider** is where the **Zone** is edited; the registrar only matters when buying a name or moving nameservers.
- "Connected" meant both "account linked" and "domain live". Resolved: accounts are **logged in** (CLI) or **connected** (web app, user-facing copy only); a **Domain** is **live** after **Verify**.
