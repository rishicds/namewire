---
"@namewire/core": minor
"@namewire/cli": minor
"@namewire/mcp": minor
"@namewire/target-vercel": minor
"@namewire/target-netlify": minor
"@namewire/target-fly": minor
---

`disconnect` and `move` now detach the domain from the old Vercel, Netlify or Fly project, as a step in the plan you approve. `move` waits until the new site is live first. If the platform refuses, DNS stays as approved and you get a fix (`DETACH_FAILED`). Targets can implement the optional `detach(project, domain)`.
