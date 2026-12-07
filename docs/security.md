---
title: Security
order: 50
---

# Security

## How credentials are stored

- **One encrypted vault.** All accounts (AWS keys and Azure client secrets) are encrypted together with AES-256-GCM. The key is derived with scrypt from your login password; the password itself is stored only as a Better Auth hash.
- **Decrypted only in memory.** Signing in decrypts the vault into the server's memory. **Lock**, sign-out or a server restart wipes it.
- **Never sent back out.** The browser only sees a masked key (`AKIA••••WXYZ`, `1111••••1111`). CLI output is scrubbed of the secret and AWS key IDs before it reaches the UI, logs or the AI model. The AI never sees credentials.

## How the cloud is reached

- The server runs `aws`, `az`, `git` and `docker` with `execFile` (no shell) and a minimal environment: `PATH`, an isolated `HOME`, and the cloud's own variables.
- AWS keys go in environment variables. Azure has no environment-variable login for service principals, so the secret is passed to `az login` as an argument once per account; the token cache lives in a per-account folder under the isolated `HOME`.
- Every executed write (plans and terminal commands) is appended to the audit log: the `audit_entries` table, or `server/data/audit.log` without a database.

## The approval gate

- Reads run at once; anything that changes the cloud is a plan with the exact commands.
- Before running, the app prepares the plan again. If any write command would differ (a resource appeared, a name was taken), it stops and shows you the new plan.
- Plans run in the account they were prepared for, even if you switch accounts in between.

## Network

- The API listens on `127.0.0.1`. Every route needs a Better Auth session cookie (`HttpOnly`, `SameSite=Strict`) and an unlocked vault, except status, setup, unlock and these docs.
- The client talks to the API through the same origin (Vite proxy), so there is no CORS.

## Recommendations

- AWS: a dedicated IAM user with only the policies you need, never root keys. See [AWS](aws.md).
- Azure: a dedicated service principal, scoped to one subscription or resource group, with the narrowest role that works. See [Azure](azure.md).
- Rotate keys and secrets regularly; use **Keys** on the account to replace them.
- Run the app only on a machine you trust: it mounts the Docker socket and holds decrypted credentials while unlocked.
