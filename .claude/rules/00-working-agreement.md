# Working agreement — quote as `W3`

### W1 Do exactly what was asked
Only the named change, in the files it needs: no extra edits, files, docs,
tests, refactors or "while I'm here" fixes; a new file only when asked. Anything
else that looks wrong: one sentence, leave it.

### W2 Routes, events and tools are a contract
Path, method, `@Public()` or not, request body schema, response body and status
stay identical unless the task is to change them — `/api/*` controllers, SSE
event names and payloads (`text`, `tool`, `plan`, `step`, `result`, `skipped`,
`error`, `done`), action ids (they are the Claude tool names), and the
`client/src/lib/types.ts` types that mirror them alike.

### W3 Minimal diff
No renames, reformatting, reordering or new dependencies.

### W4 Reuse what exists — never a parallel copy
Before writing any function, helper, hook, schema, type, constant, guard,
service, action, component or page, `rg` `server/src` and `client/src` for one
that already does the job (by behaviour and fields, not just name) —
`actions/helpers.ts`, `common/`, `client/src/lib` and `components/ui.tsx` first —
and call it as it is. New code only when nothing fits — never a second version,
wrapper or "V2" beside an existing one, the session guard, `CliRunner` and the
executor's re-check above all. Don't merge existing duplicates unless asked (`W1`).
Why: new parallel code drifted from the original and blocked working features.

### W5 Verify by running, not reading
The `T1` typecheck, lint and tests of the touched project; a
string/status/response-key diff against `main`. Name the check in a few words
only when claiming parity.

### W6 Check against `main` before done
`git diff main --stat`; look for imports of deleted files, comments pointing at
deleted code, non-additive changes to shared modules, and `W26`. Report only
findings.

### W7 Forget generated output
Never scan, read or mention `dist/`, `.tanstack/`, `node_modules/`, `coverage/`
or the contents of `routeTree.gen.ts` — no stale-build notes or delete
reminders (`T2`).

### W8 Report only exceptions
A failed check (with output), something skipped (why), an assumption, a
blocking question. Never call read-only work "verified".

### W9 No subagents or workflows unless asked
Only when the user asks for one or names it.

### W10 Feature docs only when the user mentions them
Write or edit `claude/<feature>/` `requirement.txt` + `implementation.md` only
when the user asks for them in that message — never on your own, new feature
included. When asked: status line and a "where this stands" section (done /
blocked / next). No other plan/report/summary file unprompted.

### W11 Fewest tokens that still get it right
`rg` to locate, `sed -n 'A,Bp'` to read the region; whole files only when the
whole file matters. Never re-read what you just edited or re-search what is
established. Independent calls in one message. Don't load a skill or spawn an
agent when the rules already answer the ask.

### W12 No preamble; close in two lines
No plan or narration up front. Close with ONE or TWO lines: what changed and
anything the user must do by hand. No per-file list, investigation story,
"verified X", next steps or offers. A blocking issue gets one more sentence.

### W13 "Debug" means fix it in the same turn
A debug ask, or a pasted error/log/broken screenshot: trace against the intended
behaviour and apply the fix now. Ask only if it is ambiguous or destructive.

### W14 Deep pass only on trigger phrases
"debug this application", "generate preview", "generate the report", "give me
the result": read the whole path and run the checks (typecheck, tests, every
caller, `docker compose logs <service>`), answer from data. Debug triggers fix
(`W13`); report triggers change no code. Everything else stays on `W11`.

### W15 A pasted curl is a go-ahead
For a feature with a `claude/<feature>/` folder: code + typecheck in one turn,
no approval stops. Amend its docs only if the user mentions them (`W10`).

### W16 "Remove / update / add this" — nothing else
Make it, fix broken imports and callers, typecheck, stop. No doc edits, no
neighbouring rewrites.

### W17 Plainest code, one step ahead
The file's existing shape; reuse what is in scope; no extra variables, wrappers
or coercion the neighbours lack (`T5`, `T6`). First think through the other
paths: a secret reaching a response, log, SSE event or Claude (it must pass
`scrub()` and never leave `CliRunner`); an AWS write that skips the plan →
approve → re-check flow; `us-east-1` vs other regions; a resource that already
exists or is already gone; the vault being locked mid-request; a per-row AWS
call in a loop; IAM propagation delay after creating a role. A remaining risk
gets one sentence.

### W18 "Completed" / "what's today's task?"
One ```text block, nothing outside it. Cover the whole day: `git log
--since=midnight --author=<git user> --all` + `git status` in this repo, plus
this session and any work the user names. One numbered line per piece of work,
starting with a capital letter: the work itself in about 15–20 words, plain
text, no sub-points. No feature name or `*Name*:` prefix, no repo tag, plain
`Completed:-` heading. Lead with any delivery or handover ("Delivered X to the
Y team"). No status suffix, no paths, no next steps:

```text
Completed:-

