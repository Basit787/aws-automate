---
title: Azure
order: 20
---

# Azure

The app manages Azure through the Azure CLI (`az`) with a service principal: an app registration in Microsoft Entra ID that has a role on your subscription.

## Create the service principal

You need the Azure CLI on your own machine (or Azure Cloud Shell) and rights to assign roles on the subscription.

```sh
az login
az account show --query "{subscription:id, tenant:tenantId}"

# Contributor lets the app create and delete resources; use Reader for a read-only dashboard
az ad sp create-for-rbac \
  --name aws-automate \
  --role Contributor \
  --scopes /subscriptions/<subscription-id>
```

The last command prints:

```json
{
  "appId": "11111111-1111-1111-1111-111111111111",
  "password": "client-secret-shown-once",
  "tenant": "22222222-2222-2222-2222-222222222222"
}
```

Keep the `password`: Azure shows it only once.

### Let the app read its own permissions

Contributor and Reader both include `Microsoft.Authorization/roleAssignments/read`, which the app needs to read the principal's role assignments. With a custom role, add that action plus `Microsoft.Authorization/roleDefinitions/read`. Without them the app falls back to read probes, like AWS (see below).

### Least privilege

Instead of Contributor on the whole subscription you can assign narrower built-in roles, for example `Storage Account Contributor` and `Virtual Machine Contributor`, or scope the role to one resource group with `--scopes /subscriptions/<id>/resourceGroups/<group>`. Resource-group scoped roles show their buttons as **unknown** (⚠), because the app cannot tell which groups you will use.

## Add the account

Choose **Azure** on the add-account form:

| Field | Value from the command above |
| --- | --- |
| Account name | Any label, e.g. `azure-prod` |
| Default location | Where new resources go, e.g. `westeurope` |
| Tenant (directory) ID | `tenant` |
| Subscription ID | The subscription you scoped the role to |
| Client (application) ID | `appId` |
| Client secret | `password` |

The server signs the service principal in with `az login --service-principal`, selects the subscription, and runs `az account show`. If any step fails the account is not saved and the error from Azure is shown.

To rotate the secret, create a new one (`az ad sp credential reset --id <appId>`) on your machine, then use **Keys** on the account in the sidebar.

## How permissions are detected

Azure has no policy simulator, so the app evaluates RBAC itself:

1. It reads the principal's object ID from its own access token (no Microsoft Graph permission needed).
2. It lists the principal's role assignments, including inherited ones (`az role assignment list --all --include-inherited`).
3. For each role it reads the role definition and matches every operation the app knows (for example `Microsoft.Storage/storageAccounts/write`) against the role's `actions` and `notActions`, wildcards included.

Operations granted at the subscription or a management group are **allowed**. Operations granted only on a resource group or resource count as unknown: the app runs a cheap list call, and if it works the service is visible with ⚠ on its write buttons.

If role assignments cannot be read at all, the source shows as **guessed**: services appear when their list call works and all write buttons carry ⚠.

Click **Refresh permissions** after you change role assignments. Azure can take a few minutes to apply new assignments.

## Services

| Service | Page shows | Built-in actions |
| --- | --- | --- |
| Resource groups | Name, location, state | Create, delete (with every resource in it) |
| Storage accounts | Name, group, kind, SKU | Create (private, TLS 1.2, HTTPS only), new blob container, delete |
| Virtual machines | Size, power state, public IP | Create Linux VM, start, stop (deallocate), restart, delete |
| App Service | State, URL | Create web app + plan, start, stop, restart, delete |
| Function apps | State, URL | Restart, delete |
| Container Apps | Status, URL | Deploy a public image, deploy from GitHub, delete |
| Kubernetes (AKS) | Version, power state, nodes | Start, stop, delete |
| Container Registry | Login server, SKU | Create, delete |
| SQL Database | Servers | Delete |
| Cosmos DB | Accounts | Delete |
| Key Vault | Names only, never secrets | Create (RBAC mode), delete (soft delete) |
| Virtual networks | Address space | Create with one subnet, delete |
| DNS zones | Record count | Create, delete |
| Service Bus | Namespaces | Create namespace, new queue, delete |
| Monitor | Activity log, last 7 days | View only |
| Access control (IAM) | Role assignments | View only |

Every write is a plan first: the app runs read-only checks (does the group exist, is the name free), shows the exact `az` commands, and runs them only after **Approve**. Right before running, it repeats the checks; if anything changed it asks you to approve the new plan instead.

## Deploy a GitHub repo to Container Apps

Ask the chat "deploy https://github.com/owner/repo to Azure on port 3000" or use **Container Apps → Deploy from GitHub**. The repo must be public and have a `Dockerfile` at its root.

The plan:

1. creates the resource group (default `aa-apps`) and the Container Apps environment `aa-env` when missing;
2. creates a Basic container registry named from your subscription and group, with the admin user enabled so the app can pull;
3. runs `az acr build` with the GitHub URL as the build context, so the image is built in Azure, not on your machine;
4. creates the container app with external HTTPS ingress, or updates its image when it already exists.

The result is a stable `https://<app>.<region>.azurecontainerapps.io` URL.

To run a public image such as `nginx:latest` instead, use **Deploy image**.

## Terminal

On Azure accounts the Terminal runs `az` commands in the account's subscription. The leading `az` is optional.

- Reads (`list`, `show`, `exists`, `get-*` …) run at once.
- Everything else asks for `yes` and is written to the audit log.
- Refused: `login`, `logout`, `account set`, `account get-access-token`, `config`, `extension`, `--subscription`, `--tenant`, creating or resetting Entra ID credentials, `aks get-credentials`, and file paths outside the scratch folder (including `@file` arguments).

The chat has the same rules through its `run_azure_command` fallback, which always needs approval.

## Good to know

- The service principal's secret is passed to `az login` as an argument inside the server container, and the CLI caches its token under the server's temporary folder. Both stay inside the container; run the app only on a machine you trust.
- `az` needs the `containerapp` extension for Container Apps; the Docker images install it. With `make dev`, run `az extension add --name containerapp` once on your machine.
- There is no Azure emulator; Azure accounts always talk to the real cloud.
