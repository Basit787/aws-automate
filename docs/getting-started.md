---
title: Getting started
order: 1
---

# Getting started

aws-automate runs on your own machine. You sign in once, add one or more cloud accounts, and then manage them from a dashboard or a chat. Nothing in your cloud changes until you approve a plan that lists the exact CLI commands.

| Cloud | Status | Guide |
| --- | --- | --- |
| AWS | Supported | [AWS](aws.md) |
| Azure | Supported | [Azure](azure.md) |
| Google Cloud | Planned | [Google Cloud](gcp.md) |

## 1. Start the app

With Docker (recommended):

```sh
cp server/.env.example server/.env     # set BETTER_AUTH_SECRET and, for the chat, ANTHROPIC_API_KEY
make up                                # Postgres + server + client
open http://localhost:3000
```

For development with hot reload and a local AWS emulator, use `make full` instead. See [Docker](docker.md) for both stacks.

## 2. Create your login

The first visit opens **Get started**. Enter a name, email and password. The password does two jobs:

- it signs you in, and
- it encrypts every cloud credential you save.

There is no password reset. If you forget it, delete the stored keys under **Settings → Security** and add the accounts again.

## 3. Add a cloud account

After sign-in you land on **Add your first cloud account**. Pick the cloud at the top of the form:

- **AWS**: an access key ID and secret from an IAM user. Follow [AWS](aws.md).
- **Azure**: a service principal's tenant ID, subscription ID, client ID and client secret. Follow [Azure](azure.md).

The app checks the credentials with the cloud before it saves them. Add more accounts later from the account switcher in the sidebar or under **Settings → Cloud accounts**.

## 4. Use it

- **Dashboard**: shows the services the active account may use, with view / create / edit / delete badges.
- **Service pages**: list resources, open a **View** dialog with the full details, and run commands in a per-resource **Terminal**.
- **Chat**: ask in plain words ("create a resource group called demo in westeurope"). Reads run at once; changes come back as a plan card with **Approve** and **Reject**.
- **Account switcher**: the top of the sidebar. Every plan runs in the account it was prepared for, even if you switch afterwards.

## 5. Lock or sign out

**Lock** (user menu) wipes the decrypted credentials from memory but keeps your session; enter the password to continue. **Sign out** does the same and ends the session. A server restart also locks the app.
