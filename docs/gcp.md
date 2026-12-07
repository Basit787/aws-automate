---
title: Google Cloud (planned)
order: 30
---

# Google Cloud (planned)

Google Cloud support is not available yet. It will follow the same model as [AWS](aws.md) and [Azure](azure.md): one more choice on the add-account form, the same dashboard, chat, plans and terminal.

## What is planned

| Part | Plan |
| --- | --- |
| Credentials | A service account JSON key, encrypted in the vault like the other clouds |
| CLI | `gcloud` (and `gsutil` for Cloud Storage), with a separate config directory per account |
| Permissions | `projects get-iam-policy` for the service account's roles, expanded with `iam roles describe`, plus read probes as a fallback |
| Services | Projects, Cloud Storage, Compute Engine, Cloud Run, GKE, Artifact Registry, Cloud SQL, Cloud Functions, Pub/Sub, Secret Manager (names only), Cloud DNS, VPC networks |
| Deploy | GitHub repo → Cloud Build → Cloud Run with a public HTTPS URL |
| Terminal | `gcloud` commands, with project switching and credential commands blocked |

## Prepare a service account now

If you want to be ready, create a service account in the project you will manage:

```sh
gcloud iam service-accounts create aws-automate --project <project-id>
gcloud projects add-iam-policy-binding <project-id> \
  --member serviceAccount:aws-automate@<project-id>.iam.gserviceaccount.com \
  --role roles/viewer
```

Do not create a key until the app supports Google Cloud; keys that sit unused are a risk.
