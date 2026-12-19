#!/usr/bin/env bash
set -euo pipefail

echo "Deleting SAM stack sardi-saathi in ap-south-1..."
sam delete --stack-name sardi-saathi --region ap-south-1 --no-prompts
echo "Cleanup complete."
