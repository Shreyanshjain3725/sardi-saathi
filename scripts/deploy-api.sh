#!/usr/bin/env bash
set -euo pipefail

echo "Building shared & API bundles (esbuild -> api/dist/*.mjs)..."
npm run build:api

echo "Deploying Sardi Saathi stack via SAM (ap-south-1)..."
cd infra
if [ ! -f samconfig.toml ]; then
  sam build --template-file template.yaml
  sam deploy --guided --stack-name sardi-saathi --region ap-south-1 --capabilities CAPABILITY_IAM
else
  sam build --template-file template.yaml
  sam deploy
fi

echo "Done! Save the ApiUrl output for scripts/deploy-web.sh."
