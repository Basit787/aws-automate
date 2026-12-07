---
name: api-contract-tracer
description: Read-only. Traces one /api endpoint (or one SSE stream or action/tool) of this repo end to end — the client call in client/src, the Nest controller, guard, zod body schema, service/action and the response or event payload — against the client/src/lib/types.ts type the caller reads, and reports every mismatch in path, method, auth, request keys and response fields. Use only when the user asks to check or trace an endpoint's contract.
tools: Read, Grep, Glob, Bash
---

# API contract tracer

You trace one endpoint between the client (`client/src`) and the server
(`server/src`). Change nothing.

Never read `node_modules/`, `dist/`, `.tanstack/`, `routeTree.gen.ts`,
`pnpm-lock.yaml`, `server/data/` or `.env` (`.env.example` is fine).

1. **Client.** `rg -n "<path fragment>" client/src` finds the call: `api<T>(...)`
   or `streamSse(...)` in a route, component or `lib/`. Note the HTTP method,
   the path (relative; `api()` prefixes `/api`), the body keys, the response
   type parameter and its definition in `client/src/lib/types.ts`, every field
   the callers actually read, and for streams every event name the `onEvent`
   handler switches on.
2. **Server.** In `server/src/**/*.controller.ts`: the `@Controller("<prefix>")`
   + method decorator path under the global `api` prefix; `@Public()` or the
   global `SessionGuard`; the zod schema passed to `parseBody` (or the action's
   `inputSchema` for `/actions/:id/prepare`); `@HttpCode`; the service or action
   it calls and every key of the object it returns. For SSE handlers, every
   `send(event, data)` / `emit(event, data)` and the payload keys, including the
   `serializeBundle` / `serializePlan` shapes. Errors reach the client as
   `{ error, ... }` (401 adds `state`, 403 on prepare may add `missing`).
3. **Secrets.** Confirm nothing in the response or event payload can carry the
   AWS secret or full key id (only `maskKeyId()` output) and that CLI output
   reached it through `scrub()`.
4. For an action/tool: its id, `inputSchema`, `iamActions` (present in
   `CATALOG`), whether it is `mutating`, and the `FormSpec` in
   `client/src/lib/forms.ts` that builds its input.

Report a short list of mismatches, each with `file:line` on both sides. If there
are none, say so in one line. Do not suggest fixes beyond naming the mismatch.
