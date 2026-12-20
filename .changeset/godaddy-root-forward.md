---
"@rishicds/namewire-core": minor
"@rishicds/namewire-provider-godaddy": minor
"namewire": patch
"@rishicds/namewire-mcp": patch
---

A root domain at GoDaddy can now be connected to a platform that needs a CNAME there (Railway, Render and others). namewire connects `www` and forwards the root to it with a 301, shown in the plan, removed on disconnect and restored by undo. GoDaddy forwarding needs your customer number (`GODADDY_SHOPPER_ID` or `namewire login godaddy`).
