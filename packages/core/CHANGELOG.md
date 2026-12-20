# @rishicds/namewire-core

## 0.2.0

### Minor Changes

- 872aa79: A provider write that fails part-way (for example a delete lands, then the create is refused) is now rolled back to the snapshot taken just before, so the domain never resolves to nothing. If the put-back fails too, the new `ROLLBACK_FAILED` error tells you to run `namewire undo`.
- 6462f4d: The CLI opens with a banner. The CLI and MCP server now count finished connects with one anonymous ping (no domain, no ID); `NAMEWIRE_TELEMETRY=0` or `DO_NOT_TRACK=1` turns it off.
