param(
  [string]$StackName = "sardi-saathi",
  [string]$Region = "ap-south-1",
  [string]$DemoMode = "true",
  [string]$CoordinatorPin = $env:COORDINATOR_PIN
)

$ErrorActionPreference = "Stop"

$apiUrl = & (Join-Path $PSScriptRoot "deploy-api.ps1") -StackName $StackName -Region $Region -DemoMode $DemoMode -CoordinatorPin $CoordinatorPin
$apiUrl = ($apiUrl | Select-Object -Last 1).ToString().Trim()

$webUrl = & (Join-Path $PSScriptRoot "deploy-web.ps1") -ApiUrl $apiUrl -Region $Region
$webUrl = ($webUrl | Select-Object -Last 1).ToString().Trim()

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Sardi Saathi is live!" -ForegroundColor Green
Write-Host "Web URL: $webUrl"
Write-Host "API URL: $apiUrl"
Write-Host "========================================" -ForegroundColor Cyan
