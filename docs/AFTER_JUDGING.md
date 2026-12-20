# After Judging — Hardening & Cleanup Guide

Once Winter Hacks judging finishes, follow these steps to lock down or tear down your AWS resources cleanly.

---

## Option A: Keep the app live safely (production mode)

### 1. Disable Demo Director & rotate the Coordinator PIN
Redeploy the SAM stack with `DemoMode=false` and a new secret `CoordinatorPin` (so public visitors cannot trigger `/api/demo/*` or edit shelter needs with the public hackathon PIN):

```powershell
$env:COORDINATOR_PIN = "<choose-a-strong-new-pin>"
.\scripts\deploy-api.ps1 -StackName sardi-saathi -Region ap-south-1 -DemoMode false -CoordinatorPin $env:COORDINATOR_PIN
```

Then rebuild & redeploy the frontend so any cached build picks up the live configuration:

```powershell
.\scripts\deploy-web.ps1 -ApiUrl "https://jq9g62qbfk.execute-api.ap-south-1.amazonaws.com" -Region ap-south-1
```

### 2. Set a low AWS Budgets alert (cost safety)
1. Open the AWS Billing & Cost Management console: `https://console.aws.amazon.com/billing/home#/budgets`
2. Click **Create a budget**.
3. Choose **Use a template (simplified)** → **Zero spend budget** (or **Monthly cost budget** set to **$2.00 USD**).
4. Enter a budget name such as `sardi-saathi-guardrail`.
5. Under **Email recipients**, enter your email address (`lci2024011@iiitl.ac.in`).
6. Click **Create budget**. AWS will email you immediately if monthly forecasted or actual spend ever crosses the threshold.

---

## Option B: Full teardown (delete everything)

If you no longer want the live URL hosted after hackathon judging, run the cleanup script to delete the CloudFormation stack (`sardi-saathi` — API Gateway, both Lambdas, DynamoDB table, EventBridge rule, log groups) and the Amplify Hosting app:

```powershell
.\scripts\cleanup.ps1
```

*(Or on macOS/Linux/Git Bash: `bash scripts/cleanup.sh` plus `aws amplify delete-app --app-id <APP_ID> --region ap-south-1`.)*

If SAM created a managed deployment bucket (`aws-sam-cli-managed-default-samclisourcebucket-*`) and you want to empty and remove it too, delete it from the S3 console after `cleanup.ps1` finishes.
