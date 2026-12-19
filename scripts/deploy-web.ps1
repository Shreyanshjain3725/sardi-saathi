param(
  [Parameter(Mandatory = $true)]
  [string]$ApiUrl,
  [string]$AppName = "sardi-saathi",
  [string]$BranchName = "main",
  [string]$Region = "ap-south-1"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$DistDir = Join-Path $RepoRoot "web\dist"
$ZipPath = Join-Path $RepoRoot "sardi-saathi-web.zip"
$RewriteRule = '[{"source":"</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>","target":"/index.html","status":"200"}]'

Push-Location $RepoRoot
try {
  Write-Host "Building web app with VITE_API_URL=$ApiUrl..." -ForegroundColor Cyan
  $env:VITE_API_URL = $ApiUrl.TrimEnd('/')
  npm run build:web
  if ($LASTEXITCODE -ne 0) { throw "npm run build:web failed." }

  if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
  Compress-Archive -Path (Join-Path $DistDir "*") -DestinationPath $ZipPath -Force

  $deployedUrl = $null
  $amplifyAttempt = 0
  while ($amplifyAttempt -lt 2 -and -not $deployedUrl) {
    $amplifyAttempt++
    try {
      Write-Host "Attempting Amplify Hosting deploy (attempt $amplifyAttempt/2)..." -ForegroundColor Cyan
      $appId = aws amplify list-apps --region $Region --query "apps[?name=='$AppName'].appId | [0]" --output text
      if (-not $appId -or $appId -eq "None") {
        $appId = aws amplify create-app `
          --name $AppName `
          --region $Region `
          --custom-rules $RewriteRule `
          --query "app.appId" `
          --output text
      } else {
        aws amplify update-app --app-id $appId --region $Region --custom-rules $RewriteRule | Out-Null
      }

      $branchExists = aws amplify get-branch --app-id $appId --branch-name $BranchName --region $Region 2>$null
      if (-not $branchExists) {
        aws amplify create-branch --app-id $appId --branch-name $BranchName --region $Region | Out-Null
      }

      $depJson = aws amplify create-deployment --app-id $appId --branch-name $BranchName --region $Region --output json | ConvertFrom-Json
      Invoke-RestMethod -Method Put -Uri $depJson.zipUploadUrl -InFile $ZipPath -ContentType "application/zip" | Out-Null
      aws amplify start-deployment --app-id $appId --branch-name $BranchName --job-id $depJson.jobId --region $Region | Out-Null

      $defaultDomain = aws amplify get-app --app-id $appId --region $Region --query "app.defaultDomain" --output text
      $deployedUrl = "https://$BranchName.$defaultDomain"
      Write-Host "`nAmplify Hosting deploy started! Web URL: $deployedUrl" -ForegroundColor Green
    } catch {
      Write-Warning "Amplify attempt $amplifyAttempt failed: $($_.Exception.Message)"
    }
  }

  if (-not $deployedUrl) {
    Write-Warning "Amplify Hosting failed twice — falling back to S3 static website hosting."
    $acct = aws sts get-caller-identity --query Account --output text
    $bucket = "sardi-saathi-web-$acct-$Region"
    aws s3api head-bucket --bucket $bucket --region $Region 2>$null
    if ($LASTEXITCODE -ne 0) {
      aws s3api create-bucket --bucket $bucket --region $Region --create-bucket-configuration LocationConstraint=$Region | Out-Null
      aws s3api put-public-access-block --bucket $bucket --public-access-block-configuration BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false | Out-Null
      $policy = "{`"Version`":`"2012-10-17`",`"Statement`":[{`"Effect`":`"Allow`",`"Principal`":`"*`",`"Action`":`"s3:GetObject`",`"Resource`":`"arn:aws:s3:::$bucket/*`"}]}"
      aws s3api put-bucket-policy --bucket $bucket --policy $policy | Out-Null
    }
    aws s3 website "s3://$bucket" --index-document index.html --error-document index.html | Out-Null
    aws s3 sync $DistDir "s3://$bucket" --delete --region $Region
    $deployedUrl = "http://$bucket.s3-website.$Region.amazonaws.com"
    Write-Host "`nS3 fallback website deployed! Web URL: $deployedUrl" -ForegroundColor Green
  }

  if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
  return $deployedUrl
} finally {
  Pop-Location
}
