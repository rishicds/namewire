# Record ownership lives in a local lockfile, not in DNS

domainkit decides which records it may update or delete from `domainkit.lock`, a local file listing the records it created or adopted (like Terraform state), rather than from ownership markers written into DNS. Markers would make ownership visible to anyone running `dig`, cost an extra record per name, and can't sit next to a CNAME. The lockfile keeps DNS untouched on adopt (the PRD's "zero changes" promise) at the cost of ownership being per-machine/per-repo until teams get shared state.

One deliberate exception: connecting a name takes every pointing record (A/AAAA/CNAME/ALIAS) at that exact name, even unmanaged ones, because that is what the user asked for. The plan flags each one as a takeover.

## Consequences

- Deleting the lockfile makes domainkit forget what it owns; the next `connect` adopts again and `disconnect` has nothing to remove. It never deletes records it can't prove it owns.
- Optional DNS markers (`_domainkit.<name>` TXT with a hash) remain possible later and are opt-in.