1. Added encrypted AWS key storage with a master password and unlock screen for the local server
2. Dashboard now shows only the AWS services and buttons the stored keys are allowed to use
3. Debugged the ECS deploy failing on a new execution role and added a retry for IAM propagation
```

### W19 No text between tool calls
None, IDE Focus view included. Speak only at the close or for a blocking
question.

### W20 Build from the nearest existing implementation
Copy its checks, method style, reply/error shape and layout — the nearest
sibling controller, service, action, route or component. Never invent an API,
field, SSE event, CLI flag or helper (`W4`); never leave it half-wired. A
response shape change updates its mirroring type in `client/src/lib/types.ts`
in the same change.

### W21 No debug logging unless asked
No added `console.log/info/warn` or extra `Logger` lines; remove them when told.
Existing `catch` logging stays.

### W22 Anything that changes AWS is an action
A new AWS write is a `WriteAction` in `server/src/actions/` registered in
`ALL_ACTIONS`, with its IAM actions in `CATALOG` — never a direct `CliRunner`
call from a controller or the chat service, never a write in `prepare()` or a
`ViewAction`. The dashboard and the chat reach it through the same plan →
approve flow (`B5`, `B6`).
Why: the approval gate is the product; a side door runs AWS changes nobody approved.

### W23 "Make it exactly like X" is a copy job
Strip `data:`/base64 and SVGs with a one-off script, read the reference once,
copy markup and Tailwind classes verbatim, map only data slots to existing
fields, typecheck once. No re-deriving, version comparisons or doc digging; a
handful of calls. Ask only if a slot has no source.

### W24 Cosmetic tweak is one edit
Colour, spacing, size, wording: edit the owning component's Tailwind classes or
copy, stop. Render only if structural or asked.

### W25 Turn every ask into a precise prompt first — silently
Before acting, fix the message's spelling and typos, then rewrite it internally
as a clear prompt: goal, target files/symbols, rules that apply, done-check.
Fill the slots from the code with the fewest lookups, then carry out the task;
never print the rewrite (`W12`). Ask one question only if a slot cannot be filled.
Why: loose asks led to wrong targets and re-runs.

### W26 Never delete code that wasn't named
No function, export, route, controller action, action/tool, SSE event, catalog
entry, label or file is removed unless the user named it. Code that looks
unused, old or duplicated stays: `rg` its name across `server/`, `client/` and
`docker-compose.yaml` — any hit, keep it; no hit, still keep it and mention it in
one line. Why: deleted "unused" code broke production.
A redesign, replace or "remove unwanted code" swaps only what was named; every
audit-log append, `scrub()` call, permission check, plan re-check, SSE `send`
and caller-visible return carries over into the new code. Before done, list
every call on a `-` line of the diff that is gone from the file; each must be
asked for by name or proven dead (no caller, no side effect) — otherwise put it
back.

### W27 "Commit" or "branch" in an ask → the git commands, copyable
Name the branch and commit from `git diff`/`git status` of the work — branch always
typed-prefixed: `feat/`, `fix/`, `bug/`, `chore/`, `refactor/` + kebab-case — then give one
` ```bash ` block under `**Commands**`, picked from `git branch --show-current` and
`git rev-parse --abbrev-ref @{u}`: on `main` → no stash/pull, start at
`git checkout -b <branch>`, `git add .`,
`git commit -m "<msg>"`, `git push --set-upstream origin <branch>`; on another branch →
`git add .`, `git commit -m "<msg>"`, then `git push` if it has an upstream, else
`git push --set-upstream origin <branch>`. Never a push to `main`. No `Co-Authored-By`
or other Claude attribution line in the message. One risk line max.

### W28 "New story" → `plan.md`, then plan mode
On "new story": write only `claude/<feature>/plan.md` — no `requirement.txt`,
`implementation.md` or `feature-requirement` skill (overrides `W10`) — then
`EnterPlanMode` and carry the work out from that plan.

### W29 "Notepad / copy / Insomnia collection" → one Insomnia v4 JSON block
For the story's APIs, reply in chat with one ` ```json ` block: an Insomnia v4 export
(`_type: "export"`, `__export_format: 4`), workspace named after the feature, a Base
Environment (`base_url` `http://localhost:3001/api`, an empty `session`), one
`request_group` per access level (public, unlocked), one request per endpoint with
its real controller path and method, a `Cookie: aa_session={{ _.session }}` header
where the route is not `@Public()`, and the body keys from its zod schema. One
resource object per line; never a real AWS key or secret.
Why: a pretty-printed export copied via Notepad failed to import.

### W30 Don't start or rebuild the Docker stack unless asked
Checks are static by default (`T1`). `make up` and `docker compose up/build`
rebuild images and restart every service — run them only when the user asks or
the change cannot be checked any other way, and say so. Never run a real AWS
write (a test against a live account, an approved plan) unless the user asks.
