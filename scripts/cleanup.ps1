param(
  [string]$StackName = "sardi-saathi",
  [string]$Region = "ap-south-1",
  [string]$AppName = "sardi-saathi"
)

$ErrorActionPreference = "Stop"

Write-Host "Deleting SAM stack '$StackName' in $Region..." -ForegroundColor Cyan
sam delete --stack-name $StackName --region $Region --no-prompts

$appId = aws amplify list-apps --region $Region --query "apps[?name=='$AppName'].appId | [0]" --output text 2>$null
if ($appId -and $appId -ne "None") {
  Write-Host "Deleting Amplify app '$AppName' ($appId)..." -ForegroundColor Cyan
  aws amplify delete-app --app-id $appId --region $Region | Out-Null
}

Write-Host "Cleanup complete." -ForegroundColor Green
