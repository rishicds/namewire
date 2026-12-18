## What and why

<!-- One or two sentences. Link the issue. -->

## How I tested it

- [ ] `pnpm test && pnpm typecheck && pnpm lint` pass
- [ ] New behaviour has a test that fails without the change
- [ ] Touches DNS behaviour? Tested against a real throwaway domain: <!-- provider → target, what you saw -->

## Safety checklist

- [ ] DNS is only changed through `kit.apply(planId)`
- [ ] No record outside the lockfile is updated or deleted (pointing records at the connected name are flagged as takeovers)
- [ ] Anything that runs while planning is read-only
- [ ] User-facing copy uses outcome words; record details stay behind "details"
- [ ] Changeset added (`pnpm changeset`) if users will notice
