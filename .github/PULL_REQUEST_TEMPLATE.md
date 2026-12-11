## What changed

<!-- What this pull request does, in a few sentences. Link the issue: "Closes #123". -->

## Why

<!-- The problem it solves or the reason for the change. -->

## How I tested it

<!-- Commands you ran and what you tried in the app, e.g. against LocalEmu with `make full`. Add a screenshot for UI changes. -->

## Checklist

- [ ] Server checks pass if `server/` changed: `pnpm lint`, `npx tsc --noEmit`, `pnpm test`, `pnpm test:e2e`
- [ ] Client checks pass if `client/` changed: `pnpm exec biome check --write src`, `npx tsc --noEmit`
- [ ] Every new cloud change is a `WriteAction` that goes through plan → approve, and its `prepare()` only reads
- [ ] No secrets or full access key IDs can reach responses, logs, events, the audit log or the browser
- [ ] Client types updated for any changed server response or event shape
- [ ] Docs in `docs/` updated for behaviour users can see
- [ ] No real keys, secrets or account IDs in code, tests or screenshots
