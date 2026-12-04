$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $root
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "build failed" }

  $dst = Join-Path $root ".deploy"
  if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $dst | Out-Null
  Copy-Item (Join-Path $root "dist\*") $dst -Recurse
  New-Item -ItemType File -Path (Join-Path $dst ".nojekyll") -Force | Out-Null

  Push-Location $dst
  try {
    git init -b gh-pages | Out-Null
    git add -A
    git -c user.name="encisomaffucci-art" -c user.email="encisomaffucci-art@users.noreply.github.com" commit -m "deploy" | Out-Null
    git remote add origin https://github.com/encisomaffucci-art/neonfall.git 2>$null
    git push -f origin gh-pages
    Write-Host "Deployed: https://encisomaffucci-art.github.io/neonfall/"
  } finally {
    Pop-Location
  }
} finally {
  Pop-Location
}
