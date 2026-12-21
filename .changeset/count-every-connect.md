---
"namewire": patch
---

The anonymous connect count is no longer lost when verification fails or is interrupted: the CLI finishes sending it (at most 2 seconds) before it exits.
