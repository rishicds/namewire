---
"@namewire/cli": patch
---

Keys saved with `namewire login --env` now work: every command loads `./.env` from the folder it runs in. A variable already set in the environment still wins, and a missing `.env` is fine.
