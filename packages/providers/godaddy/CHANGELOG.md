# @rishicds/namewire-provider-godaddy

## 0.2.0

### Minor Changes

- c434753: A root domain at GoDaddy can now be connected to a platform that needs a CNAME there (Railway, Render and others). namewire connects `www` and forwards the root to it with a 301, shown in the plan, removed on disconnect and restored by undo. GoDaddy forwarding needs your customer number (`GODADDY_SHOPPER_ID` or `namewire login godaddy`).

### Patch Changes

- Updated dependencies [c434753]
  - @rishicds/namewire-core@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies [872aa79]
- Updated dependencies [6462f4d]
  - @rishicds/namewire-core@0.2.0
