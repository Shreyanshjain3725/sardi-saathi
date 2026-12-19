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
$RulesFile = Join-Path ([System.IO.Path]::GetTempPath()) "sardi-saathi-amplify-rules.json"
$RulesJson = @'
[
  {
    "source": "</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>",
    "target": "/index.html",
    "status": "200"
  }
]
'@

function Invoke-AwsNative {
  param([scriptblock]$Cmd)
  $prev = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $Cmd
  } finally {
    $ErrorActionPreference = $prev
  }
}

Push-Location $RepoRoot
try {
  Write-Host "Building web app with VITE_API_URL=$ApiUrl..." -ForegroundColor Cyan
  $env:VITE_API_URL = $ApiUrl.TrimEnd('/')
  npm run build:web
  if ($LASTEXITCODE -ne 0) { throw "npm run build:web failed." }

  if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
  # Build ZIP with POSIX forward slashes so Linux Amplify extractors preserve subdirectories (e.g. assets/)
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::Open($ZipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    $distRoot = (Resolve-Path $DistDir).Path.TrimEnd('\', '/') + '\'
    Get-ChildItem -Path $DistDir -Recurse -File | ForEach-Object {
      $rel = $_.FullName.Substring($distRoot.Length).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } finally {
    $zip.Dispose()
  }
  [System.IO.File]::WriteAllText($RulesFile, $RulesJson, (New-Object System.Text.UTF8Encoding($false)))

  $deployedUrl = $null
  $amplifyAttempt = 0
  while ($amplifyAttempt -lt 2 -and -not $deployedUrl) {
    $amplifyAttempt++
    try {
      Write-Host "Attempting Amplify Hosting deploy (attempt $amplifyAttempt/2)..." -ForegroundColor Cyan
      $appId = (Invoke-AwsNative { aws amplify list-apps --region $Region --query "apps[?name=='$AppName'].appId | [0]" --output text }) | Out-String
      $appId = $appId.Trim()
      if ($LASTEXITCODE -ne 0) { throw "aws amplify list-apps failed" }

      if (-not $appId -or $appId -eq "None") {
        $appId = (Invoke-AwsNative { aws amplify create-app --name $AppName --region $Region --custom-rules "file://$RulesFile" --query "app.appId" --output text }) | Out-String
        $appId = $appId.Trim()
        if ($LASTEXITCODE -ne 0 -or -not $appId) { throw "aws amplify create-app failed" }
      } else {
        Invoke-AwsNative { aws amplify update-app --app-id $appId --region $Region --custom-rules "file://$RulesFile" | Out-Null }
        if ($LASTEXITCODE -ne 0) { throw "aws amplify update-app failed" }
      }

      Invoke-AwsNative { aws amplify get-branch --app-id $appId --branch-name $BranchName --region $Region 2>$null | Out-Null }
      if ($LASTEXITCODE -ne 0) {
        Invoke-AwsNative { aws amplify create-branch --app-id $appId --branch-name $BranchName --region $Region | Out-Null }
        if ($LASTEXITCODE -ne 0) { throw "aws amplify create-branch failed" }
      }

      $depRaw = Invoke-AwsNative { aws amplify create-deployment --app-id $appId --branch-name $BranchName --region $Region --output json }
      if ($LASTEXITCODE -ne 0) { throw "aws amplify create-deployment failed" }
      $depJson = ($depRaw | Out-String) | ConvertFrom-Json

      Invoke-RestMethod -Method Put -Uri $depJson.zipUploadUrl -InFile $ZipPath -ContentType "application/zip" | Out-Null
      Invoke-AwsNative { aws amplify start-deployment --app-id $appId --branch-name $BranchName --job-id $depJson.jobId --region $Region | Out-Null }
      if ($LASTEXITCODE -ne 0) { throw "aws amplify start-deployment failed" }

      # Poll Amplify job until SUCCEED or FAILED
      for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 3
        $jobStatus = ((Invoke-AwsNative { aws amplify get-job --app-id $appId --branch-name $BranchName --job-id $depJson.jobId --region $Region --query "job.summary.status" --output text }) | Out-String).Trim()
        Write-Host "Amplify job status: $jobStatus"
        if ($jobStatus -eq "SUCCEED") { break }
        if ($jobStatus -in @("FAILED", "CANCELLED")) { throw "Amplify job ended with status $jobStatus" }
      }

      $defaultDomain = ((Invoke-AwsNative { aws amplify get-app --app-id $appId --region $Region --query "app.defaultDomain" --output text }) | Out-String).Trim()
      $deployedUrl = "https://$BranchName.$defaultDomain"
      Write-Host "`nAmplify Hosting deploy succeeded! Web URL: $deployedUrl" -ForegroundColor Green
    } catch {
      Write-Warning "Amplify attempt $amplifyAttempt failed: $($_.Exception.Message)"
    }
  }

  if (-not $deployedUrl) {
    Write-Warning "Amplify Hosting failed twice — falling back to S3 static website hosting."
    $acct = ((Invoke-AwsNative { aws sts get-caller-identity --query Account --output text }) | Out-String).Trim()
    $bucket = "sardi-saathi-web-$acct-$Region"
    Invoke-AwsNative { aws s3api head-bucket --bucket $bucket --region $Region 2>$null }
    if ($LASTEXITCODE -ne 0) {
      Invoke-AwsNative { aws s3api create-bucket --bucket $bucket --region $Region --create-bucket-configuration LocationConstraint=$Region | Out-Null }
      Invoke-AwsNative { aws s3api put-public-access-block --bucket $bucket --public-access-block-configuration BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false | Out-Null }
      $policyFile = Join-Path ([System.IO.Path]::GetTempPath()) "sardi-saathi-s3-policy.json"
      $policy = "{`"Version`":`"2012-10-17`",`"Statement`":[{`"Effect`":`"Allow`",`"Principal`":`"*`",`"Action`":`"s3:GetObject`",`"Resource`":`"arn:aws:s3:::$bucket/*`"}]}"
      [System.IO.File]::WriteAllText($policyFile, $policy, (New-Object System.Text.UTF8Encoding($false)))
      Invoke-AwsNative { aws s3api put-bucket-policy --bucket $bucket --policy "file://$policyFile" | Out-Null }
      Remove-Item $policyFile -Force -ErrorAction SilentlyContinue
    }
    Invoke-AwsNative { aws s3 website "s3://$bucket" --index-document index.html --error-document index.html | Out-Null }
    Invoke-AwsNative { aws s3 sync $DistDir "s3://$bucket" --delete --region $Region }
    $deployedUrl = "http://$bucket.s3-website.$Region.amazonaws.com"
    Write-Host "`nS3 fallback website deployed! Web URL: $deployedUrl" -ForegroundColor Green
  }

  return $deployedUrl
} finally {
  if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue }
  if (Test-Path $RulesFile) { Remove-Item $RulesFile -Force -ErrorAction SilentlyContinue }
  Pop-Location
}
