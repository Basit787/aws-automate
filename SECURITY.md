# Security policy

aws-automate holds decrypted cloud credentials in memory while it is unlocked and can change real AWS and Azure accounts, so security reports are taken seriously.

## Supported versions

Only the latest commit on `main` receives security fixes.

## Reporting a vulnerability

**Please do not open a public issue.** Report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**.

Include:

- what the problem is and what an attacker could do with it;
- steps or a proof of concept to reproduce it, using the local emulator (LocalEmu) rather than a real account where possible;
- the commit you tested.

Never include real access keys, client secrets or unscrubbed command output. We aim to acknowledge reports within a week, keep you updated while we work on a fix, and credit you when the fix is published unless you prefer otherwise.

## Scope

In scope, for example:

- secrets leaking into API responses, logs, server-sent events, the audit log or the browser;
- weaknesses in the vault encryption, sign-in, unlock or session handling;
- running a cloud change without the plan → approve step, or a change that differs from the approved plan;
- command or argument injection, or file access outside the scratch folders, through the terminal, the instance shell, uploads or actions.

Out of scope:

- running the app on a shared or network-reachable host, which the docs advise against;
- the server's access to the Docker socket, which is required for image builds and documented in the README;
- vulnerabilities in the AWS CLI, Azure CLI or the clouds themselves; report those to their vendors.

See [docs/security.md](docs/security.md) for how credentials are stored and how the cloud is reached.
