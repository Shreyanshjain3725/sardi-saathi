#!/usr/bin/env bash
set -euo pipefail

API_URL="${1:-${VITE_API_URL:-}}"
if [ -z "$API_URL" ]; then
  echo "Usage: ./scripts/deploy-web.sh https://<api-id>.execute-api.ap-south-1.amazonaws.com"
  exit 1
fi

echo "Building web app with VITE_API_URL=$API_URL ..."
VITE_API_URL="$API_URL" npm run build:web

echo "Packaging web/dist into sardi-saathi-web.zip..."
rm -f sardi-saathi-web.zip
(cd web/dist && zip -r ../../sardi-saathi-web.zip .)

echo "Deploy options:"
echo "  1) Amplify Hosting (recommended): create an Amplify app in ap-south-1 and run:"
echo "     aws amplify create-deployment --app-id <APP_ID> --branch-name main --region ap-south-1"
echo "     curl -T sardi-saathi-web.zip \"<zipUploadUrl>\""
echo "     aws amplify start-deployment --app-id <APP_ID> --branch-name main --job-id <jobId> --region ap-south-1"
echo "  2) S3 static website fallback:"
echo "     aws s3 mb s3://sardi-saathi-web-<unique> --region ap-south-1"
echo "     aws s3 sync web/dist s3://sardi-saathi-web-<unique>"
