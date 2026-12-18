$ErrorActionPreference = 'Stop'

$frontDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$rootDir = Split-Path -Parent $frontDir
$androidDir = Join-Path $rootDir "bojogae-android-app"
$repoUrl = "https://github.com/KaironMoon/bojogae-android-app.git"
$branch = "main"

$dirExists = Test-Path -LiteralPath $androidDir
$isEmptyDir = $false
if ($dirExists) {
    $items = @(Get-ChildItem -LiteralPath $androidDir -Force)
    if ($items.Count -eq 0) {
        $isEmptyDir = $true
    }
}

if (-not $dirExists -or $isEmptyDir) {
    if (-not (Test-Path -LiteralPath $rootDir)) {
        New-Item -ItemType Directory -Force -Path $rootDir | Out-Null
    }
    Write-Host "[sync:android] Cloning $repoUrl into $androidDir..."
    & git clone $repoUrl $androidDir
    if ($LASTEXITCODE -ne 0) {
        throw "git clone failed (exit=$LASTEXITCODE). If this is a private repository, check GitHub authentication/access rights for $repoUrl."
    }
} elseif (Test-Path -LiteralPath (Join-Path $androidDir ".git")) {
    $currentBranch = (& git -C $androidDir branch --show-current)
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to read current branch in $androidDir (exit=$LASTEXITCODE)."
    }
    $currentBranch = ($currentBranch | Out-String).Trim()
    if ($currentBranch -ne $branch) {
        Write-Warning "[sync:android] Current branch is '$currentBranch' (expected '$branch'). Skipping pull without switching branches."
        exit 1
    }

    $dirty = @(& git -C $androidDir status --porcelain)
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to check git status in $androidDir (exit=$LASTEXITCODE)."
    }
    if ($dirty.Count -gt 0 -and -not [string]::IsNullOrWhiteSpace(($dirty -join ""))) {
        Write-Warning "[sync:android] Working tree has uncommitted changes in $androidDir. Skipping pull to avoid overwriting local changes:"
        $dirty | ForEach-Object { Write-Warning "  $_" }
        exit 1
    }

    Write-Host "[sync:android] Fetching origin in $androidDir..."
    & git -C $androidDir fetch origin
    if ($LASTEXITCODE -ne 0) {
        throw "git fetch failed (exit=$LASTEXITCODE). Check network or GitHub authentication/access rights for $repoUrl."
    }

    Write-Host "[sync:android] Pulling $branch (fast-forward only)..."
    & git -C $androidDir pull --ff-only origin $branch
    if ($LASTEXITCODE -ne 0) {
        throw "git pull --ff-only failed (exit=$LASTEXITCODE)."
    }
} else {
    Write-Error "[sync:android] Target directory '$androidDir' exists, is not empty, and is not a git repository. Aborting without modifying existing files."
    exit 1
}

$finalBranch = ((& git -C $androidDir branch --show-current) | Out-String).Trim()
Write-Host "[sync:android] Path: $androidDir"
Write-Host "[sync:android] Branch: $finalBranch"
Write-Host "[sync:android] Recent commits:"
& git -C $androidDir log -n 3 --oneline
if ($LASTEXITCODE -ne 0) {
    throw "Failed to read git log in $androidDir (exit=$LASTEXITCODE)."
}
