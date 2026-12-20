---
"@rishicds/namewire-core": minor
---

A provider write that fails part-way (for example a delete lands, then the create is refused) is now rolled back to the snapshot taken just before, so the domain never resolves to nothing. If the put-back fails too, the new `ROLLBACK_FAILED` error tells you to run `namewire undo`.
