---
title: AWS
order: 10
---

# AWS

The app manages AWS through the AWS CLI v2 with an IAM user's access key.

## Create the IAM user

1. In the AWS console open **IAM → Users → Create user**. Do not use the root account: root keys can do everything, and the app warns when it sees them.
2. Attach only the policies you want the app to use, for example `AmazonS3FullAccess` and `AmazonEC2ReadOnlyAccess`.
3. Add this inline policy so the app can read its own permissions. Replace the account ID and user name:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["iam:SimulatePrincipalPolicy", "iam:GetUser"],
         "Resource": "arn:aws:iam::123456789012:user/aws-automate"
       }
     ]
   }
   ```

4. Open the user → **Security credentials → Create access key**, choose **Application running outside AWS**, and copy the key ID and secret.

Temporary keys (`ASIA…`) are rejected; use a permanent access key.

## Add the account

In the app choose **AWS** on the add-account form and fill in:

| Field | Value |
| --- | --- |
| Account name | Any label, e.g. `production` |
| Default region | Where new resources go, e.g. `eu-west-1` |
| Access key ID | `AKIA…` |
| Secret access key | The secret shown once by AWS |
| Endpoint URL | Empty for real AWS; see [Local emulator](#local-emulator) |

## How permissions are detected

The app calls `iam simulate-principal-policy` for every IAM action it knows (15+ services × view / create / edit / delete). Actions that come back as an implicit deny are double-checked with a cheap read call, because simulation ignores resource-scoped policies; those show as **unknown** (⚠) rather than hidden.

If the key cannot call `iam:SimulatePrincipalPolicy`, the app falls back to read probes only: a service is visible when its list call works, and every write button is marked ⚠.

Click **Refresh permissions** on the dashboard after you change the user's policies.

## Services

| Service | Page | Built-in forms |
| --- | --- | --- |
| S3 | Buckets, file browser | Create, versioning, upload, empty, delete |
| EC2 | Instances | Launch, start, stop, reboot, terminate |
| Lambda | Functions | Create, update code, update environment, delete |
| ECS | Clusters and services | Deploy from GitHub, create cluster, scale, redeploy, delete |
| IAM | Users, roles, groups | Create and delete users, roles and groups, attach policies |
| SQS, SNS, DynamoDB, Secrets Manager, CloudWatch Logs, Athena, Kinesis, EventBridge, SSM Parameter Store | Resource list | Create and delete |
| ECR, RDS, CloudFront, Route 53, API Gateway | Resource list | View only |

Anything without a built-in action is still reachable through the **Terminal** or the chat's `run_aws_command` fallback, which always needs approval.

## Deploy a GitHub repo to ECS

Ask the chat "deploy https://github.com/owner/repo to ECS on port 3000" or use **ECS → Deploy from GitHub**. The plan clones the repo, builds the root `Dockerfile` with the server's Docker, pushes to ECR, and creates the cluster, task execution role, task definition, security group and Fargate service with a public IP. Re-running updates the service.

The public IP changes when the task restarts, because there is no load balancer.

## Terminal

Each service page has a **Terminal** that runs `aws` commands in the active account. The leading `aws` is optional. Reads run at once; anything else asks for `yes` and is written to the audit log. `--profile`, `--endpoint-url` and file paths outside a scratch folder are refused.

## Local emulator

`make full` starts [Floci](https://github.com/floci/floci), a local AWS emulator. Add an account with:

- Endpoint URL `http://floci:4566` (from Docker) or `http://localhost:4566` (with `make dev`)
- Access key `test`, secret `test`

Plans against an emulator account are approved automatically on service pages, and the header shows a **local** badge.
