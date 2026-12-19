param(
  [string]$StackName = "sardi-saathi",
  [string]$Region = "ap-south-1",
  [string]$DemoMode = "true",
  [string]$CoordinatorPin = $env:COORDINATOR_PIN
)

$ErrorActionPreference = "Stop"

if (-not $CoordinatorPin) {
  $secure = Read-Host -Prompt "Enter CoordinatorPin (4-12 chars, used for shelter needs edits)" -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    $CoordinatorPin = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  } finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

if (-not $CoordinatorPin -or $CoordinatorPin.Length -lt 4) {
  throw "CoordinatorPin must be at least 4 characters."
}

$RepoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $RepoRoot
try {
  Write-Host "Building shared & API Lambda bundles..." -ForegroundColor Cyan
  npm run build:api
  if ($LASTEXITCODE -ne 0) { throw "npm run build:api failed." }

  Set-Location (Join-Path $RepoRoot "infra")
  Write-Host "Validating SAM template..." -ForegroundColor Cyan
  sam validate --template-file template.yaml --lint
  if ($LASTEXITCODE -ne 0) { throw "sam validate --lint failed." }

  Write-Host "Building SAM stack..." -ForegroundColor Cyan
  sam build --template-file template.yaml
  if ($LASTEXITCODE -ne 0) { throw "sam build failed." }

  Write-Host "Deploying stack '$StackName' to $Region..." -ForegroundColor Cyan
  sam deploy `
    --stack-name $StackName `
    --region $Region `
    --capabilities CAPABILITY_IAM `
    --resolve-s3 `
    --no-confirm-changeset `
    --no-fail-on-empty-changeset `
    --parameter-overrides "DemoMode=$DemoMode CoordinatorPin=$CoordinatorPin VolunteerGroupCode=DELHI-NIGHT EnableBedrock=false"
  if ($LASTEXITCODE -ne 0) { throw "sam deploy failed." }

  $ApiUrl = aws cloudformation describe-stacks `
    --stack-name $StackName `
    --region $Region `
    --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" `
    --output text
  Write-Host "`nAPI deployed! ApiUrl: $ApiUrl" -ForegroundColor Green
  return $ApiUrl
} finally {
  Pop-Location
}
