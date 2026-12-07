---
name: feature-requirement
description: Run this repo's plan-to-code sequence — claude/<feature>/requirement.txt first, then (after approval) implementation.md, then code only on an explicit go-ahead. Use only when the user asks in this message for a requirement doc, an implementation plan or the claude/<feature>/ docs (W10); never on its own for a new feature, and not for "new story" (W28).
---

# Feature requirement doc

One folder per feature under `claude/<feature>/` at the repo root, two files,
**in this order**:

```text
claude/<feature>/requirement.txt     the ask, restated              (FIRST)
claude/<feature>/implementation.md   analysis + plan  (only AFTER the
                                     requirement is approved)
```

`W1`, `W10` and `W15` define the sequence; this skill just executes them.

Not for deletions: "remove this file / route" is `W16` — delete it, fix the
imports, type-check, stop. Do not open this skill for that.

**The gates are the point.** Write `requirement.txt`, then STOP and hand it over.
Write `implementation.md` only once the requirement is approved, then STOP again.
Write code only on an explicit go-ahead. Never produce two of these in one turn,
and never start coding in the turn that produced a doc.

## Steps

1. **Find the folder.** `ls claude/` (create `claude/` if it does not exist yet)
   and look for a folder for this feature before creating one. Update the
   existing file rather than starting a parallel one. Folder names are
   kebab-case after the feature (`claude/rds-actions/`).

2. **Match the house voice.** If `claude/` already holds another feature's
   `requirement.txt`, read one for the voice. Markdown inside a `.txt`, written
   from the requester's side.

3. **Write `requirement.txt`** in this order, dropping sections that do not
   apply:

   ```text
   # <Feature> — <what this doc is>

   ## Task            the ask restated in neutral wording (never the prompt itself)
   ## Objective       what the result must do
   ## <Scenario>      one heading per case, with the expected behaviour
   ## Requirements    numbered R1..Rn, one checkable statement each
   ## Constraints / Non-goals
   ## Before Development   what must be understood first (new work)
   ## Implementation Plan  what the plan must cover (new work)
   ## Decisions       each question asked, the answer, options rejected
   ## Verification    how each requirement was or will be proven
   ```

   - Never paste the user's message into `## Task` — no verbatim quoting, no
     pasted curls, payloads or logs, no meta-commentary about what they said.
     Restate the ask in your own neutral wording: what is being built and which
     cases it covers. Do not turn `## Task` into the spec either — the spec is
     the Requirements section.
   - Every requirement is one yes/no statement. If a requirement needs a
     paragraph, it is two requirements.
   - Name the surfaces involved the way this repo does: endpoints as
     `METHOD /api/path`, actions by id (`s3_create_bucket`), SSE events by name,
     IAM actions as `service:Action`, client pages by route (`/services/$service`).
   - New build work keeps "Do not start coding until the plan is reviewed and
     approved" at the end of the plan section.

4. **Stop.** Hand `requirement.txt` over for review. Say plainly that
   `implementation.md` comes next, after they approve it.

5. **`implementation.md` — only after the requirement is approved.** Head it
   with a status line, then: current implementation and data flow (controllers,
   services, actions and their plan steps, permission catalog entries, SSE
   events, client routes and forms involved), the design, files to change, edge
   cases (permission `unknown` vs `denied`, resource already exists / gone,
   re-check changing the plan, region differences, IAM propagation, secrets in
   output), risks, and how each requirement will be verified. End with a "where
   this stands" section (done / blocked / next). Then stop again.

6. **Code only on an explicit go-ahead.** "Looks good" on a plan is approval of
   the plan, not permission to implement — wait to be told. Two exceptions: the
   user says up front to implement directly, and a curl or raw payload added to
   a feature that already has a folder — that is itself the go-ahead, so the
   code lands in that turn (`W15`).

7. **Name the path in one line**, plus the parts most likely to be wrong
   (assumed requirements, decisions recorded on their behalf, non-goals). No
   section-by-section summary — the doc is right there (`W12`).
